const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { PGlite } = require("@electric-sql/pglite");
const read = (file) => fs.readFileSync(file, "utf8");
function load(file, imports = {}) {
  const result = {};
  const code = ts.transpileModule(read(file), {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  new Function("exports", "require", code)(
    result,
    (key) => imports[key] || require(key),
  );
  return result;
}
const work = load("src/lib/work.ts");
const api = load("src/lib/work-actions.ts", { "./work": work });
const people = ["alice", "bob", "chief"].map((id) => ({
  id,
  name: id,
  department: "HQ",
}));
const [alice, bob, chief] = people.map(({ id }) => ({
  me: id,
  people,
  rights: id === "bob" ? ["Create"] : work.grants,
  admin: id === "chief",
}));
const cmd = (op, v) => api.command.parse({ op, ...v });
const create = (kind, personal = true, patch = {}) => ({
  id: crypto.randomUUID(),
  revision: 1,
  owner_id: "alice",
  personal,
  data: api.mutate(
    alice,
    cmd("create", {
      personal,
      form: {
        ...work.blank(kind, "alice"),
        title: "Секрет · перевірка",
        ...patch,
      },
    }),
  ),
});
async function main() {
  const db = new PGlite();
  await db.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;",
  );
  await db.exec(read("supabase/tasks.sql"));
  await db.exec(read("supabase/tasks.sql"));
  const insert = (w) =>
    db.query(
      "insert into work_items(id,owner_id,personal,data) values ($1,$2,$3,$4)",
      [w.id, w.owner_id, w.personal, w.data],
    );
  const rows = async (c) =>
    (await db.query("select work_read($1) as result", [c.me])).rows[0].result
      .rows;
  const privateRows = ["Task", "Note", "Idea"].map((x) => create(x));
  for (const w of privateRows) {
    const file = crypto.randomUUID();
    w.data = api.mutate(alice, cmd("file", { file, text: "secret.pdf" }), w);
    await insert(w);
    await db.query(
      "insert into work_files(id,item,uploader,body) values ($1,$2,'alice','YQ==')",
      [file, w.id],
    );
    for (const c of [bob, chief]) {
      assert.equal(work.visible(c, w), false);
      assert.throws(() => api.mutate(c, cmd("copy"), w));
      assert.equal(work.matching(await rows(c), "Секрет").length, 0);
    }
  }
  assert.equal((await rows(alice)).length, 3);
  for (const c of [alice, bob, chief]) {
    const result = (await db.query("select work_summary($1) as items", [c.me]))
      .rows[0].items;
    assert.equal(result.length, c === alice ? 1 : 0);
    assert.doesNotMatch(JSON.stringify(result), /secret.pdf/);
  }
  const original = privateRows[1];
  assert.throws(() =>
    api.mutate(alice, cmd("publish", { ids: ["bob"] }), original),
  );
  const published = {
    ...original,
    personal: false,
    data: api.mutate(
      alice,
      cmd("publish", { confirmed: true, ids: ["bob"] }),
      original,
    ),
  };
  assert(work.visible(bob, published));
  assert(!work.visible(chief, published));
  assert.equal(published.data.files.length, 0);
  assert.equal(published.data.history.length, 1);
  assert(!work.visible(bob, original));
  const testFile = crypto.randomUUID();
  const args = [original.id, 1, original.data, testFile, "alice", "YQ=="];
  const uploadSql = "select * from work_upload($1,$2,$3,$4,$5,$6)";
  assert.equal((await db.query(uploadSql, args)).rows.length, 1);
  assert.equal((await db.query(uploadSql, args)).rows.length, 0);
  assert.equal(
    (await db.query("select id from work_files where id=$1", [testFile])).rows
      .length,
    1,
  );
  const archived = create("Task");
  for (const op of ["archive", "trash", "restore"])
    archived.data = api.mutate(alice, cmd(op), archived);
  assert.equal(archived.data.state, "Live");
  assert.equal(archived.data.history.length, 4);
  console.log(
    "PASS widget isolation, explicit publication, independent history and restore",
  );
  await db.exec("set role authenticated");
  for (const sql of [
    "select * from work_files",
    "select * from work_items",
    "select work_read('alice')",
  ])
    await assert.rejects(db.query(sql));
  await db.exec("reset role");
  console.log(
    "PASS migration twice, direct SQL isolation, private task/note/idea, search",
  );
  let actor = alice;
  const route = load("src/app/api/admin/tasks/route.ts", {
    "@/lib/work": work,
    "@/lib/work-actions": api,
    "@/lib/admin-auth": {
      getCurrentAdminUser: () => ({
        id: actor.me,
        name: actor.me,
        role: actor.admin ? "admin" : "staff",
      }),
      getConfiguredAdminUsers: () => people,
      isElevatedAdminRole: () => actor.admin,
    },
    "@/lib/supabase-admin-users": { listCrmUsers: () => ({ users: [] }) },
  });
  process.env.SUPABASE_URL = "http://isolated.invalid";
  global.fetch = async (url, opts) => {
    if (url.endsWith("rpc/work_tick")) {
      await db.exec("select work_tick()");
      return Response.json(null);
    }
    if (url.endsWith("rpc/work_read"))
      return Response.json({
        rows: await rows({ me: JSON.parse(opts.body).actor }),
        profiles: [],
      });
    if (url.includes("work_files?"))
      return Response.json(
        (
          await db.query(
            "select body from work_files where id=$1 and item=$2",
            ["id", "item"].map((k) =>
              new URL(url).searchParams.get(k).slice(3),
            ),
          )
        ).rows,
      );
    throw Error("unexpected network");
  };
  const post = (a) =>
    route.POST(
      new Request("http://localhost/api/admin/tasks", {
        method: "POST",
        headers: { "x-dapl-work": "1" },
        body: JSON.stringify(a),
      }),
    );
  for (const w of privateRows) {
    const a = { id: w.id, file: w.data.files[0].id };
    actor = alice;
    assert.equal(await (await post({ ...a, op: "download" })).text(), "a");
    for (actor of [bob, chief]) {
      assert.equal((await post({ ...a, op: "download" })).status, 403);
      assert.equal(
        (await post({ ...a, op: "trash", revision: 1 })).status,
        403,
      );
      assert.equal((await (await post({ op: "read" })).json()).rows.length, 0);
      assert.doesNotMatch(
        await (await post({ op: "export", ids: [w.id] })).text(),
        /Секрет/,
      );
    }
  }
  console.log(
    "PASS route owner download and denied employee/admin downloads, trash, read, CSV",
  );
  const task = create("Task", false, {
    visibility: "Selected Users",
    assignee: "bob",
    approval: true,
    needComment: true,
  });
  assert(work.visible(bob, task));
  assert(!work.visible({ ...chief, rights: [] }, task));
  const save = (changes) =>
    api.mutate(bob, cmd("save", { form: { ...task.data, ...changes } }), task);
  assert.throws(() => save({ approval: false }));
  assert.throws(() => save({ status: "Completed" }));
  task.data = save({ status: "Completed", result: "Ready" });
  assert.equal(task.data.status, "Pending Review");
  assert.throws(() => api.mutate(bob, cmd("approve"), task));
  assert.throws(() => api.mutate(alice, cmd("revision"), task));
  task.data = api.mutate(alice, cmd("revision", { text: "Fix" }), task);
  task.data = save({ status: "Completed" });
  task.data = api.mutate(alice, cmd("approve"), task);
  assert.equal(task.data.by, "bob");
  const note = create("Note", false, {
    visibility: "Selected Users",
    access: { bob: "View Only" },
  });
  assert.throws(() => api.mutate(bob, cmd("comment", { text: "Hi" }), note));
  note.data.access.bob = "Can Comment";
  assert.equal(
    api.mutate(bob, cmd("comment", { text: "Hi" }), note).comments.length,
    1,
  );
  assert.throws(() => api.mutate(bob, cmd("save", { form: note.data }), note));
  console.log(
    "PASS approval, return, completion, selected users and note rights",
  );
  const recurring = create("Task");
  Object.assign(recurring.data.repeat, {
    mode: "Monthly",
    start: "2024-01-31T10:00",
    next: "2024-01-31T10:00",
    end: "2024-03-31",
  });
  await insert(recurring);
  await db.exec("select work_tick();select work_tick()");
  const occ = (
    await db.query(
      "select occurrence::date::text as day from work_items where series is not null order by occurrence",
    )
  ).rows;
  assert.deepEqual(
    occ.map((x) => x.day),
    ["2024-01-31", "2024-02-29", "2024-03-31"],
  );
  assert.equal(work.ny(new Date("2025-03-09T07:00Z")), "2025-03-09T03:00");
  assert.equal(work.ny(new Date("2025-11-02T06:00Z")), "2025-11-02T01:00");
  const row = (await rows(alice)).find((x) => x.series === recurring.id);
  const pair = "select * from work_pair($1,$2,$3,$4,$5,$6)";
  const params = [
    row.id,
    1,
    { ...row.data, title: "Both" },
    recurring.id,
    2,
    { ...recurring.data, title: "Both" },
  ];
  await db.query(pair, params);
  await assert.rejects(db.query(pair, params));
  await assert.rejects(db.query(pair, [...params.slice(0, 4), 3, params[5]]));
  assert.equal(
    (await rows(alice)).find((x) => x.id === recurring.id).revision,
    3,
  );
  console.log("PASS transaction rollback and stale revisions");
  console.log("PASS recurrence restarts, leap year and New York DST");
  const React = require("react");
  const render = (component, props) =>
    require("react-dom/server").renderToStaticMarkup(
      React.createElement(component, props),
    );
  const imports = {
    "@/lib/work": work,
    "./tasks.css": {},
    "./i18n": load("src/app/admin/tasks/i18n.ts"),
    "next/navigation": {},
  };
  const folder = "src/app/admin/tasks/";
  const client = load(folder + "client.tsx", imports);
  const editor = load(folder + "editor.tsx", {
    ...imports,
    "./client": client,
  });
  const { Views } = load(folder + "views.tsx", {
    ...imports,
    "./client": client,
    "./editor": editor,
  });
  const t = {
    s: { ...alice, prefs: {}, profiles: [], rows: privateRows },
    name: (id) => id,
  };
  const page = load(folder + "page.tsx", {
    ...imports,
    "./client": { ...client, useWork: () => t },
    "./editor": editor,
    "./views": { Views },
    "next/link": { default: "a" },
  });
  assert.match(render(page.default, {}), /Total Active/);
  for (const mode of ["Table", "List", "Board", "Calendar", "Grid"]) {
    assert.match(
      render(Views, { mode, t, rows: [privateRows[0]] }),
      new RegExp(privateRows[0].data.title),
    );
  }
  for (const w of privateRows) {
    assert.match(
      render(editor.Editor, {
        tools: t,
        draft: { row: w, initial: work.form.parse(w.data), personal: true },
      }),
      /Activity log/,
    );
  }
  console.log(
    "PASS React rendering of overview, views and task, note and idea panels",
  );
  for (const [mode, expected] of Object.entries({
    Daily: 7,
    Weekdays: 5,
    Weekends: 2,
    Weekly: 1,
    "Selected days": 2,
    Hourly: 14,
    "Every N days": 4,
    Custom: 1,
    "Last day": 1,
  })) {
    const schedule = create("Task");
    Object.assign(schedule.data.repeat, {
      mode,
      start: "2024-01-29T08:00",
      next: "2024-01-29T08:00",
      end: "2024-02-04",
      interval: mode === "Hourly" ? 12 : 2,
      days: ["1", "3"],
      dates: ["2024-01-31"],
    });
    await insert(schedule);
    await db.exec("select work_tick();select work_tick()");
    const n = (
      await db.query(
        "select count(*)::int as total from work_items where series=$1",
        [schedule.id],
      )
    ).rows[0].total;
    assert.equal(n, expected, mode);
  }
  const checklist = create("Task", false, {
    visibility: "Selected Users",
    assignee: "bob",
    checks: [
      {
        id: crypto.randomUUID(),
        title: "Inspect",
        who: "bob",
        due: "",
        done: "",
      },
    ],
  });
  await insert(checklist);
  const stored = (await rows(bob)).find((w) => w.id === checklist.id);
  const tick = (title) =>
    api.mutate(
      bob,
      cmd("save", {
        form: {
          ...stored.data,
          checks: [{ ...stored.data.checks[0], title, done: "yes" }],
        },
      }),
      stored,
    );
  assert(tick("Inspect").checks[0].done);
  assert.throws(() => tick("Changed"));
  console.log(
    "PASS assignee may tick but not rename a PostgreSQL checklist item",
  );
  const locked = create("Task", false, {
    visibility: "Department",
    department: "HQ",
    assignee: "bob",
    needFile: true,
    needChecks: true,
  });
  assert(work.visible({ ...bob, me: "chief" }, locked));
  assert(
    !work.visible(
      {
        ...bob,
        me: "chief",
        people: people.map((x) => ({ ...x, department: "Other" })),
      },
      locked,
    ),
  );
  assert.throws(() =>
    api.mutate(
      bob,
      cmd("save", { form: { ...locked.data, status: "Completed" } }),
      locked,
    ),
  );
  assert.throws(() =>
    api.mutate(
      bob,
      cmd("save", { form: { ...locked.data, due: "2025-02-01" } }),
      locked,
    ),
  );
  assert.throws(() =>
    api.mutate(
      alice,
      cmd("create", {
        form: {
          ...work.blank("Task", "alice"),
          title: "Personal",
          assignee: "bob",
        },
      }),
    ),
  );
  console.log(
    "PASS all repeat modes, department, checklist, deadline and owner restrictions",
  );
  await db.close();
}
main().catch((e) => {
  console.error(e.message, e.stack?.slice(0, 650));
  process.exitCode = 1;
});
