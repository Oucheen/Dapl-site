"use client";
import Link from "next/link";
import { translator, itemCount } from "./i18n";
import { useState, useEffect } from "react";
import {
  active,
  blank,
  deadline,
  form,
  grants,
  late,
  matching,
  ny,
  statuses,
  type Form,
  type Row,
} from "@/lib/work";
import { useWork, notices, type Tools } from "./client";
import { Editor, type Draft } from "./editor";
import { Views } from "./views";
const tabs = [
  "Overview",
  "My Tasks",
  "Team Tasks",
  "Notes",
  "Ideas & Development",
  "Recurring Tasks",
  "Completed",
  "Archive",
  "Trash",
  "Notifications",
  "Team Analytics",
  "Settings",
];
const templates = [
  "Check technician schedules",
  "Review missed calls",
  "Review poor-quality leads",
  "Review unpaid invoices",
  "Review ad spend",
  "Payroll · 1–15",
  "Payroll · 16–month end",
  "Review insurance expiration",
];
export default function Page() {
  const t = useWork();
  return t ? <Workspace key={t.s.me} t={t} /> : null;
}
function Workspace({ t }: { t: Tools }) {
  const { s, name, pref, run } = t,
    p = s.prefs;
  const tr = translator(p.language);
  const [tab, go] = useState("Overview"),
    [space, scope] = useState("My Work"),
    [draft, show] = useState<Draft>(),
    [q, search] = useState(""),
    [metric, filter] = useState(""),
    [employee, assign] = useState(""),
    [folder, setFolder] = useState(""),
    [priority, setPriority] = useState(""),
    [cat, category] = useState(""),
    [from, since] = useState(""),
    [to, until] = useState(""),
    [quick, type] = useState(""),
    [noteType, notes] = useState("All"),
    [role, user] = useState(s.me);
  const team = space === "Team",
    today = ny().slice(0, 10),
    analytics = s.rights.includes("Analytics");
  function open(w: Row) {
    show({ row: w, initial: form.parse(w.data), personal: w.personal });
  }
  useEffect(() => {
    const showTask = (e: Event) => {
      const target = s.rows.find(
        (x) => x.id === (e as CustomEvent<string>).detail,
      );
      if (target && !draft) open(target);
    };
    window.addEventListener("dapl-open-task", showTask);
    return () => window.removeEventListener("dapl-open-task", showTask);
  }, [s.rows, draft]);
  function fresh(
    kind: Form["kind"],
    personal = !team || kind === "Idea",
    template = "",
    alarm = false,
  ) {
    const initial = blank(kind, s.me);
    if (!personal)
      initial.visibility = kind === "Category" ? "Everyone" : "Selected Users";
    if (template) {
      initial.title = tr(template);
      initial.repeat.mode = template.startsWith("Payroll")
        ? "Monthly"
        : "Weekdays";
      initial.repeat.paused = true;
      if (template.startsWith("Payroll")) {
        if (template.includes("16")) initial.repeat.mode = "Last day";
        else
          initial.repeat.start = initial.repeat.start.slice(0, 8) + "15T09:00";
      }
      if (template.includes("insurance")) initial.repeat.mode = "Monthly";
    }
    if (alarm) initial.remindAt = ny(new Date(Date.now() + 3600000));
    show({ initial, personal });
  }
  useEffect(() => {
    const url = new URLSearchParams(location.search),
      n = url.get("new"),
      w = s.rows.find((x) => x.id === url.get("id"));
    const timer = setTimeout(() => {
      if (url.get("tab")) go(url.get("tab")!);
      if (w) open(w);
      if (n)
        fresh(
          n === "Note" || n === "Idea" ? n : "Task",
          n !== "Team Task",
          "",
          n === "Reminder",
        );
    }, 0);
    return () => clearTimeout(timer);
    // Apply deep links only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function navigate(x: string) {
    go(x);
    filter("");
    search("");
    assign("");
    setFolder("");
    setPriority("");
    category("");
    since("");
    until("");
    notes("All");
    if (x === "Team Tasks" || x === "Team Analytics") scope("Team");
    if (x === "My Tasks") scope("My Work");
  }
  const visible = matching(s.rows, q).filter(
    ({ data: d }) =>
      (!employee || d.assignee === employee) &&
      (!cat || d.category === cat) &&
      (!folder || d.folder === folder) &&
      (!priority || d.priority === priority) &&
      (!from || ny(new Date(d.created)).slice(0, 10) >= from) &&
      (!to || ny(new Date(d.created)).slice(0, 10) <= to),
  );
  const items = visible.filter((w) =>
    space === "My Work"
      ? w.personal || w.data.assignee === s.me || w.data.kind !== "Task"
      : w.personal !== team,
  );
  const live = items.filter((w) => w.data.state === "Live");
  const tasks = live.filter(
    ({ data: d }) => d.kind === "Task" && d.repeat.mode === "Off",
  );
  const pending = tasks.filter((x) => active(x.data));
  const cards: Record<string, Row[]> = {
    "Total Active": pending,
    "Due Today": pending.filter((x) => x.data.due === today),
    Upcoming: pending.filter((x) => x.data.due > today),
    "In Progress": pending.filter((x) => x.data.status === "In Progress"),
    Waiting: pending.filter((x) => x.data.status === "Waiting"),
    Overdue: pending.filter((x) => late(x.data)),
    "Pending Review": pending.filter((x) => x.data.status === "Pending Review"),
    Completed: tasks.filter((x) => x.data.status === "Completed"),
  };
  const isNote = tab === "Notes",
    isIdea = tab === tabs[4],
    archive = ["Archive", "Trash"].includes(tab),
    rec = tab === tabs[5];
  const kind = isNote ? "Note" : isIdea ? "Idea" : "Task";
  const rows = archive
    ? items.filter((x) => x.data.state === tab)
    : isNote
      ? live.filter(
          (x) =>
            x.data.kind === "Note" &&
            (noteType === "All" ||
              noteType ===
                (x.personal
                  ? "Personal"
                  : x.data.visibility === "Everyone"
                    ? "Company"
                    : "Shared")),
        )
      : isIdea
        ? live.filter((x) => x.data.kind === "Idea")
        : rec
          ? live.filter((x) => x.data.repeat.mode !== "Off")
          : tab === "Completed"
            ? cards.Completed
            : cards[metric] ||
              tasks.filter((x) => !metric || x.data.status === metric);
  const alerts = notices(s);
  const mode = archive
    ? "List"
    : isNote
      ? p.notes || "Grid"
      : p.view || "Table";
  function block(label: string, arr: Row[]) {
    return (
      <div className="panel stack" key={label}>
        <h3>
          {tr(label)} · {arr.length}
        </h3>
        {arr.slice(0, 6).map((w) => (
          <button
            className={"title " + (late(w.data) ? "danger" : "")}
            key={w.id}
            onClick={() => open(w)}
          >
            <small>
              {w.personal ? tr("Personal") : name(w.data.assignee)} ·{" "}
              {w.data.due}
            </small>
            {w.data.title}
          </button>
        ))}
        {!arr.length && <small>{tr("Nothing here yet")}</small>}
      </div>
    );
  }
  function stats() {
    const corp = visible.filter(
      (w) =>
        !w.personal &&
        w.data.kind === "Task" &&
        w.data.repeat.mode === "Off" &&
        w.data.state !== "Trash",
    );
    return (
      <section className="panel scroll">
        <h3>{tr("Team Workload · Employee Progress · Overdue by Employee")}</h3>
        <table>
          <thead>
            <tr>
              {[
                "Employee",
                "Assigned",
                "In progress",
                "Completed",
                "On time",
                "Late",
                "Overdue",
                "Returned",
                "On time %",
                "Avg hours",
              ].map((x) => (
                <th key={x}>{tr(x)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.people
              .filter((x) => !employee || employee === x.id)
              .map((x) => {
                const group = corp
                    .filter((w) => w.data.assignee === x.id)
                    .map((w) => w.data),
                  done = group.filter((d) => d.completed),
                  timed = done.filter((d) => d.due),
                  ok = timed.filter(
                    (d) => ny(new Date(d.completed)) <= deadline(d),
                  ).length;
                return (
                  <tr key={x.id}>
                    {[
                      x.name,
                      group.length,
                      group.filter((d) => d.status === "In Progress").length,
                      done.length,
                      ok,
                      timed.length - ok,
                      group.filter(late).length,
                      group.filter((d) =>
                        d.history.some((h) => h.event === "revision"),
                      ).length,
                      timed.length
                        ? Math.round((100 * ok) / timed.length) + "%"
                        : "—",
                      done.length
                        ? (
                            done.reduce(
                              (n, d) =>
                                n +
                                Date.parse(d.completed) -
                                Date.parse(d.created),
                              0,
                            ) /
                            3600000 /
                            done.length
                          ).toFixed(1)
                        : "—",
                    ].map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </section>
    );
  }
  const mine = s.rows.filter((w) => w.data.assignee === s.me && active(w.data));
  const selected = s.profiles.find((x) => x.user_id === role);
  return (
    <div className="wk shell" lang={p.language || "en"}>
      <aside className="stack">
        <Link href="/admin">← DAPL CRM</Link>
        <h3>
          {tr("Tasks & Notes")} ({mine.length}){" "}
          {mine.some((w) => late(w.data)) && (
            <span className="danger" aria-label={tr("Overdue")}>
              &#9679;
            </span>
          )}
        </h3>
        {tabs
          .filter((x) => analytics || x !== "Team Analytics")
          .map((x) => (
            <button
              key={x}
              className={x === tab ? "primary" : ""}
              onClick={() => navigate(x)}
            >
              {tr(x)}
              {x === "Notifications" ? " · " + alerts.length : ""}
            </button>
          ))}
      </aside>
      <main className="stack">
        <div className="line">
          <h2>{tr(tab)}</h2>
          <label className="locale">
            <span>{tr("Language")}</span>
            <select
              aria-label={tr("Language")}
              value={p.language || "en"}
              onChange={(e) => pref({ language: e.target.value })}
            >
              <option value="en">English</option>
              <option value="ru">Русский</option>
              <option value="uk">Українська</option>
            </select>
          </label>
          {tab !== "Team Analytics" &&
            ["My Work", "Personal", "Team"].map((x) => (
              <button
                key={x}
                className={space === x ? "primary" : ""}
                onClick={() => {
                  scope(x);
                  if (tab === "My Tasks" || tab === "Team Tasks")
                    go(x === "Team" ? "Team Tasks" : "My Tasks");
                }}
              >
                {tr(x)}
              </button>
            ))}
          <button className="primary" onClick={() => fresh("Task")}>
            {tr("+ New Task")}
          </button>
          <button onClick={() => fresh("Note")}>{tr("+ Note")}</button>
          <button onClick={() => fresh("Idea")}>{tr("+ Idea")}</button>
        </div>
        {!["Settings", "Notifications"].includes(tab) && (
          <div className="panel line">
            {tab !== "Team Analytics" && (
              <input
                placeholder={tr("Quick add " + kind + " · Enter")}
                value={quick}
                onChange={(e) => type(e.target.value)}
                onKeyDown={async (e) => {
                  if (
                    e.key !== "Enter" ||
                    !quick.trim() ||
                    e.repeat ||
                    e.nativeEvent.isComposing
                  )
                    return;
                  const personal = !team || isIdea;
                  const f = blank(kind, s.me);
                  f.title = quick;
                  if (!personal) f.visibility = "Selected Users";
                  type("");
                  if (!(await run({ op: "create", form: f, personal })))
                    type(quick);
                }}
              />
            )}
            <input
              placeholder={tr("Search content, tags, ID…")}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            {isNote ? (
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
              >
                <option value="">{tr("All folders")}</option>
                {Array.from(
                  new Set(
                    s.rows
                      .filter(
                        (w) =>
                          w.data.kind === "Note" &&
                          w.data.folder &&
                          (space === "My Work" || w.personal !== team),
                      )
                      .map((w) => w.data.folder),
                  ),
                ).map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="">{tr("All priorities")}</option>
                {["Low", "Normal", "High", "Urgent"].map((x) => (
                  <option key={x} value={x}>
                    {tr(x)}
                  </option>
                ))}
              </select>
            )}
            <select value={employee} onChange={(e) => assign(e.target.value)}>
              <option value="">{tr("All employees")}</option>
              {s.people.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <select value={cat} onChange={(e) => category(e.target.value)}>
              <option value="">{tr("All categories")}</option>
              {Array.from(
                new Set(
                  s.rows
                    .filter(
                      (x) =>
                        tab !== "Team Analytics" ||
                        (!x.personal && x.data.kind === "Task"),
                    )
                    .map((x) => x.data.category),
                ),
              ).map((x) => (
                <option key={x} value={x}>
                  {tr(x)}
                </option>
              ))}
            </select>
            {tab === "Team Analytics" && (
              <>
                <label>
                  {tr("Created from")}
                  <input
                    type="date"
                    value={from}
                    onChange={(e) => since(e.target.value)}
                  />
                </label>
                <label>
                  {tr("To")}
                  <input
                    type="date"
                    value={to}
                    onChange={(e) => until(e.target.value)}
                  />
                </label>
              </>
            )}
          </div>
        )}
        {tab === "Overview" ? (
          <>
            <div className="tiles metrics">
              {Object.entries(cards).map(([x, a]) => (
                <button
                  className={x === "Overdue" && a.length ? "danger" : ""}
                  key={x}
                  onClick={() => {
                    go(team ? "Team Tasks" : "My Tasks");
                    filter(x);
                  }}
                >
                  {tr(x)}
                  <h2>{a.length}</h2>
                </button>
              ))}
            </div>
            <div className="tiles">
              {block("Today’s Tasks", cards["Due Today"])}
              {block("Overdue Tasks", cards.Overdue)}
              {block(
                "Upcoming Deadlines",
                cards.Upcoming.sort((a, b) =>
                  deadline(a.data).localeCompare(deadline(b.data)),
                ),
              )}
              {block(
                "Pinned Notes",
                live.filter((x) => x.data.kind === "Note" && x.data.pinned),
              )}
              {block(
                "Recently Updated",
                [...live].sort((a, b) =>
                  b.data.updated.localeCompare(a.data.updated),
                ),
              )}
              {block("Tasks Awaiting Approval", cards["Pending Review"])}
            </div>
            {analytics && space !== "Personal" && stats()}
          </>
        ) : tab === "Team Analytics" ? (
          analytics && stats()
        ) : tab === "Notifications" ? (
          <>
            {!alerts.length && tr("All caught up")}
            {alerts.map(({ w, label, key }) => (
              <div className="panel line" key={key}>
                <button onClick={() => open(w)}>
                  {tr(label)} · {w.data.title}
                </button>
                <button
                  onClick={() => pref({ [key]: String(Date.now() + 900000) })}
                >
                  {tr("Snooze 15m")}
                </button>
                <button
                  onClick={() =>
                    pref({
                      [key]: String(
                        label === "Reminder" && w.data.interval
                          ? Date.now() + w.data.interval * 60000
                          : Number.MAX_SAFE_INTEGER,
                      ),
                    })
                  }
                >
                  {tr("Dismiss")}
                </button>
              </div>
            ))}
          </>
        ) : tab === "Settings" ? (
          <>
            <button onClick={() => fresh("Category")}>
              + {tr(team ? "Team category" : "Personal category")}
            </button>
            {live
              .filter((x) => x.data.kind === "Category")
              .map((w) => (
                <button
                  style={{ background: w.data.color }}
                  key={w.id}
                  onClick={() => open(w)}
                >
                  {w.data.icon} {w.data.title}
                </button>
              ))}
            {!s.admin ? (
              tr("Permissions") + " · " + s.rights.map(tr).join(", ")
            ) : (
              <div className="panel stack">
                <b>{tr("Corporate permissions")}</b>
                <select value={role} onChange={(e) => user(e.target.value)}>
                  {s.people.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <form
                  key={role}
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void run({
                      op: "roles",
                      target: role,
                      department: f.get("department"),
                      rights: f.getAll("rights"),
                    });
                  }}
                >
                  <input
                    placeholder={tr("Department")}
                    name="department"
                    defaultValue={selected?.department}
                  />
                  {grants.map((x) => (
                    <label key={x} className="line">
                      <input
                        name="rights"
                        type="checkbox"
                        value={x}
                        defaultChecked={(
                          selected?.rights ??
                          (role === s.me
                            ? s.rights
                            : [
                                "Create",
                                "Deadline",
                                "Archive",
                                "Restore",
                                "Export",
                              ])
                        ).includes(x)}
                      />
                      {tr(x)}
                    </label>
                  ))}
                  <button>{tr("Save permissions")}</button>
                </form>
              </div>
            )}
          </>
        ) : (
          <>
            {rec && (
              <details>
                <summary>{tr("Inactive templates")}</summary>
                {templates.map((x) => (
                  <button key={x} onClick={() => fresh("Task", !team, x)}>
                    {tr(x)}
                  </button>
                ))}
              </details>
            )}
            <div className="line">
              {!archive &&
                (isNote
                  ? ["Grid", "List"]
                  : ["Table", "List", "Board", "Calendar"]
                ).map((x) => (
                  <button
                    key={x}
                    className={mode === x ? "primary" : ""}
                    onClick={() => pref({ [isNote ? "notes" : "view"]: x })}
                  >
                    {tr(x)}
                  </button>
                ))}
              {isNote ? (
                <select
                  value={noteType}
                  onChange={(e) => notes(e.target.value)}
                >
                  {["All", "Personal", "Shared", "Company"].map((x) => (
                    <option key={x} value={x}>
                      {tr(x)}
                    </option>
                  ))}
                </select>
              ) : (
                !isIdea &&
                !archive &&
                !rec &&
                tab !== "Completed" && (
                  <select
                    value={metric}
                    onChange={(e) => filter(e.target.value)}
                  >
                    <option value="">{tr("All statuses")}</option>
                    {Array.from(
                      new Set([...Object.keys(cards), ...statuses]),
                    ).map((x) => (
                      <option key={x} value={x}>
                        {tr(x)}
                      </option>
                    ))}
                  </select>
                )
              )}
              {itemCount(rows.length, p.language)}
            </div>
            <Views t={t} rows={rows} mode={mode} open={open} />
          </>
        )}
      </main>
      {draft && (
        <Editor
          key={draft.row?.id || "new"}
          draft={draft}
          tools={t}
          close={() => {
            show(undefined);
            const current = new URL(window.location.href);
            if (
              current.searchParams.has("id") ||
              current.searchParams.has("new")
            ) {
              current.searchParams.delete("id");
              current.searchParams.delete("new");
              window.history.replaceState(
                null,
                "",
                current.pathname + current.search + current.hash,
              );
            }
          }}
          open={open}
        />
      )}
    </div>
  );
}
