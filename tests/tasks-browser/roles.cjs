module.exports = async ({
  a,
  b,
  c,
  task,
  click,
  wait,
  open,
  api,
  read,
  assert,
  drawer,
}) => {
  await open(c);
  await click(c.locator("aside"), "Settings");
  const panel = c
    .locator("main .panel")
    .filter({ hasText: "Corporate permissions" });
  await panel.locator("select").first().selectOption({ label: "Bob" });
  const right = panel.getByLabel("Export", { exact: true });
  const original = (await read(b)).rights;
  const bob = (await read(b)).me;
  try {
    await right.uncheck();
    await wait(c, "roles", () => click(panel, "Save permissions"));
    assert(!(await read(b)).rights.includes("Export"));
    await open(b);
    await click(b, "Team Tasks");
    await wait(b, "prefs", () => click(b, "Board"));
    assert(!(await read(b)).rights.includes("Export"));
    const team = (await read(b)).rows.find(
      (w) => !w.personal && w.data.kind === "Task",
    );
    assert(team);
    assert.equal(
      (await api(b, { op: "export", ids: [team.id] })).status(),
      403,
    );
    assert.equal(
      (
        await api(b, { op: "roles", target: bob, rights: ["Approve"] })
      ).status(),
      403,
    );
    await right.check();
    await wait(c, "roles", () => click(panel, "Save permissions"));
    assert((await read(b)).rights.includes("Export"));
    console.log(
      "PASS mobile settings, user export, preference isolation, denied staff role change",
    );
  } finally {
    await api(c, {
      op: "roles",
      target: bob,
      department: "",
      rights: original,
    });
  }
  await a.setViewportSize({ width: 820, height: 1180 });
  await open(a, task.id);
  assert(
    await a
      .locator("body")
      .evaluate((el) => el.scrollWidth <= window.innerWidth + 1),
  );
  const copy = await wait(a, "copy", () => click(drawer(a), "Duplicate"));
  await open(a, copy.id);
  await wait(a, "trash", () => click(drawer(a), "Trash"));
  await click(drawer(a), "Close");
  await click(a.locator("aside"), "Trash");
  const trash = a.locator("article").filter({ hasText: copy.data.title });
  a.once("dialog", (d) => d.dismiss());
  await click(trash, "Delete forever");
  assert((await read(a)).rows.some((w) => w.id === copy.id));
  a.once("dialog", (d) => d.accept());
  await wait(a, "purge", () => click(trash, "Delete forever"));
  assert(!(await read(a)).rows.some((w) => w.id === copy.id));
  assert((await read(a)).rows.some((w) => w.id === task.id));
  console.log(
    "PASS tablet drawer, duplicate, cancel delete, confirm delete of test copy",
  );
};
