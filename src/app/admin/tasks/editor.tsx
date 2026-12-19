"use client";
import { translator } from "./i18n";
import { useEffect, useState, useRef } from "react";
import {
  editable,
  allowed,
  form,
  ideas,
  statuses,
  categories,
  themes,
  ny,
  type Form,
  type Row,
} from "@/lib/work";
import { action, download, type Tools } from "./client";

export function Rich({ text }: { text: string }) {
  return (
    <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
      {text.split(/(\*\*[^*]+\*\*|_[^_]+_|https?:\/\/[^\s]+)/g).map((x, i) =>
        i % 2 === 0 ? (
          x
        ) : x.startsWith("**") ? (
          <b key={i}>{x.slice(2, -2)}</b>
        ) : x.startsWith("_") ? (
          <i key={i}>{x.slice(1, -1)}</i>
        ) : (
          <a key={i} href={x} target="_blank" rel="noreferrer">
            {x}
          </a>
        ),
      )}
    </div>
  );
}
export type Draft = { row?: Row; personal: boolean; initial: Form };
export function Editor({
  tools: t,
  draft,
  close,
  open,
}: {
  tools: Tools;
  draft: Draft;
  close: () => void;
  open: (w: Row) => void;
}) {
  const { s, run, name } = t;
  const tr = translator(s.prefs.language);
  const [w, row] = useState(draft.row),
    [d, set] = useState(draft.initial),
    [personal, space] = useState(draft.personal),
    [full, expand] = useState(false),
    [dirty, change] = useState(false),
    [discard, askDiscard] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [msg, message] = useState(""),
    [parent, reply] = useState(""),
    [editing, editMsg] = useState(""),
    [attach, attachTo] = useState(""),
    [recipients, share] = useState<string[]>([]),
    [url, link] = useState("");
  const latest = s.rows.find((x) => x.id === w?.id);
  const template = s.rows.find((x) => x.id === w?.series);
  const [scope, target] = useState<"current" | "future" | null>(
    template && template.owner_id === s.me ? null : "current",
  );
  const changes = () => ({
    ...action(w!, "save", d),
    scope,
    templateRevision: template?.revision,
  });
  const ref = useRef<HTMLTextAreaElement>(null);
  const task = d.kind === "Task",
    note = d.kind === "Note",
    category = d.kind === "Category",
    idea = d.kind === "Idea",
    own = !w || w.owner_id === s.me,
    edit = !w || (!!latest && editable(s, latest)),
    can =
      edit ||
      (task &&
        !!latest &&
        (latest.data.assignee === s.me || latest.data.members.includes(s.me)));
  const revoked = !!w && !latest;
  useEffect(() => {
    if (revoked) close();
  }, [revoked, close]);
  function patch(p: Partial<Form>) {
    set((x) => ({ ...x, ...p }));
    change(true);
    fail("");
  }
  function repeat(p: Partial<Form["repeat"]>) {
    patch({ repeat: { ...d.repeat, ...p } });
  }
  function accept(x: Row) {
    row(x);
    set(form.parse(x.data));
    change(false);
    fail("");
  }
  useEffect(() => {
    if (!dirty && !msg && !url) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty, msg, url]);
  useEffect(() => {
    if (revoked || discard || !scope || !dirty || !w || busy || error) return;
    const timer = setTimeout(async () => {
      wait(true);
      const x = await run(changes());
      if (x?.id) accept(x);
      else fail("Draft retained. Check changes or reload.");
      wait(false);
    }, 950);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, w, d, busy, error, run, scope, revoked, discard]);
  if (revoked) return null;
  function requestClose() {
    if (busy) return;
    if (dirty || msg.trim() || url.trim()) askDiscard(true);
    else close();
  }
  async function submit() {
    if (busy || discard) return;
    if (!d.title.trim()) {
      fail("Enter a title");
      return;
    }
    if (!draft.row && (msg.trim() || url.trim())) {
      fail("Post the comment or add the link first");
      return;
    }
    const saved = await save();
    if (!draft.row && saved?.id) close();
  }
  async function save() {
    if (w && !dirty) return w;
    if (!scope) return;
    wait(true);
    if (!w && note && !personal && draft.personal) {
      const audience =
        d.visibility === "Everyone"
          ? tr("everyone")
          : d.visibility === "Department"
            ? tr("Department") + " " + d.department
            : Object.keys(d.access).map(name).join(", ");
      if (
        !confirm(
          tr("Publish this note to") +
            " " +
            (audience || tr("your team workspace")) +
            "?",
        )
      ) {
        wait(false);
        return;
      }
    }
    const x = await run(w ? changes() : { op: "create", personal, form: d });
    if (x?.id) accept(x);
    else fail("Not saved");
    wait(false);
    return x;
  }
  async function act(op: string, extra: Record<string, unknown> = {}) {
    const item = await save();
    if (!item) return;
    wait(true);
    const x = await run({ ...action(item, op), ...extra });
    wait(false);
    if (x?.id) {
      if (item.id !== x.id) open(x);
      else accept(x);
      message("");
      reply("");
      editMsg("");
      attachTo("");
    }
  }
  async function upload(files: FileList) {
    if (!scope || !files.length || busy) return;
    let x = await save();
    if (!x) return;
    wait(true);
    for (const f of Array.from(files)) {
      const next = await run(action(x, "file"), f);
      if (!next) break;
      accept(next);
      x = next;
    }
    wait(false);
  }
  const persons = s.people.filter((p) => !personal || p.id === s.me);
  function person(id: string, select: (v: string) => void, disable = false) {
    return (
      <select
        disabled={disable}
        value={id}
        onChange={(e) => select(e.target.value)}
      >
        {persons.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    );
  }
  function field(
    k: keyof Form,
    label: string,
    type = "text",
    disabled = false,
  ) {
    return (
      <label>
        {tr(label)}
        <input
          disabled={disabled}
          type={type}
          value={String(d[k])}
          onChange={(e) => patch({ [k]: e.target.value })}
        />
      </label>
    );
  }
  function choice(
    k: keyof Form,
    label: string,
    list: readonly string[],
    disabled = false,
  ) {
    return (
      <label>
        {tr(label)}
        <select
          disabled={disabled}
          value={String(d[k])}
          onChange={(e) => patch({ [k]: e.target.value })}
        >
          {list.map((x) => (
            <option key={x} value={x}>
              {tr(x)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function flag(k: keyof Form, label: string) {
    return (
      <label className="line">
        <input
          type="checkbox"
          checked={!!d[k]}
          onChange={() => patch({ [k]: !d[k] })}
        />
        {tr(label)}
      </label>
    );
  }
  const r = d.repeat;
  const options = [
    ...new Set([
      ...(idea ? themes : categories),
      ...s.rows
        .filter(
          (x) =>
            x.personal === personal &&
            x.data.kind === "Category" &&
            x.data.state === "Live",
        )
        .map((x) => x.data.title),
      d.category,
    ]),
  ];
  return (
    <div
      className="shade"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) {
          e.stopPropagation();
          if (discard) askDiscard(false);
          else requestClose();
        }
      }}
    >
      <section
        className={"draw stack " + (full ? "full" : "")}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void upload(e.dataTransfer.files);
        }}
        onPaste={(e) => {
          if (e.clipboardData.files.length) {
            e.preventDefault();
            void upload(e.clipboardData.files);
          }
        }}
      >
        <header className="line">
          <b>
            {tr(personal ? "Personal" : "Team")} · {tr(d.kind)}
          </b>
          <small>
            {busy
              ? tr("Saving…")
              : tr(error || (dirty ? "Unsaved" : w ? "Saved" : "New"))}
          </small>
          <button
            disabled={busy || discard}
            className="primary"
            onClick={submit}
          >
            {tr(w ? "Save" : "Create")}
          </button>
          <button onClick={() => expand(!full)}>⛶</button>
          <button type="button" disabled={busy} onClick={requestClose}>
            {tr("Close")}
          </button>
          {discard && (
            <div role="alert" className="line discard-bar">
              <strong>{tr("Discard unsaved changes?")}</strong>
              <button type="button" onClick={() => askDiscard(false)}>
                {tr("Keep editing")}
              </button>
              <button type="button" className="danger" onClick={close}>
                {tr("Discard and close")}
              </button>
            </div>
          )}
        </header>
        {w && latest && latest.revision !== w.revision && !busy && (
          <div className="line">
            {tr("A newer version is available.")}
            <button
              onClick={() => {
                if (
                  !dirty ||
                  confirm(
                    tr(
                      "Discard your unsaved fields and load the current version?",
                    ),
                  )
                )
                  accept(latest);
              }}
            >
              {tr("Load current version")}
            </button>
            {dirty && (
              <button
                onClick={() =>
                  navigator.clipboard.writeText(JSON.stringify(d, null, 2))
                }
              >
                {tr("Copy draft")}
              </button>
            )}
          </div>
        )}
        {template && template.owner_id === s.me && (
          <div className="line">
            {tr("Edit scope")}
            <button
              disabled={dirty}
              className={scope === "current" ? "primary" : ""}
              onClick={() => target("current")}
            >
              {tr("This occurrence")}
            </button>
            <button
              disabled={dirty}
              className={scope === "future" ? "primary" : ""}
              onClick={() => target("future")}
            >
              {tr("This and future runs")}
            </button>
            <button disabled={dirty} onClick={() => open(template)}>
              {tr("Template only")}
            </button>
          </div>
        )}
        <fieldset
          disabled={discard || !scope || busy || (w && w.data.state !== "Live")}
          className="stack"
        >
          <fieldset disabled={!edit} className="stack">
            <input
              autoFocus
              placeholder={tr("Title")}
              value={d.title}
              onChange={(e) => patch({ title: e.target.value })}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.repeat &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void submit();
                }
              }}
            />
            <div className={"form-grid meta " + d.kind.toLowerCase()}>
              {!w && (
                <label>
                  {tr("Workspace")}
                  <select
                    value={personal ? "Personal" : "Team"}
                    onChange={(e) => {
                      const p = e.target.value === "Personal";
                      space(p);
                      set((current) => ({
                        ...current,
                        visibility: p
                          ? "Private"
                          : category
                            ? "Everyone"
                            : "Selected Users",
                        assignee: s.me,
                        members: [],
                        access: {},
                      }));
                    }}
                  >
                    <option value="Personal">{tr("Personal")}</option>
                    <option value="Team">{tr("Team")}</option>
                  </select>
                </label>
              )}
              {!category && choice("category", "Category", options)}
              {!task && field("color", "Color", "color")}
              {category && field("icon", "Icon")}
              {note && field("folder", "Folder")}
              {field("tags", "Tags")}
              {flag("pinned", "Pin")}
            </div>
            <div className="line">
              {tr("Description")}{" "}
              {["**", "_"].map((mark) => (
                <button
                  key={mark}
                  onClick={() => {
                    const el = ref.current!;
                    patch({
                      body:
                        d.body.slice(0, el.selectionStart) +
                        mark +
                        d.body.slice(el.selectionStart, el.selectionEnd) +
                        mark +
                        d.body.slice(el.selectionEnd),
                    });
                  }}
                >
                  {tr(mark === "**" ? "Bold" : "Italic")}
                </button>
              ))}
            </div>
            <textarea
              ref={ref}
              rows={5}
              value={d.body}
              onChange={(e) => patch({ body: e.target.value })}
            />
            <Rich text={d.body} />
            {idea && (
              <div className="form-grid finances">
                {field("result", "Expected result")}
                {field("budget", "Budget")}
                {field("savings", "Potential savings")}
              </div>
            )}
            {!personal && (
              <fieldset disabled={!own} className="stack">
                {choice("visibility", "Visibility", [
                  "Private",
                  "Selected Users",
                  "Department",
                  "Everyone",
                ])}
                {d.visibility === "Department" &&
                  field("department", "Department")}
                {d.visibility !== "Private" && (
                  <details>
                    <summary>
                      {tr(note ? "Sharing permissions" : "Collaborators")}
                    </summary>
                    {persons
                      .filter((p) => p.id !== (w?.owner_id || s.me))
                      .map((p) => (
                        <label key={p.id} className="participant">
                          {p.name}
                          {note ? (
                            <select
                              value={d.access[p.id] || "None"}
                              onChange={(e) => {
                                const access = { ...d.access };
                                if (e.target.value === "None")
                                  delete access[p.id];
                                else
                                  access[p.id] = e.target.value as "Can Edit";
                                patch({ access });
                              }}
                            >
                              {[
                                "None",
                                "View Only",
                                "Can Comment",
                                "Can Edit",
                              ].map((x) => (
                                <option key={x} value={x}>
                                  {tr(x)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="checkbox"
                              checked={d.members.includes(p.id)}
                              onChange={(e) =>
                                patch({
                                  members: e.target.checked
                                    ? [...d.members, p.id]
                                    : d.members.filter((x) => x !== p.id),
                                })
                              }
                            />
                          )}
                        </label>
                      ))}
                  </details>
                )}
              </fieldset>
            )}
            {(idea || task) && (
              <div className="form-grid pair">
                {choice("priority", "Priority", [
                  "Low",
                  "Normal",
                  "High",
                  "Urgent",
                ])}
                <label>
                  {tr("Assigned to")}
                  {person(
                    d.assignee,
                    (id) => patch({ assignee: id }),
                    personal,
                  )}
                </label>
              </div>
            )}
            {task && (
              <>
                <div className="form-grid dates">
                  {field("start", "Start", "date")}
                  {field("due", "Due", "date")}
                  {field("time", "Time · New York", "time")}
                </div>
                <details>
                  <summary>
                    {tr("Reminders & recurrence")} · {tr(r.mode)}
                  </summary>
                  <div className="form-grid">
                    <label>
                      {tr("Minutes before")}
                      <select
                        value={d.reminder}
                        onChange={(e) => patch({ reminder: +e.target.value })}
                      >
                        {[-1, 0, 15, 30, 60, 180, 1440].map((n) => (
                          <option key={n} value={n}>
                            {n < 0 ? tr("Off") : n}
                          </option>
                        ))}
                      </select>
                    </label>
                    {field("remindAt", "Custom", "datetime-local")}
                    <label>
                      {tr("Repeat alert (min)")}
                      <input
                        type="number"
                        min="0"
                        value={d.interval}
                        onChange={(e) => patch({ interval: +e.target.value })}
                      />
                    </label>
                  </div>
                  {!w?.series && own && (
                    <div className="form-grid">
                      <label>
                        {tr("Reminders & recurrence")}
                        <select
                          value={r.mode}
                          onChange={(e) =>
                            repeat({ mode: e.target.value as typeof r.mode })
                          }
                        >
                          {form.shape.repeat.shape.mode.options.map((x) => (
                            <option key={x} value={x}>
                              {tr(x)}
                            </option>
                          ))}
                        </select>
                      </label>
                      {r.mode !== "Off" && (
                        <>
                          <label>
                            {tr("First run")}
                            <input
                              type="datetime-local"
                              value={r.start}
                              onChange={(e) =>
                                repeat({ start: e.target.value })
                              }
                            />
                          </label>
                          <label>
                            {tr("Until")}
                            <input
                              type="date"
                              value={r.end}
                              onChange={(e) => repeat({ end: e.target.value })}
                            />
                          </label>
                          <label>
                            {tr("Interval")}
                            <input
                              type="number"
                              min="1"
                              value={r.interval}
                              onChange={(e) =>
                                repeat({ interval: +e.target.value })
                              }
                            />
                          </label>
                          <label>
                            {tr("Paused")}{" "}
                            <input
                              type="checkbox"
                              checked={r.paused}
                              onChange={() => repeat({ paused: !r.paused })}
                            />
                          </label>
                          {r.mode === "Selected days" &&
                            ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(
                              (day, i) => (
                                <button
                                  key={tr(day)}
                                  className={
                                    r.days.includes(String(i)) ? "primary" : ""
                                  }
                                  onClick={() =>
                                    repeat({
                                      days: r.days.includes(String(i))
                                        ? r.days.filter((x) => x !== String(i))
                                        : [...r.days, String(i)],
                                    })
                                  }
                                >
                                  {tr(day)}
                                </button>
                              ),
                            )}
                          {r.mode === "Custom" && (
                            <>
                              <input
                                type="date"
                                onChange={(e) =>
                                  repeat({
                                    dates: [...r.dates, e.target.value],
                                  })
                                }
                              />
                              <button onClick={() => repeat({ dates: [] })}>
                                {tr("Clear dates")}
                              </button>
                              {r.dates.join(", ")}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </details>
                {own && (
                  <div className="requirements">
                    {!personal && flag("approval", "Require approval")}
                    {flag("needComment", "Require completion comment")}
                    {flag("needChecks", "Require checklist")}
                    {flag("needFile", "Require attachment")}
                  </div>
                )}
              </>
            )}
            <div className="line link-entry">
              <input
                type="url"
                placeholder={tr("https://… · HCP or other link")}
                value={url}
                onChange={(e) => link(e.target.value)}
              />
              <button
                onClick={() => {
                  if (/^https?:\/\//i.test(url)) {
                    patch({ links: [...d.links, url] });
                    link("");
                  }
                }}
              >
                {tr("Add link")}
              </button>
            </div>
            {d.links.map((x, i) => (
              <div className="line" key={i}>
                <Rich text={x} />
                <button
                  onClick={() =>
                    patch({ links: d.links.filter((_, j) => i !== j) })
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </fieldset>
          {(idea || task) && r.mode === "Off" && (
            <div className={task ? "form-grid result" : "form-grid"}>
              {choice("status", "Status", idea ? ideas : statuses, !can)}
              {task && field("result", "Completion comment", "text", !can)}
            </div>
          )}
          {w &&
            d.status === "Pending Review" &&
            allowed(s, w, "Approve") &&
            s.me !== d.assignee && (
              <div className="line">
                <button onClick={() => act("approve")}>{tr("Approve")}</button>
                <button
                  onClick={() => {
                    const text = prompt(tr("Revision comment"));
                    if (text) void act("revision", { text });
                  }}
                >
                  {tr("Return for Revision")}
                </button>
              </div>
            )}
          {(task || note) && (
            <fieldset disabled={!can} className="stack">
              <b>{tr("Checklist")}</b>
              {d.checks.map((x, i) => {
                const update = (v: Partial<typeof x>) =>
                  patch({
                    checks: d.checks.map((y) => (x === y ? { ...x, ...v } : y)),
                  });
                return (
                  <div className="line check-row" key={x.id}>
                    <input
                      type="checkbox"
                      checked={!!x.done}
                      onChange={() => update({ done: x.done ? "" : ny() })}
                    />
                    <input
                      disabled={!edit}
                      value={x.title}
                      onChange={(e) => update({ title: e.target.value })}
                    />
                    {person(x.who, (id) => update({ who: id }), !edit)}
                    <input
                      type="date"
                      disabled={!edit}
                      value={x.due}
                      onChange={(e) => update({ due: e.target.value })}
                    />
                    <button
                      disabled={!edit || !i}
                      onClick={() => {
                        const a = [...d.checks];
                        a.splice(i, 1);
                        a.splice(i - 1, 0, x);
                        patch({ checks: a });
                      }}
                    >
                      ↑
                    </button>
                    <button
                      disabled={!edit}
                      onClick={() =>
                        patch({ checks: d.checks.filter((y) => y !== x) })
                      }
                    >
                      ×
                    </button>
                    <small>{x.done}</small>
                  </div>
                );
              })}
              {edit && (
                <button
                  onClick={() =>
                    patch({
                      checks: [
                        ...d.checks,
                        {
                          id: crypto.randomUUID(),
                          title: "",
                          who: d.assignee,
                          due: "",
                          done: "",
                        },
                      ],
                    })
                  }
                >
                  {tr("+ Checklist item")}
                </button>
              )}
              {task &&
                d.checks.length > 0 &&
                d.checks.every((x) => x.done) &&
                d.status !== "Completed" && (
                  <button onClick={() => patch({ status: "Completed" })}>
                    {tr("Finish task")}
                  </button>
                )}
            </fieldset>
          )}
          <label className="upload-area">
            {tr("Attachments · paste or drop · 3 MB each")}
            <span>{tr("Choose files")}</span>
            <input
              type="file"
              multiple
              onChange={(e) => {
                if (e.target.files?.length)
                  void upload(e.target.files).finally(() => {
                    e.target.value = "";
                  });
              }}
            />
          </label>
          {w && (
            <>
              <div className="line">
                {w.data.files.map((f) => (
                  <button
                    key={f.id}
                    onClick={() =>
                      download({ ...action(w, "download"), file: f.id }, f.name)
                    }
                  >
                    {f.name}
                  </button>
                ))}
              </div>
              <b>{tr("Discussion")}</b>
              {w.data.comments.map((m) => (
                <div key={m.id} className="panel">
                  <small>
                    {name(m.actor)} · {m.at}{" "}
                    {m.parent &&
                      "↳ " +
                        w.data.comments.find((x) => x.id === m.parent)
                          ?.text}{" "}
                    {w.data.files.find((x) => x.id === m.file)?.name}
                  </small>
                  <Rich text={m.text} />
                  <button onClick={() => reply(m.id)}>{tr("Reply")}</button>
                  {m.actor === s.me && (
                    <button
                      onClick={() => {
                        editMsg(m.id);
                        message(m.text);
                      }}
                    >
                      {tr("Edit")}
                    </button>
                  )}
                </div>
              ))}
              <div className="line link-entry">
                <input
                  value={msg}
                  placeholder={tr(parent ? "Reply" : "Comment · @name")}
                  onChange={(e) => message(e.target.value)}
                />
                <select
                  value={attach}
                  onChange={(e) => attachTo(e.target.value)}
                >
                  <option value="">{tr("Attach")}</option>
                  {w.data.files.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() =>
                    act("comment", {
                      text: msg,
                      parent,
                      commentId: editing,
                      file: attach,
                    })
                  }
                >
                  {tr("Post")}
                </button>
              </div>
              {personal && note && (
                <details>
                  <summary>{tr("Publish a team copy")}</summary>
                  {s.people
                    .filter((x) => x.id !== s.me)
                    .map((p) => (
                      <label key={p.id} className="line">
                        <input
                          type="checkbox"
                          onChange={(e) =>
                            share(
                              e.target.checked
                                ? [...recipients, p.id]
                                : recipients.filter((id) => id !== p.id),
                            )
                          }
                        />
                        {p.name}
                      </label>
                    ))}
                  <button
                    disabled={!recipients.length}
                    onClick={() => {
                      if (
                        confirm(
                          tr("Share note text, links and checklist with") +
                            " " +
                            recipients.map(name).join(", ") +
                            "?",
                        )
                      )
                        void act("publish", {
                          ids: recipients,
                          confirmed: true,
                        });
                    }}
                  >
                    {tr("Publish")}
                  </button>
                </details>
              )}
              <div className="line">
                <button
                  onClick={() =>
                    navigator.clipboard.writeText(
                      location.origin + "/admin/tasks?id=" + w.id,
                    )
                  }
                >
                  {tr("Copy link")}
                </button>
                <button onClick={() => act("copy")}>{tr("Duplicate")}</button>
                {(note || idea) && (
                  <button onClick={() => act("convert")}>
                    {tr("Create linked task")}
                  </button>
                )}
                <button onClick={() => act("archive")}>{tr("Archive")}</button>
                <button onClick={() => act("trash")}>{tr("Trash")}</button>
              </div>
            </>
          )}
        </fieldset>
        {w && (
          <>
            <small>
              {w.id} · {tr("Created by")} {name(w.owner_id)} {w.data.created} ·{" "}
              {tr("Updated")} {w.data.updated}{" "}
              {w.data.completed &&
                " · " +
                  tr("Completed by") +
                  " " +
                  name(w.data.by) +
                  " " +
                  w.data.completed}
            </small>
            {[
              w.series,
              w.data.source,
              ...s.rows.filter((y) => y.data.source === w.id).map((y) => y.id),
            ].map((id) => {
              const x = s.rows.find((y) => y.id === id);
              return (
                x && (
                  <button key={id} disabled={dirty} onClick={() => open(x)}>
                    {tr("Linked")} · {x.data.title}
                  </button>
                )
              );
            })}
            <details>
              <summary>{tr("Activity log")}</summary>
              {w.data.history
                .slice()
                .reverse()
                .map((h, i) => (
                  <details key={i}>
                    <summary>
                      {name(h.actor)} · {tr(h.event)} · {h.at}
                    </summary>
                    <pre style={{ whiteSpace: "pre-wrap" }}>
                      {JSON.stringify(h.changes, null, 2)}
                    </pre>
                  </details>
                ))}
            </details>
          </>
        )}
      </section>
    </div>
  );
}
