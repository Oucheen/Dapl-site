module.exports = async ({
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
}) => {
  const drawer = (p) => p.locator(".draw");
  const title = (p) => drawer(p).getByPlaceholder("Title", { exact: true });
  const attach = async (p, name) => {
    const [res] = await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url().endsWith("/api/admin/tasks") &&
          r.request().headers()["content-type"]?.includes("multipart"),
      ),
      drawer(p)
        .locator("input[type=file]")
        .setInputFiles({
          name,
          mimeType: "text/plain",
          buffer: Buffer.from(secret),
        }),
    ]);
    if (!res.ok()) throw Error("file " + (await res.text()));
    const row = await res.json();
    const file = row.data.files.at(-1);
    const download = await api(p, {
      op: "download",
      id: row.id,
      file: file.id,
    });
    assert.equal(await download.text(), secret);
    return file.id;
  };
  const file = await attach(a, id + ".txt");
  await click(drawer(a), "Close");
  await click(a, "+ Note");
  await title(a).fill("Note " + id);
  await drawer(a)
    .locator("textarea")
    .fill("Конфіденційно " + id);
  const note = await wait(a, "create", () => click(drawer(a), "Create"));
  await drawer(a).waitFor({ state: "detached" });
  await open(a, note.id);
  const nf = await attach(a, "note" + id + ".txt");
  for (const p of [b, c]) {
    await p.goto("http://127.0.0.1:3319/admin/tasks?id=" + task.id);
    await btn(p, "+ New Task").waitFor();
    await p.getByPlaceholder(/Search content/).fill(id);
    assert.equal(await drawer(p).count(), 0);
    assert(!JSON.stringify(await read(p)).includes(secret));
    assert(!(await p.locator("body").innerText()).includes(id));
    for (const [item, f] of [
      [task, file],
      [note, nf],
    ]) {
      assert.equal(
        (await api(p, { op: "download", id: item.id, file: f })).status(),
        403,
      );
      assert.equal(
        (await api(p, { op: "trash", revision: 1, id: item.id })).status(),
        403,
      );
    }
    assert(
      !(
        await (await api(p, { op: "export", ids: [note.id, task.id] })).text()
      ).includes(id),
    );
  }
  console.log(
    "PASS task, note, attachment, direct URL, search and CSV isolation",
  );
  await open(a, note.id);
  await drawer(a).getByText("Publish a team copy").click();
  await drawer(a).getByLabel("Bob", { exact: true }).check();
  a.once("dialog", (dialog) => dialog.dismiss());
  await click(drawer(a), "Publish");
  assert(!(await read(b)).rows.some((w) => w.data.title === "Note " + id));
  a.once("dialog", (dialog) => dialog.accept());
  const shared = await wait(a, "publish", () => click(drawer(a), "Publish"));
  await open(b, shared.id);
  assert(await title(b).isDisabled());
  assert.equal(
    (
      await api(b, {
        op: "comment",
        id: shared.id,
        revision: shared.revision,
        text: "test",
      })
    ).status(),
    403,
  );
  assert(!(await read(c)).rows.some((w) => w.id === shared.id));
  console.log("PASS note publication confirmation and view-only");
  await open(a);
  await click(a, "Team Tasks");
  await click(a, "+ New Task");
  await title(a).fill("Approval " + id);
  await drawer(a).getByLabel("Assigned to").selectOption({ label: "Bob" });
  await drawer(a).getByLabel("Require approval").check();
  await drawer(a).getByLabel("Require checklist").check();
  await click(drawer(a), "+ Checklist item");
  await drawer(a)
    .locator("fieldset")
    .filter({ hasText: "Checklist" })
    .last()
    .locator("input:not([type])")
    .first()
    .fill("test");
  const job = await wait(a, "create", () => click(drawer(a), "Create"));
  await open(b, job.id);
  const mark = drawer(b)
    .locator("fieldset")
    .filter({ hasText: "Checklist" })
    .last()
    .locator("input[type=checkbox]")
    .first();
  await wait(b, "save", () => mark.check());
  console.log("PASS assignee checklist update");
  const submit = async () => {
    const result = await wait(b, "save", () => click(drawer(b), "Finish task"));
    assert.equal(result.data.status, "Pending Review");
  };
  await submit();
  await open(a, job.id);
  a.once("dialog", (d) => d.accept("Needs changes"));
  await wait(a, "revision", () => click(drawer(a), "Return for Revision"));
  await open(b, job.id);
  assert((await drawer(b).innerText()).includes("Needs changes"));
  await submit();
  await open(a, job.id);
  const done = await wait(a, "approve", () => click(drawer(a), "Approve"));
  assert.equal(done.data.status, "Completed");
  assert.equal(done.data.by, (await read(b)).me);
  console.log("PASS approval, revision, resubmission and completion");
};
