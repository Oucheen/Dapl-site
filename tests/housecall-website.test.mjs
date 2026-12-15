import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import fs from "node:fs";

const code = ts.transpileModule(fs.readFileSync("src/lib/housecall-website.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

async function run({ customers = [], linked, statuses = [201], lookupFailed = false, claimed = false, fields = {} } = {}) {
  const writes = [], links = [], events = [];
  const lead = { id: "local", name: "Test User", phone: "+1 (202) 555-0123",
    message: "ZIP code: 20001", housecall_pro_lead_id: linked, ...fields };
  const mocks = {
    "node:timers/promises": { setTimeout: async () => {} },
    "./supabase-activity": { createLeadActivity: async event => events.push(event), claimWebsiteExport: async () => !claimed },
    "./supabase-leads": {
      getSupabaseLeadById: async () => lead,
      linkWebsiteLead: async (...args) => links.push(args),
    },
    "./housecall-voice-dispatch": { hcpRequest: async (path, body) => {
      if (path.startsWith("/customers?")) return Response.json({ customers }, { status: lookupFailed ? 503 : 200 });
      assert.equal(path, "/leads");
      writes.push(body);
      const status = statuses.shift();
      if (!status) throw new Error("Lost response");
      return Response.json(status === 422 ? { error: "Invalid address" } : { id: "hcp" }, { status });
    } },
  };
  const api = {};
  new Function("exports", "require", code)(api, name => mocks[name]);
  const status = await api.exportWebsiteLead(lead.id, "dispatcher");
  return { writes, links, events, status };
}

test("second dispatcher cannot send the same lead", async () => {
  const result = await run({ claimed: true });
  assert.equal(result.status, "claimed");
  assert.equal(result.writes.length, 0);
});

test("new customer with website details", async () => {
  const { writes, links } = await run();
  assert.equal(writes[0].customer.mobile_number, "2025550123");
  assert.equal(writes[0].lead_source, "DAPL Website");
  assert.match(writes[0].note, /20001/);
  assert.deepEqual(links, [["local", "hcp"]]);
});
test("exact customer match and safe rate limit retry", async () => {
  const { writes, links } = await run({ customers: [{ id: "match", home_number: "2025550123" }], statuses: [429, 201] });
  assert.equal(writes.length, 2);
  assert.equal(writes[1].customer_id, "match");
  assert.equal(writes[1].customer, undefined);
  assert.equal(links.length, 1);
});
test("lost response does not repeat POST", async () => {
  const { writes, events } = await run({ statuses: [null] });
  assert.equal(writes.length, 1);
  assert.equal(events[0].eventType, "hcp_review");
});
test("linked lead is skipped", async () => {
  assert.equal((await run({ linked: "hcp" })).writes.length, 0);
});
test("failed lookup cannot create a duplicate customer", async () => {
  assert.equal((await run({ lookupFailed: true })).writes.length, 0);
});

test("Telegram requires signed callback, allowed dispatcher, chat and webhook secret", async () => {
  const env = { TELEGRAM_HCP_WEBHOOK_SECRET: "test", TELEGRAM_CHAT_ID: "-10",
    TELEGRAM_BOT_TOKEN: "mock", TELEGRAM_HCP_DISPATCHERS: "42", HOUSECALL_PRO_API_KEY: "mock" };
  const tasks = [], requests = [], exports = [];
  const mocks = {
    "node:crypto": await import("node:crypto"),
    "next/server": { after: fn => tasks.push(fn) },
    "@/lib/housecall-website": { exportWebsiteLead: async id => { exports.push(id); return "sent"; } },
  };
  function load(file) {
    const api = {};
    const js = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    new Function("exports", "require", "process", "fetch", js)(api, name => mocks[name], { env },
      async (_, init) => { requests.push(JSON.parse(init.body)); return Response.json({ ok: true }); });
    return api;
  }
  const helper = mocks["@/lib/telegram-website"] = load("src/lib/telegram-website.ts");
  const { POST } = load("src/app/api/telegram/website/route.ts");
  const id = "12345678-1234-4234-8234-123456789012";
  const data = helper.websiteCallback(id);
  assert.ok(data.length <= 64);
  async function click(user, chat, value, secret = "test") {
    const response = await POST(new Request("https://example.org", {
      method: "POST", headers: { "x-telegram-bot-api-secret-token": secret },
      body: JSON.stringify({ callback_query: { id: "q", from: { id: user }, data: value,
        message: { chat: { id: chat }, message_id: 1, reply_markup: { inline_keyboard: [[{ url: "https://example.org" }]] } } } }),
    }));
    for (const task of tasks.splice(0)) await task();
    return response.status;
  }
  assert.equal(await click(42, -10, data, "wrong"), 403);
  await click(43, -10, data);
  await click(42, -11, data);
  await click(42, -10, data + "x");
  assert.equal(exports.length, 0);
  await click(42, -10, data);
  assert.deepEqual(exports, [id]);
  assert.equal(requests.at(-1).reply_markup.inline_keyboard[0][1].callback_data, "hcp:sent");
});
test("contact delivery falls back only for explicit keyboard rejection", async () => {
  const js = ts.transpileModule(fs.readFileSync("src/app/api/contact/route.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const requests = [];
  const send = new Function("exports", "require", "fetch", js + "\nreturn sendTelegramNotification;")(
    {}, () => ({}), async (_, init) => {
      const body = JSON.parse(init.body);
      requests.push(body);
      return body.reply_markup ? Response.json({ description: "Bad Request: BUTTON_DATA_INVALID" }, { status: 400 })
        : Response.json({ ok: true });
    });
  await send({ chatId: "test", text: "test", buttons: [
    { text: "Open lead", url: "https://example.org" }, { text: "Send", callback_data: "test" },
  ] });
  assert.deepEqual(requests.map(r => r.reply_markup?.inline_keyboard[0].length ?? 0), [2, 1, 0]);
  assert.ok(requests.every(r => r.text === "test" && r.chat_id === "test"));
});

test("connection reset retries only Telegram once with identical buttons", async () => {
  const js = ts.transpileModule(fs.readFileSync("src/app/api/contact/route.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const requests = [];
  const send = new Function("exports", "require", "fetch", js + "\nreturn sendTelegramNotification;")(
    {}, () => ({}), async (_, init) => {
      requests.push(init.body);
      if (requests.length === 1) throw new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
      return Response.json({ ok: true });
    });
  await send({ chatId: "test", text: "test", buttons: [{ text: "Send", callback_data: "test" }] });
  assert.equal(requests.length, 2);
  assert.equal(requests[0], requests[1]);
});

test("structured service details preserve multiline symptoms without internal identifiers", async () => {
  const fields = {
    service_address: "123 Example St, Charlotte, NC 28202, USA", appliance: "Oven",
    message: "ZIP code: 28202\n\nPreferred contact: Call\n\nModel / serial: A123\n\nSymptoms: Not heating\nSecond line\n\nPreferred time window: Afternoon\n\nSMS consent: Not checked on the website form.",
  };
  const { writes: [body] } = await run({ fields });
  assert.deepEqual(body.address, { street: "123 Example St", city: "Charlotte", state: "NC", zip: "28202", country: "US" });
  assert.match(body.note, /Appliance: Oven\nModel \/ serial: A123\n\nIssue: Not heating\nSecond line/);
  assert.match(body.note, /Preferred time: Afternoon/);
  assert.match(body.note, /Source: DAPL Website$/);
  assert.doesNotMatch(body.note, /DAPL ref|main-contact-form/);
  assert.equal(body.note.match(/28202/g).length, 1);
  const fallback = await run({ fields, statuses: [422, 201] });
  assert.equal(fallback.writes[1].address, undefined);
  assert.equal(fallback.writes[1].note, body.note);
  assert.equal(fallback.status, "sent");
});

test("conflicting ZIP is retained for review without creating a structured address", async () => {
  const { writes: [body] } = await run({ fields: { service_address: "123 Example St, Charlotte, NC 28202" } });
  assert.equal(body.address, undefined);
  assert.match(body.note, /28202/);
  assert.match(body.note, /20001/);
});
