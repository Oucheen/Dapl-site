import { translator } from "./i18n";
import { Archive, Copy, Trash2, Star } from "lucide-react";
import { useState, useId, useRef } from "react";
import {
  allowed,
  editable,
  late,
  ny,
  statuses,
  ideas,
  categories,
  themes,
  type Row,
  type Form,
} from "@/lib/work";
import { action, download, type Tools } from "./client";
import { Rich } from "./editor";
const main = [
  "Done",
  "Task Name",
  "Category",
  "Assigned To",
  "Priority",
  "Status",
  "Due Date",
  "Progress",
  "Comments",
  "Actions",
];
const all = [
  ...main,
  "Task ID",
  "Created By",
  "Created Date",
  "Completed Date",
  "Workspace",
  "Tags",
  "Attachments",
  "Last Updated",
];
const widths: Record<string, number> = {
  Done: 74,
  "Task Name": 206,
  Category: 124,
  "Assigned To": 114,
  Priority: 106,
  Status: 142,
  "Due Date": 134,
  Progress: 90,
  Comments: 96,
  Actions: 126,
  "Created Date": 160,
  "Completed Date": 160,
  "Last Updated": 160,
};
const priority = ["Low", "Normal", "High", "Urgent"];
export function Views({
  t,
  rows,
  open,
  mode,
}: {
  t: Tools;
  rows: Row[];
  open: (w: Row) => void;
  mode: string;
}) {
  const tr = translator(t.s.prefs.language);
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null);
  const [renaming, rename] = useState("");
  const { s, run, pref, name } = t,
    p = s.prefs;
  const [selected, pick] = useState<string[]>([]),
    [undo, remember] = useState<Row[]>([]),
    [month, when] = useState(ny().slice(0, 7));
  const cols = (p.columns || main.join("|"))
    .split("|")
    .filter((k) => all.includes(k));
  const [drag, setDrag] = useState<{
    key: string;
    start: number;
    width: number;
    current: number;
  }>();
  const clamp = (k: string, v: number) =>
    Math.min(
      780,
      Math.max(
        k === "Task Name"
          ? 135
          : k === "Done"
            ? 60
            : k === "Actions"
              ? 120
              : k === "Due Date"
                ? 130
                : 80,
        v,
      ),
    );
  function width(k: string) {
    if (drag?.key === k) return drag.current;
    return clamp(
      k,
      Number(p["width" + k]) ||
        (widths[k] || 136) +
          (p.language && p.language !== "en"
            ? {
                Done: 16,
                Category: 12,
                Priority: 18,
                Status: 14,
                Comments: 24,
                "Assigned To": 22,
              }[k] || 0
            : 0),
    );
  }
  function resize(k: string, v: number) {
    pref({ ["width" + k]: String(clamp(k, v)) });
  }
  const sort = p.sort || "Due Date",
    group = p.group || "None";
  const val = (w: Row, k: string) => {
    const d = w.data;
    const map: Record<string, string> = {
      "Task Name": d.title,
      Category: d.category,
      "Assigned To": name(d.assignee),
      Priority: String(priority.indexOf(d.priority)),
      Status: d.status,
      "Due Date": d.due || "—",
      Comments: String(d.comments.length),
      "Task ID": w.id,
      "Created By": name(w.owner_id),
      "Created Date": d.created,
      "Completed Date": d.completed,
      Workspace: w.personal ? "Personal" : "Team",
      Tags: d.tags,
      Attachments: String(d.files.length),
      "Last Updated": d.updated,
      Progress: String(
        d.checks.filter((x) => x.done).length / (d.checks.length || 1),
      ),
    };
    return map[k] || "";
  };
  const list = [...rows].sort(
    (a, b) =>
      Number(b.data.pinned) - Number(a.data.pinned) ||
      (p.desc === "yes" ? -1 : 1) *
        val(a, sort).localeCompare(val(b, sort), "en", { numeric: true }),
  );
  async function update(items: Row[], v: Partial<Form>, op = "save") {
    const changed: Row[] = [];
    for (const w of items) {
      const x = await run(action(w, op, v));
      if (x?.id && op === "save") changed.push({ ...w, revision: x.revision });
    }
    remember(changed);
  }
  function done(w: Row) {
    const d = w.data;
    return (
      d.kind === "Task" &&
      d.repeat.mode === "Off" && (
        <input
          aria-label={tr("Complete")}
          type="checkbox"
          checked={d.status === "Completed"}
          disabled={d.state !== "Live" || d.status === "Pending Review"}
          onChange={() =>
            update([w], {
              status: d.status === "Completed" ? "To Do" : "Completed",
            })
          }
        />
      )
    );
  }
  function title(w: Row) {
    const d = w.data;
    return (
      <button
        className={
          "title " +
          (d.status === "Completed" ? "strike " : "") +
          (late(d) ? "danger" : "")
        }
        onClick={() => open(w)}
      >
        <small>
          {tr(w.personal ? "Personal" : "Team")} {d.pinned ? "★" : ""}{" "}
          {late(d) ? "· " + tr("Overdue") : ""}
        </small>
        {d.title}
      </button>
    );
  }
  function controls(w: Row) {
    const d = w.data;
    if (mode === "Table" && d.state === "Live")
      return (
        <div className="row-tools">
          {[
            { label: "Pin", Icon: Star, op: "save" },
            { label: "Copy", Icon: Copy, op: "copy" },
            { label: "Archive", Icon: Archive, op: "archive" },
            { label: "Trash", Icon: Trash2, op: "trash" },
          ].map(({ label, Icon, op }) => (
            <button
              key={op}
              title={tr(label)}
              aria-label={tr(label)}
              onClick={() =>
                op === "save"
                  ? update([w], { pinned: !d.pinned })
                  : run(action(w, op))
              }
            >
              <Icon
                size={15}
                fill={op === "save" && d.pinned ? "#f5b72a" : "none"}
              />
            </button>
          ))}
        </div>
      );
    return (
      <div className="line">
        {d.state === "Live" ? (
          <>
            <button onClick={() => update([w], { pinned: !d.pinned })}>
              {d.pinned ? "★" : "☆"}
            </button>
            <button onClick={() => run(action(w, "copy"))}>{tr("Copy")}</button>
            <button onClick={() => run(action(w, "archive"))}>
              {tr("Archive")}
            </button>
          </>
        ) : (
          <button onClick={() => run(action(w, "restore"))}>
            {tr("Restore")}
          </button>
        )}
        {d.state === "Trash" ? (
          <button
            className="danger"
            onClick={() => {
              if (
                confirm(
                  tr("Permanently delete") +
                    " " +
                    d.title +
                    " " +
                    tr("and all attachments?"),
                )
              )
                void run({ ...action(w, "purge"), confirmed: true });
            }}
          >
            {tr("Delete forever")}
          </button>
        ) : (
          <button onClick={() => run(action(w, "trash"))}>{tr("Trash")}</button>
        )}
      </div>
    );
  }
  function select(
    w: Row,
    k: "category" | "assignee" | "status" | "priority",
    opts: readonly string[],
  ) {
    const d = w.data;
    return (
      <select
        data-tone={d[k]}
        disabled={d.state !== "Live" || (k !== "status" && !editable(s, w))}
        value={d[k]}
        onChange={(e) => update([w], { [k]: e.target.value })}
      >
        {Array.from(new Set([d[k], ...opts])).map((x) => (
          <option key={x} value={x}>
            {k === "assignee" ? name(x) : tr(x)}
          </option>
        ))}
      </select>
    );
  }
  function cell(w: Row, k: string) {
    const d = w.data;
    switch (k) {
      case "Done":
        return done(w);
      case "Task Name":
        return renaming === w.id ? (
          <input
            autoFocus
            key={w.revision}
            defaultValue={d.title}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                e.currentTarget.value = d.title;
                e.currentTarget.blur();
              }
            }}
            onBlur={(e) => {
              rename("");
              const title = e.target.value.trim();
              if (title && title !== d.title) void update([w], { title });
              else e.target.value = d.title;
            }}
          />
        ) : (
          <div className="work-name">
            {title(w)}
            {editable(s, w) && d.state === "Live" && (
              <button title={tr("Rename")} onClick={() => rename(w.id)}>
                &#9998;
              </button>
            )}
          </div>
        );
      case "Category":
        return select(w, "category", [
          ...(d.kind === "Idea" ? themes : categories),
          ...s.rows
            .filter(
              (x) =>
                x.personal === w.personal &&
                x.data.kind === "Category" &&
                x.data.state === "Live",
            )
            .map((x) => x.data.title),
        ]);
      case "Priority":
        return select(w, "priority", priority);
      case "Status":
        return d.repeat.mode !== "Off"
          ? tr(d.repeat.mode) + (d.repeat.paused ? " · " + tr("Paused") : "")
          : select(w, "status", d.kind === "Idea" ? ideas : statuses);
      case "Assigned To":
        return w.personal
          ? name(d.assignee)
          : select(
              w,
              "assignee",
              s.people.map((x) => x.id),
            );
      case "Due Date":
        return (
          <input
            disabled={
              d.state !== "Live" ||
              !allowed(s, w, "Deadline") ||
              !editable(s, w)
            }
            type="date"
            value={d.due}
            onChange={(e) => update([w], { due: e.target.value })}
          />
        );
      case "Progress": {
        const n = d.checks.length,
          m = d.checks.filter((x) => x.done).length;
        return n ? (
          <>
            {m}/{n} · {Math.round((100 * m) / n)}%<progress max={n} value={m} />
          </>
        ) : (
          "—"
        );
      }
      case "Actions":
        return controls(w);
      default:
        return k === "Workspace" ? tr(val(w, k)) : val(w, k);
    }
  }
  const card = (w: Row) => (
    <article
      key={w.id}
      className={"panel stack " + (late(w.data) ? "over" : "")}
      style={{ background: w.data.kind === "Note" ? w.data.color : undefined }}
      draggable={mode === "Board"}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", w.id)}
    >
      <div className="line">
        {done(w)}
        {title(w)}
        <span data-tone={w.data.priority}>{tr(w.data.priority)}</span>
        {w.data.due} · {name(w.data.assignee)}
      </div>
      {w.data.kind === "Note" ? (
        <Rich text={w.data.body.slice(0, 400)} />
      ) : (
        cell(w, "Status")
      )}
      {mode !== "Calendar" && mode !== "Board" && controls(w)}
    </article>
  );
  const groups =
    group === "None"
      ? [""]
      : Array.from(new Set(list.map((w) => val(w, group))));
  const targets = rows.filter((w) => selected.includes(w.id));
  const start = new Date(month + "-01T12:00:00Z");
  const shift = (n: number) =>
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + n, 1))
      .toISOString()
      .slice(0, 7);
  return (
    <div className="stack">
      <div className="line view-tools">
        <button
          onClick={() =>
            download({ op: "export", ids: list.map((w) => w.id) }, "tasks.csv")
          }
        >
          {tr("Export CSV")}
        </button>
        {undo.length > 0 && (
          <button
            onClick={async () => {
              for (const x of undo) await run(action(x));
              remember([]);
            }}
          >
            {tr("Undo")}
          </button>
        )}
        {mode === "Table" && (
          <>
            <label>
              {tr("Group")}
              <select
                value={group}
                onChange={(e) => pref({ group: e.target.value })}
              >
                {[
                  "None",
                  "Status",
                  "Assigned To",
                  "Category",
                  "Priority",
                  "Due Date",
                ].map((x) => (
                  <option key={x} value={x}>
                    {tr(x)}
                  </option>
                ))}
              </select>
            </label>
            <button
              popoverTarget={menuId}
              onClick={(e) => {
                const el = menu.current;
                if (!el) return;
                const box = e.currentTarget.getBoundingClientRect();
                const below = window.innerHeight - box.bottom;
                const top = below < 310 && box.top > below;
                Object.assign(el.style, {
                  left:
                    Math.max(10, Math.min(box.left, window.innerWidth - 454)) +
                    "px",
                  top: top ? "auto" : box.bottom + 6 + "px",
                  bottom: top
                    ? window.innerHeight - box.top + 6 + "px"
                    : "auto",
                  maxHeight: Math.max(100, (top ? box.top : below) - 18) + "px",
                });
              }}
            >
              {tr("Columns")} ▾
            </button>
            <div ref={menu} id={menuId} className="column-menu" popover="auto">
              <div className="line">
                <b>{tr("Columns")}</b>
                <button
                  onClick={() =>
                    pref({
                      columns: main.join("|"),
                      ...Object.fromEntries(all.map((k) => ["width" + k, ""])),
                    })
                  }
                >
                  {tr("Reset columns")}
                </button>
                <button
                  popoverTarget={menuId}
                  popoverTargetAction="hide"
                  aria-label={tr("Close")}
                >
                  ×
                </button>
              </div>
              <div className="column-picks">
                {all.map((k, i) => (
                  <label key={k} className="line">
                    <input
                      type="checkbox"
                      disabled={i === 1}
                      checked={cols.includes(k)}
                      onChange={() =>
                        pref({
                          columns: (cols.includes(k)
                            ? cols.filter((x) => x !== k)
                            : [...cols, k]
                          ).join("|"),
                        })
                      }
                    />
                    {tr(k)}
                  </label>
                ))}
              </div>
            </div>
            {targets.length > 0 && (
              <>
                {targets.length} {tr("selected")}
                <select
                  value=""
                  onChange={(e) =>
                    update(targets, {
                      status: e.target.value as Form["status"],
                    })
                  }
                >
                  <option disabled value="">
                    {tr("Status")}
                  </option>
                  {statuses.map((x) => (
                    <option key={x} value={x}>
                      {tr(x)}
                    </option>
                  ))}
                </select>
                <select
                  value=""
                  onChange={(e) =>
                    update(targets, { assignee: e.target.value })
                  }
                >
                  <option disabled value="">
                    {tr("Assign")}
                  </option>
                  {s.people.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  onChange={(e) => update(targets, { due: e.target.value })}
                />
                <button onClick={() => update(targets, {}, "archive")}>
                  {tr("Archive")}
                </button>
              </>
            )}
          </>
        )}
      </div>
      {!rows.length ? (
        <div className="panel">{tr("No items match this view.")}</div>
      ) : mode === "Board" ? (
        <div className="board">
          {(rows[0].data.kind === "Idea" ? ideas : statuses).map((x) => (
            <div
              key={x}
              className="stack"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const w = list.find(
                  (y) => y.id === e.dataTransfer.getData("text/plain"),
                );
                if (w) void update([w], { status: x });
              }}
            >
              <b data-tone={x}>{tr(x)}</b>
              {list.filter((w) => w.data.status === x).map(card)}
            </div>
          ))}
        </div>
      ) : mode === "Calendar" ? (
        <>
          <div className="line">
            <button onClick={() => when(shift(-1))}>‹</button>
            {month}
            <button onClick={() => when(shift(1))}>›</button>
          </div>
          <div className="scroll">
            <div className="calendar">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((x) => (
                <b key={x}>{tr(x)}</b>
              ))}
              {Array.from({ length: 42 }, (_, i) => {
                const date = new Date(
                  +start + (i - start.getUTCDay()) * 86400000,
                )
                  .toISOString()
                  .slice(0, 10);
                return (
                  <div key={date} className="panel">
                    <b className={date === ny().slice(0, 10) ? "danger" : ""}>
                      {date.slice(5)}
                    </b>
                    {list
                      .filter((w) => w.data.due === date)
                      .map((w) => (
                        <div key={w.id}>{title(w)}</div>
                      ))}
                  </div>
                );
              })}
            </div>
          </div>
          {tr("No deadline")}
          {list.filter((w) => !w.data.due).map(card)}
        </>
      ) : mode !== "Table" ? (
        <div className={mode === "Grid" ? "tiles" : "stack"}>
          {list.map(card)}
        </div>
      ) : (
        groups.map((g) => (
          <div className="scroll panel" key={g}>
            {g && (
              <h3>
                {group === "Assigned To"
                  ? g
                  : group === "Priority"
                    ? tr(priority[Number(g)])
                    : tr(g)}
              </h3>
            )}
            <table
              className="work-table"
              style={{
                minWidth: 34 + cols.reduce((total, k) => total + width(k), 0),
              }}
            >
              <colgroup>
                <col style={{ width: 34 }} />
                {cols.map((k) => (
                  <col
                    key={k}
                    style={{
                      width:
                        k === "Task Name" &&
                        !p["widthTask Name"] &&
                        drag?.key !== k
                          ? undefined
                          : width(k),
                    }}
                  />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th>
                    <input
                      aria-label={tr("Select all")}
                      checked={
                        list.length > 0 &&
                        list.every((w) => selected.includes(w.id))
                      }
                      type="checkbox"
                      onChange={(e) =>
                        pick(e.target.checked ? list.map((w) => w.id) : [])
                      }
                    />
                  </th>
                  {cols.map((k, i) => (
                    <th
                      key={k}
                      aria-sort={
                        sort === k
                          ? p.desc === "yes"
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                      draggable={!drag}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", k)
                      }
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        const x = e.dataTransfer.getData("text/plain");
                        if (cols.includes(x)) {
                          const a = cols.filter((y) => y !== x);
                          a.splice(i, 0, x);
                          pref({ columns: a.join("|") });
                        }
                      }}
                    >
                      <div className="work-heading">
                        <button
                          onClick={() =>
                            pref({
                              sort: k,
                              desc:
                                sort === k && p.desc !== "yes" ? "yes" : "no",
                            })
                          }
                        >
                          <span>{tr(k)}</span>{" "}
                          {sort === k ? (p.desc === "yes" ? "↓" : "↑") : ""}
                        </button>
                        <span
                          className="grip"
                          role="separator"
                          aria-label={tr("Resize") + " · " + tr(k)}
                          aria-orientation="vertical"
                          aria-valuenow={width(k)}
                          aria-valuemin={clamp(k, 0)}
                          aria-valuemax={780}
                          tabIndex={0}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            setDrag({
                              key: k,
                              start: e.clientX,
                              width:
                                e.currentTarget.parentElement?.offsetWidth ||
                                width(k),
                              current:
                                e.currentTarget.parentElement?.offsetWidth ||
                                width(k),
                            });
                          }}
                          onPointerMove={(e) => {
                            if (drag?.key === k)
                              setDrag({
                                ...drag,
                                current: clamp(
                                  k,
                                  drag.width + e.clientX - drag.start,
                                ),
                              });
                          }}
                          onPointerUp={(e) => {
                            if (drag?.key === k) {
                              resize(k, drag.width + e.clientX - drag.start);
                              setDrag(undefined);
                            }
                          }}
                          onLostPointerCapture={() => setDrag(undefined)}
                          onKeyDown={(e) => {
                            if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                              e.preventDefault();
                              resize(
                                k,
                                width(k) + (e.key === "ArrowLeft" ? -8 : 8),
                              );
                            }
                          }}
                          onDoubleClick={() => pref({ ["width" + k]: "" })}
                        />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list
                  .filter((w) => !g || val(w, group) === g)
                  .map((w) => (
                    <tr key={w.id} className={late(w.data) ? "over" : ""}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={tr("Select") + " · " + w.data.title}
                          checked={selected.includes(w.id)}
                          onChange={(e) =>
                            pick(
                              e.target.checked
                                ? [...selected, w.id]
                                : selected.filter((x) => x !== w.id),
                            )
                          }
                        />
                      </td>
                      {cols.map((k) => (
                        <td key={k} data-column={k}>
                          {cell(w, k)}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))
      )}
    </div>
  );
}
