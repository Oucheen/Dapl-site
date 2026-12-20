import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import fs from "node:fs";

const code = ts.transpileModule(fs.readFileSync("src/lib/housecall-website.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

async function run({ customers = [], linked, statuses = [201], lookupFailed = false, claimed = false, job = false, fields = {} } = {}) {
  const paths = [], writes = [], links = [], events = [];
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
      if (!job) assert.equal(path, "/leads");
      paths.push(path);
      writes.push(body);
      const status = statuses.shift();
      if (!status) throw new Error("Lost response");
      if (status === 400) return Response.json({ error: "line_items required for test@example.com" }, { status });
      return Response.json(status === 422 ? { error: "Invalid address" } : { id: "hcp" }, { status });
    } },
  };
  const api = {};
  new Function("exports", "require", code)(api, name => mocks[name]);
  const status = await api.exportWebsiteLead(lead.id, "dispatcher", job);
  return { paths, writes, links, events, status };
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
  assert.deepEqual(links, [["local", "hcp", false]]);
});
test("exact customer match and safe rate limit retry", async () => {
  const { writes, links } = await run({ customers: [{ id: "match", first_name: "Test", last_name: "User", home_number: "2025550123" }], statuses: [429, 201] });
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
    "@/lib/housecall-website": { exportWebsiteLead: async (id, actor, job) => { exports.push(id); return job ? "job" : "sent"; } },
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
      body: JSON.stringify({ callback_query: { id: "q", from: { id: user, first_name: "Alex", last_name: "Smith" }, data: value,
        message: { chat: { id: chat }, message_id: 1, reply_markup: { inline_keyboard: [[{ url: "https://example.org" }]] } } } }),
    }));
    for (const task of tasks.splice(0)) await task();
    return response.status;
  }
  assert.equal(await click(42, -10, data, "wrong"), 403);
  await click(43, -10, data);
  await click(42, -11, data);
  await click(42, -10, data + "x");
  await click(42, -10, data.replace("hcp:", "hcj:"));
  assert.equal(exports.length, 0);
  await click(42, -10, data);
  assert.deepEqual(exports, [id]);
  assert.equal(requests.at(-1).reply_markup.inline_keyboard[0][0].callback_data, "hcp:sent");
  await click(42, -10, helper.websiteCallback(id, true));
  assert.equal(requests.at(-1).reply_markup.inline_keyboard[0][0].callback_data, "hcp:job");
  assert.equal(requests.at(-1).reply_markup.inline_keyboard[0][0].text, "✅ Job created · Alex Smith");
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
    { text: "Create Lead", callback_data: "hcp:test" }, { text: "Create Job", callback_data: "hcj:test" },
  ] });
  assert.deepEqual(requests.map(r => r.reply_markup?.inline_keyboard[0].length ?? 0), [2, 0]);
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

const jobFields = { service_address: "123 Example St, Washington, DC 20001", appliance: "Oven",
  message: "ZIP code: 20001\n\nModel / serial: A1\n\nSymptoms: No heat\n\nPreferred time window: Afternoon" };

test("job creates customer and address before one unscheduled write", async () => {
  const result = await run({ job: true, fields: jobFields, statuses: [201, 201, 201] });
  assert.deepEqual(result.paths, ["/customers", "/customers/hcp/addresses", "/jobs"]);
  assert.equal(result.status, "job");
  assert.deepEqual(result.links, [["local", "hcp", true]]);
  const body = result.writes[2];
  assert.deepEqual(Object.keys(body).sort(), ["address_id", "customer_id", "notes"]);
  assert.match(body.notes, /No heat/);
  assert.match(body.notes, /Source: DAPL Website/);
  assert.match(body.notes, /Afternoon/);
  assert.equal(body.schedule, undefined);
  assert.equal(body.assigned_employee_ids, undefined);
});

test("job reuses matching customer and exact address", async () => {
  const result = await run({ job: true, fields: jobFields, customers: [{ id: "customer", first_name: "TEST",
    last_name: "User", mobile_number: "2025550123", addresses: [{ id: "existing", street: "123 Example St",
      city: "Washington", state: "DC", zip: "20001" }] }] });
  assert.deepEqual(result.paths, ["/jobs"]);
  assert.equal(result.writes[0].address_id, "existing");
});

test("conflicting names, invalid addresses, previous exports and reservations prevent writes", async () => {
  for (const job of [false, true]) {
    const result = await run({ job, fields: jobFields, customers: [{ id: "other", first_name: "Other", mobile_number: "2025550123" }] });
    assert.equal(result.status, "identity");
    assert.equal(result.paths.length, 0);
    const existing = await run({ job, fields: { ...jobFields, housecall_pro_job_id: "old" } });
    assert.equal(existing.paths.length, 0);
    assert.equal(existing.status, "claimed");
    assert.equal((await run({ job, fields: jobFields, claimed: true })).paths.length, 0);
  }
  assert.equal((await run({ job: true })).status, "address");
  assert.equal((await run({ job: true, linked: "old" })).paths.length, 0);
});

test("job validation failure keeps field hints without logging customer details or retrying", async () => {
  const result = await run({ job: true, fields: jobFields, statuses: [201, 201, 400] });
  assert.equal(result.status, "review");
  assert.equal(result.paths.length, 3);
  assert.equal(result.events[0].details, "Check HCP job (HTTP 400): line_items, required");
});

test("uncertain job response requires review without another write", async () => {
  const result = await run({ job: true, fields: jobFields, statuses: [201, 201, null] });
  assert.equal(result.status, "review");
  assert.equal(result.paths.length, 3);
  assert.equal(result.links.length, 0);
});

test("five-digit street numbers never replace the postal code in new or saved forms", async () => {
  const source = fs.readFileSync("src/components/ui/address-autocomplete.tsx", "utf8");
  const fn = source.match(/function getZipCode\([^]*?\n\}/)[0];
  const zip = new Function(ts.transpile(fn) + "\nreturn getZipCode;")();
  const street = "12345 Example St, Charlotte, NC";
  assert.equal(zip(street), "");
  assert.equal(zip(street + " 28202-1234, USA"), "28202-1234");
  const fields = { service_address: street + " 28202, USA", message: "ZIP code: 12345" };
  const result = await run({ job: true, fields, statuses: [201, 201, 201] });
  assert.equal(result.writes[1].zip, "28202");
  assert.equal(result.writes[1].street, "12345 Example St");
  fields.message = "ZIP code: 99999";
  assert.equal((await run({ job: true, fields })).status, "address");
});

test("a repair request keeps each oven and cooktop with its own model and symptoms in HCP", async () => {
  const source = fs.readFileSync("src/components/sections/repair-request.ts", "utf8");
  const form = {};
  new Function("exports", ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(form);
  assert.equal(form.formatPhone("+1 704-555-0183"), "(704) 555-0183");
  assert.equal(form.formatPhone("7045550183"), "(704) 555-0183");
  const appliances = [
    { ...form.newUnit("Oven"), problems: ["Not heating"], model: "TOP" },
    { ...form.newUnit("Oven"), details: "Lower oven runs hot", model: "LOWER" },
    { ...form.newUnit("Cooktop"), problems: ["Installation"], model: "C123" },
  ];
  const { appliance, symptoms, model } = form.describe(appliances);
  assert.equal(appliance, "2 × Oven, Cooktop");
  assert.equal(model, "");
  assert.equal(form.describe([appliances[0]]).model, "TOP");
  const fields = { ...jobFields, appliance, message: "ZIP code: 20001\n\nSymptoms: " + symptoms };
  const result = await run({ fields });
  assert.equal(result.writes.length, 1);
  const note = result.writes[0].note;
  assert.match(note, /1\. Oven · Model: TOP\nNot heating/);
  assert.match(note, /2\. Oven · Model: LOWER\nLower oven runs hot/);
  assert.match(note, /3\. Cooktop · Model: C123\nInstallation/);
});
