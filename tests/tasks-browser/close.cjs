const {
  chromium,
} = require("../../tmp/dapl-stage/node_modules/playwright-core");
const { accounts } = require("../../tmp/dapl-stage/local.json");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:3319";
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
    const panel = p.locator(".draw");
    const closed = () => panel.waitFor({ state: "detached", timeout: 5000 });
    const title = panel.getByPlaceholder("Название", { exact: true });
    await button("+ Идея").click();
    await panel.getByLabel("Пространство").selectOption("Team");
    await button("Закрыть").click();
    await closed();
    console.log("PASS empty team idea closes immediately");
    await button("+ Идея").click();
    await button("Создать").click();
    await panel.getByText("Введите название").waitFor();
    await title.fill("Test draft");
    await button("Закрыть").click();
    await button("Продолжить редактирование").click();
    assert.equal(await title.inputValue(), "Test draft");
    await button("Закрыть").click();
    await button("Закрыть без сохранения").click();
    await closed();
    console.log("PASS validation and discard confirmation");
    for (const [index, name] of [
      "+ Идея",
      "+ Новая задача",
      "+ Заметка",
    ].entries()) {
      await button(name).click();
      const text = "QA-close-" + Date.now();
      if (!index) await panel.getByLabel("Пространство").selectOption("Team");
      await title.fill(text);
      if (index === 1) await title.press("Enter");
      else await button("Создать").click();
      await closed();
      const saved = (await post({ op: "read" })).rows.filter(
        (x) => x.data.title === text,
      );
      assert.equal(saved.length, 1);
      const row = saved[0];
      console.log("PASS", row.data.kind, "saved once and panel closed");
      const archived = await post({
        op: "trash",
        id: row.id,
        revision: row.revision,
      });
      await post({
        op: "purge",
        id: row.id,
        revision: archived.revision,
        confirmed: true,
      });
    }
    await p.goto(base + "/admin/tasks?new=Idea");
    await title.waitFor();
    await button("Закрыть").click();
    await closed();
    await p.reload();
    await p.locator(".locale select").waitFor();
    assert(!new URL(p.url()).searchParams.has("new"));
    assert.equal(await panel.count(), 0);
    console.log("PASS quick link stays closed after reload");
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
