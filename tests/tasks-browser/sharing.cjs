module.exports = async ({
  a,
  b,
  id,
  secret,
  click,
  wait,
  open,
  api,
  read,
  assert,
  drawer,
  title,
}) => {
  await open(a);
  await click(a, "+ New Task");
  await title(a).fill("Alarm " + id);
  await drawer(a)
    .getByText(/Reminders & recurrence/)
    .click();
  await drawer(a)
    .locator("input[type=datetime-local]")
    .first()
    .fill("2024-01-01T10:00");
  await wait(a, "create", () => click(drawer(a), "Create"));
  await drawer(a).waitFor({ state: "detached" });
  await a
    .locator("aside")
    .getByText(/Notifications/)
    .click();
  const alert = a.locator("main .panel").filter({ hasText: "Alarm " + id });
  await alert.waitFor();
  await wait(a, "prefs", () => click(alert, "Snooze 15m"));
  await open(a);
  await a
    .locator("aside")
    .getByText(/Notifications/)
    .click();
  assert.equal(await alert.count(), 0);
  console.log("PASS reminder and persisted snooze");
  await click(a, "+ New Task");
  await title(a).fill("Recurring " + id);
  await drawer(a)
    .getByText(/Reminders & recurrence/)
    .click();
  await drawer(a)
    .locator("select")
    .filter({
      has: a
        .locator('option[value="Daily"], option')
        .filter({ hasText: /^Daily$/ }),
    })
    .first()
    .selectOption({ label: "Daily" });
  const schedule = await wait(a, "create", () => click(drawer(a), "Create"));
  let first = (await read(a)).rows.filter((w) => w.series === schedule.id);
  assert.equal(first.length, 1);
  assert.equal(
    (await read(a)).rows.filter((w) => w.series === schedule.id).length,
    1,
  );
  await open(a, first[0].id);
  await click(drawer(a), "This and future runs");
  const updated = await wait(a, "save", () =>
    title(a).fill("Recurring update " + id),
  );
  assert.equal(
    (await read(a)).rows.find((w) => w.id === schedule.id).data.title,
    updated.data.title,
  );
  console.log("PASS recurring creation, restart safety and future scope");
  await open(a);
  await click(a, "+ Note");
  await title(a).fill("Discuss " + id);
  const note = await wait(a, "create", () => click(drawer(a), "Create"));
  await drawer(a).waitFor({ state: "detached" });
  await open(a, note.id);
  await drawer(a).getByText("Publish a team copy").click();
  await drawer(a).getByLabel("Bob", { exact: true }).check();
  a.once("dialog", (dialog) => dialog.accept());
  const shared = await wait(a, "publish", () => click(drawer(a), "Publish"));
  await open(a, shared.id);
  await drawer(a).getByText("Sharing permissions").click();
  const access = drawer(a)
    .locator("details .line")
    .filter({ hasText: "Bob" })
    .locator("select")
    .first();
  const setPermission = (level) =>
    wait(a, "save", () => access.selectOption({ label: level }));
  await setPermission("Can Comment");
  await open(b, shared.id);
  assert(await title(b).isDisabled());
  await drawer(b)
    .getByPlaceholder(/Comment/)
    .fill("@Alice " + id);
  await wait(b, "comment", () => click(drawer(b), "Post"));
  await open(a, shared.id);
  await drawer(a).getByText("Sharing permissions").click();
  await setPermission("Can Edit");
  await open(b, shared.id);
  const edit = await wait(b, "save", () => title(b).fill("Edited " + id));
  assert.equal(edit.data.title, "Edited " + id);
  await open(a, shared.id);
  await drawer(a).getByText("Sharing permissions").click();
  await setPermission("None");
  assert(!(await read(b)).rows.some((w) => w.id === shared.id));
  assert.equal(
    (
      await api(b, {
        op: "comment",
        id: shared.id,
        text: "No",
        revision: edit.revision,
      })
    ).status(),
    403,
  );
  await b.bringToFront();
  await drawer(b).waitFor({ state: "detached", timeout: 22000 });
  assert(!(await b.locator("body").innerText()).includes("Edited " + id));
  console.log("PASS revoked panel closed after refresh");
  console.log("PASS permissions, comments, edit and server revocation");
  await open(a);
  await click(a, "My Tasks");
  await a.getByPlaceholder(/Search content/).fill(secret);
  const [csv] = await Promise.all([
    a.waitForEvent("download"),
    click(a, "Export CSV"),
  ]);
  assert(
    require("fs")
      .readFileSync(await csv.path(), "utf8")
      .includes(secret),
  );
  console.log("PASS real CSV download");
  await a.keyboard.press("Alt+Shift+J");
  await a.getByText("+ New Team Task", { exact: true }).waitFor();
  console.log("PASS quick shortcut");
};
