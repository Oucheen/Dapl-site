const {
    chromium,
  } = require("../../tmp/dapl-stage/node_modules/playwright-core"),
  assert = require("node:assert/strict");
const { accounts } = require("../../tmp/dapl-stage/local.json");
const base = "http://127.0.0.1:3319";
const pages = {},
  errors = [];
let browser;
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const click = async (p, name) => btn(p, name).first().click();
const api = async (p, body) => {
  let r = await p.request.post(base + "/api/admin/tasks", {
    headers: { "x-dapl-work": "1" },
    data: body,
  });
  return r;
};
const read = async (p) => {
  let r = await api(p, { op: "read" });
  assert.equal(r.status(), 200);
  return r.json();
};
const open = async (p, id = "") => {
  await p.goto(base + "/admin/tasks" + (id ? "?id=" + id : ""));
  await btn(p, "+ New Task").waitFor({ timeout: 60000 });
  if (id) await p.getByPlaceholder("Title", { exact: true }).waitFor();
};
const wait = async (p, op, fn) => {
  const [r] = await Promise.all([
    p.waitForResponse(
      (r) =>
        r.url().endsWith("/api/admin/tasks") &&
        r
          .request()
          .postData()
          ?.includes('"op":"' + op + '"'),
      { timeout: 20000 },
    ),
    fn(),
  ]);
  if (!r.ok()) throw Error(op + " " + r.status() + " " + (await r.text()));
  return r.json();
};
async function login(name) {
  const ctx = await browser.newContext({
    viewport: { width: name === "Carol" ? 390 : 1440, height: 900 },
    acceptDownloads: true,
  });
  await ctx.route("**/*", (r) =>
    r
      .request()
      .url()
      .startsWith(base + "/")
      ? r.continue()
      : r.abort(),
  );
  const p = (pages[name] = await ctx.newPage());
  p.setDefaultTimeout(9000);
  p.setDefaultNavigationTimeout(90000);
  p.on("console", (m) => {
    if (
      name === "Alice" &&
      m.type() === "error" &&
      !m.text().includes("Failed to load") &&
      !p.logged &&
      (p.logged = true)
    )
      console.log("console", m.text().slice(0, 155));
  });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("JS", e.message.slice(0, 110));
  });
  p.on("response", (r) => {
    if (r.url().endsWith("/api/admin/tasks") && !r.ok())
      console.log(name, r.status());
  });
  await p.goto(base + "/admin/leads/login?returnTo=/admin/tasks");
  await p.locator("input[name=password]").fill(accounts[name]);
  await p.locator("button[type=submit]").click();
  await p.waitForURL(base + "/admin/tasks", { timeout: 60000 });
  await btn(p, "+ New Task").waitFor({ timeout: 60000 });
  const s = await read(p);
  assert.equal(s.people.find((x) => x.id === s.me).name, name);
  console.log("LOGIN", name, s.rights.length);
  return p;
}
async function main() {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const anon = await browser.newContext();
  const denied = await anon.request.post(base + "/api/admin/tasks", {
    headers: { "x-dapl-work": "1" },
    data: { op: "read" },
    maxRedirects: 0,
  });
  assert.equal(denied.status(), 401);
  const loggedOut = await anon.newPage();
  await anon.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(base + "/")
      ? route.continue()
      : route.abort(),
  );
  await loggedOut.goto(base + "/admin/tasks");
  await loggedOut.locator("input[name=password]").waitFor();
  assert.equal(new URL(loggedOut.url()).pathname, "/admin/leads/login");
  await anon.close();
  console.log("PASS unauthenticated API denied");
  const a = await login("Alice"),
    b = await login("Bob"),
    c = await login("Carol");
  const id = Date.now().toString().slice(-7);
  const secret = "Личное Київ " + id;
  await click(a, "My Tasks");
  const q = a.getByPlaceholder(/Quick add Task/);
  const task = await wait(a, "create", async () => {
    await q.fill(secret);
    await q.press("Enter");
  });
  await a.getByText(secret, { exact: false }).first().waitFor();
  await open(a, task.id);
  await wait(a, "save", () =>
    a.locator(".draw textarea").fill("Private body " + id),
  );
  console.log("PASS fast add and autosave");
  await a.screenshot({ path: "tmp/dapl-stage/drawer.png" });

  const drawer = (p) => p.locator(".draw"),
    title = (p) => drawer(p).getByPlaceholder("Title", { exact: true });
  const fixture = {
    a,
    b,
    c,
    task,
    id,
    secret,
    click,
    btn,
    wait,
    open,
    api,
    read,
    assert,
    drawer,
    title,
  };
  await require("./privacy.cjs")(fixture);
  await require("./views.cjs")(fixture);
  await require("./sharing.cjs")(fixture);
  await require("./roles.cjs")(fixture);
  assert.deepEqual(errors, []);
}
main()
  .catch(async (e) => {
    console.error(
      e.message.slice(0, 450),
      e.stack
        ?.split("\n")
        .filter((x) => x.includes("cjs"))
        .slice(-2),
    );
    for (const [n, p] of Object.entries(pages))
      console.log(
        n,
        p.url(),
        (
          await p
            .locator("body")
            .innerText({ timeout: 1000 })
            .catch(() => "")
        ).slice(-330),
      );
    process.exitCode = 1;
  })
  .finally(() => browser?.close());
