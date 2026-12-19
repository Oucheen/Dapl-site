const {
  chromium,
} = require("../../tmp/dapl-stage/node_modules/playwright-core");
const { accounts } = require("../../tmp/dapl-stage/local.json");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:3319",
  path = "tmp/dapl-stage/";
async function test() {
  const browser = await chromium.launch({ channel: "msedge" });
  const ctx = await browser.newContext({
    viewport: { width: 1880, height: 980 },
  });
  const p = await ctx.newPage();
  const post = async (a) => {
    const r = await ctx.request.post(base + "/api/admin/tasks", {
      headers: { "x-dapl-work": "1" },
      data: a,
    });
    assert.equal(r.status(), 200);
    return r.json();
  };
  let original;
  try {
    await ctx.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(base + "/")
        ? r.continue()
        : r.abort(),
    );
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => console.log("JS", e.message.slice(0, 125)));
    await p.goto(base + "/admin/leads/login?returnTo=/admin/tasks");
    await p.locator("input[name=password]").fill(accounts.Carol);
    await p.locator("button[type=submit]").click();
    await p.locator(".locale select").waitFor();
    original = (await post({ op: "read" })).prefs;
    const save = async (fn) => {
      let [r] = await Promise.all([
        p.waitForResponse(
          (r) =>
            r.url().endsWith("/api/admin/tasks") &&
            r.request().postData()?.includes('"op":"prefs"'),
        ),
        fn(),
      ]);
      assert.equal(r.status(), 200);
    };
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const lang = async (v) => {
      await save(() => p.locator(".locale select").selectOption(v));
      await p.reload();
      await p.locator(".locale select").waitFor();
      assert.equal(await p.locator(".locale select").inputValue(), v);
      assert.equal((await post({ op: "summary" })).prefs.language, v);
    };
    await lang("ru");
    await button("Задачи команды").click();
    await save(() => button("Таблица").click());
    const table = p.locator(".work-table").first();
    await table.waitFor();
    const top = (await table.boundingBox()).y;
    await p.locator("[popovertarget]").first().click();
    await p.locator(".column-menu:popover-open").waitFor();
    assert.equal((await table.boundingBox()).y, top);
    await p.screenshot({ path: path + "ru-table.png" });
    await p.keyboard.press("Escape");
    const grip = p.locator(".grip").nth(2);
    const rect = await grip.boundingBox();
    const old = (await table.locator("th").nth(3).boundingBox()).width;
    await p.mouse.move(rect.x + 3, rect.y + 8);
    await p.mouse.down();
    await p.mouse.move(rect.x + 41, rect.y + 8, { steps: 5 });
    await save(() => p.mouse.up());
    const actual = (await table.locator("th").nth(3).boundingBox()).width;
    assert(Math.abs(actual - old - 38) < 2);
    console.log("PASS RU, persisted locale, popover, drag resize", old, actual);
    const drawer = p.locator(".draw");
    for (const [name, kind] of [
      ["+ Новая задача", "task"],
      ["+ Идея", "idea"],
      ["+ Заметка", "note"],
    ]) {
      await button(name).click();
      await drawer.waitFor();
      await drawer.screenshot({ path: path + kind + "-ru.png" });
      assert.equal(await drawer.getByPlaceholder("Название").count(), 1);
      assert(
        await drawer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      await button("Закрыть").click();
    }
    await lang("uk");
    await button("Завдання команди").click();
    await button("+ Нове завдання").click();
    await drawer.waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await drawer.screenshot({ path: path + "uk-mobile.png" });
    assert(await drawer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await button("Закрити").click();
    await lang("en");
    await button("Team Tasks").click();
    await table.waitFor();
    console.log("PASS UK, mobile, EN, preferences persisted");
  } finally {
    if (original) await post({ op: "prefs", prefs: original });
    await browser.close();
  }
}
test().catch((e) => {
  console.error(
    e.message.slice(0, 380),
    e.stack
      .split("\n")
      .filter((x) => x.includes("cjs"))
      .slice(-2),
  );
  process.exitCode = 1;
});
