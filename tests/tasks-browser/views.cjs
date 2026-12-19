module.exports = async ({
  a,
  c,
  task,
  id,
  secret,
  click,
  wait,
  open,
  read,
  assert,
  drawer,
  title,
}) => {
  const tab = async (p, t) => click(p.locator("aside"), t);
  const search = async (p, q) => p.getByPlaceholder(/Search content/).fill(q);
  await open(a);
  await tab(a, "My Tasks");
  await search(a, secret);
  const mode = async (x) => wait(a, "prefs", () => click(a, x));
  await mode("Board");
  const card = a.locator(".board article").filter({ hasText: secret });
  await card.waitFor();
  const result = await wait(a, "save", () =>
    card.dragTo(a.locator(".board>div").nth(1)),
  );
  assert.equal(result.data.status, "In Progress");
  await mode("Calendar");
  await a.locator(".calendar").waitFor();
  await mode("List");
  await a.locator("article").filter({ hasText: secret }).first().waitFor();
  await open(a);
  await tab(a, "My Tasks");
  await search(a, secret);
  await a.locator("article").filter({ hasText: secret }).first().waitFor();
  await mode("Table");
  console.log("PASS drag/drop, calendar, list, persistence");
  const row = a.locator("tbody tr").filter({ hasText: secret });
  await row.waitFor();
  await wait(a, "save", () => row.getByLabel("Complete").click());
  assert((await read(a)).rows.find((w) => w.id === task.id).data.completed);
  await wait(a, "save", () => click(a, "Undo"));
  assert.equal(
    (await read(a)).rows.find((w) => w.id === task.id).data.completed,
    "",
  );
  await wait(a, "archive", () => click(row, "Archive"));
  await tab(a, "Archive");
  const entry = () => a.locator("article").filter({ hasText: secret });
  await wait(a, "trash", () => click(entry(), "Trash"));
  await tab(a, "Trash");
  await wait(a, "restore", () => click(entry(), "Restore"));
  assert.equal(
    (await read(a)).rows.find((w) => w.id === task.id).data.state,
    "Live",
  );
  console.log("PASS complete, undo, archive, trash, restore");
  await open(c);
  await tab(c, "Team Analytics");
  assert(!(await c.locator("main").innerText()).includes(secret));
  await c.screenshot({ path: "tmp/dapl-stage/mobile.png" });
  assert(
    await c
      .locator("body")
      .evaluate((el) => el.scrollWidth <= window.innerWidth + 1),
  );
  console.log("PASS 390px analytics layout");
  await open(a, task.id);
  const another = await a.context().newPage();
  await open(another, task.id);
  await wait(a, "save", () => drawer(a).locator("textarea").fill("First edit"));
  const [conflict] = await Promise.all([
    another.waitForResponse(
      (r) => r.url().endsWith("/api/admin/tasks") && r.status() === 409,
      { timeout: 8500 },
    ),
    drawer(another).locator("textarea").fill("Second edit"),
  ]);
  assert.equal(conflict.status(), 409);
  assert.equal(
    await drawer(another).locator("textarea").inputValue(),
    "Second edit",
  );
  assert.equal(
    (await read(a)).rows.find((w) => w.id === task.id).data.body,
    "First edit",
  );
  await another.close();
  console.log("PASS concurrent edit, conflict, draft retained");
  await open(a);
  await click(a, "+ Idea");
  await title(a).fill("Idea " + id);
  const idea = await wait(a, "create", () => click(drawer(a), "Create"));
  await drawer(a).waitFor({ state: "detached" });
  await open(a, idea.id);
  const linked = await wait(a, "convert", () =>
    click(drawer(a), "Create linked task"),
  );
  assert(idea.personal && linked.personal && linked.data.source === idea.id);
  assert(!(await read(c)).rows.find((w) => w.id === idea.id));
  console.log("PASS private idea conversion and link");
};
