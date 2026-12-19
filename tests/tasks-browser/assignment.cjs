const {
  chromium,
} = require("../../tmp/dapl-stage/node_modules/playwright-core");
const { accounts } = require("../../tmp/dapl-stage/local.json");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:3319";
async function post(p, data) {
  const response = await p.request.post(base + "/api/admin/tasks", {
    headers: { "x-dapl-work": "1" },
    data,
  });
  assert.equal(response.status(), 200);
  return response.json();
}
async function login(browser, name) {
  const ctx = await browser.newContext();
  await ctx.route("**/*", (r) =>
    r
      .request()
      .url()
      .startsWith(base + "/")
      ? r.continue()
      : r.abort(),
  );
  const p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  p.on("response", (r) => {
    if (r.request().method() === "GET" && r.url().endsWith("/api/admin/tasks"))
      console.log(name, "SSE", r.status());
  });
  await p.goto(base + "/admin/leads/login?returnTo=/admin/tasks");
  await p.locator("input[name=password]").fill(accounts[name]);
  await p.locator("button[type=submit]").click();
  await p.locator(".locale select").waitFor();
  console.log("Signed in", name);
  const s = await post(p, { op: "read" });
  assert.equal(s.people.find((x) => x.id === s.me).name, name);
  return { p, s };
}
async function main() {
  const browser = await chromium.launch({ channel: "msedge" });
  let a, job;
  try {
    const { p: alice } = await login(browser, "Alice");
    const { p: b, s: staff } = await login(browser, "Bob");
    a = alice;
    const title = "Тест синхронизации " + Date.now();
    await b.locator(".wk aside button").nth(1).click();
    await a.locator(".wk aside button").nth(2).click();
    await a.locator("main > .line:first-child .primary").last().click();
    const form = a.locator(".draw");
    await form
      .locator("input[autofocus],input[placeholder]")
      .first()
      .fill(title);
    await form.locator(".pair select").last().selectOption(staff.me);
    let navigations = 0;
    b.on("framenavigated", (frame) => {
      if (frame === b.mainFrame()) navigations++;
    });
    const alert = b.locator(".assignment-alert").filter({ hasText: title });
    const api = a.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        r.url().endsWith("/api/admin/tasks") &&
        r.request().postData().includes('"op":"create"'),
    );
    const started = Date.now();
    await form.locator("header button.primary").click();
    const response = await api;
    assert(response.ok(), String(response.status()));
    job = await response.json();
    const committed = Date.now();
    assert.equal(job.data.assignee, staff.me);
    await alert.waitFor({ timeout: 6000 });
    console.log(
      "Assignment appeared in",
      Date.now() - committed,
      "ms after save,",
      Date.now() - started,
      "ms after click",
    );
    await b
      .locator("main")
      .getByText(title, { exact: false })
      .first()
      .waitFor({ timeout: 3000 });
    assert.equal(navigations, 0);
    assert.equal(await alert.count(), 1);
    await alert.locator("a").click();
    await b.locator(".draw").waitFor();
    assert.equal(
      await b.locator(".draw input[placeholder]").first().inputValue(),
      title,
    );
    assert.equal(navigations, 0);
    await b.locator(".draw header button").last().click();
    await b.locator(".wk aside button").nth(9).click();
    await b
      .locator("main")
      .getByText(title, { exact: false })
      .first()
      .waitFor({ timeout: 3500 });
    assert.equal(await alert.count(), 0);
    console.log(
      "PASS task list, direct opening and notifications inbox without navigation",
    );
  } finally {
    try {
      if (job?.id) {
        const trashed = await post(a, {
          op: "trash",
          id: job.id,
          revision: job.revision,
        });
        await post(a, {
          op: "purge",
          id: job.id,
          revision: trashed.revision,
          confirmed: true,
        });
      }
    } finally {
      await browser.close();
    }
  }
}
main().catch((e) => {
  console.error(
    e.message.slice(0, 500),
    e.stack
      .split("\n")
      .filter((x) => x.includes("cjs"))
      .slice(-3),
  );
  process.exitCode = 1;
});
