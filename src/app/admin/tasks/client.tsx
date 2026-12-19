"use client";
import { translator } from "./i18n";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { usePathname } from "next/navigation";
import {
  active,
  form,
  late,
  deadline,
  ny,
  type Snapshot,
  type Row,
  type Form,
} from "@/lib/work";
import "./tasks.css";
export type Action = {
  op: string;
  id?: string;
  revision?: number;
  form?: Form;
  personal?: boolean;
  [key: string]: unknown;
};
export async function request(a: Action, file?: File) {
  const body = new FormData();
  if (file) {
    body.set("cmd", JSON.stringify(a));
    body.set("file", file);
  }
  const r = await fetch("/api/admin/tasks", {
    method: "POST",
    headers: {
      "x-dapl-work": "1",
      ...(file ? {} : { "Content-Type": "application/json" }),
    },
    body: file ? body : JSON.stringify(a),
  });
  if (!r.ok)
    throw Error((await r.json().catch(() => null))?.error || "Session expired");
  return r;
}
export async function download(a: Action, name: string) {
  try {
    const r = await request(a),
      link = document.createElement("a");
    link.href = URL.createObjectURL(await r.blob());
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  } catch (e) {
    alert(String(e));
  }
}
export type Tools = {
  s: Snapshot;
  run: (a: Action, file?: File) => Promise<Row | undefined>;
  pref: (v: Record<string, string>) => void;
  name: (id: string) => string;
};
const Context = createContext<Tools | null>(null);
export function useWork() {
  return useContext(Context);
}
export function action(
  w: Row,
  op: string = "save",
  patch: Partial<Form> = {},
): Action {
  return {
    id: w.id,
    revision: w.revision,
    op,
    ...(op === "save" ? { form: { ...form.parse(w.data), ...patch } } : {}),
  };
}
export function notices(s: Snapshot) {
  const now = Date.now(),
    result: { w: Row; label: string; key: string }[] = [];
  for (const w of s.rows) {
    const d = w.data;
    if (d.state !== "Live" || d.repeat.mode !== "Off") continue;
    const mine = d.assignee === s.me;
    if (
      !mine &&
      w.owner_id !== s.me &&
      !d.members.includes(s.me) &&
      !d.access[s.me] &&
      !d.comments.some((m) =>
        m.text.includes("@" + s.people.find((p) => p.id === s.me)?.name),
      )
    )
      continue;
    const push = (label: string, key: string) => {
      if (now >= Number(s.prefs[key] || 0)) result.push({ w, label, key });
    };
    for (const h of d.history) {
      if (h.actor === s.me && h.event !== "Scheduled") continue;
      const ch = h.changes || {};
      const assigned =
        mine &&
        !w.personal &&
        d.kind === "Task" &&
        (ch.assignee?.[1] === s.me ||
          (["create", "Scheduled", "convert", "copy"].includes(h.event) &&
            !d.history.some((event) => event.changes?.assignee)));
      const label = assigned
        ? "New assignment"
        : h.event === "comment"
          ? d.comments
              .find((x) => x.at === h.at)
              ?.text.includes("@" + s.people.find((p) => p.id === s.me)?.name)
            ? "Mention"
            : "Comment"
          : h.event === "revision"
            ? "Returned for revision"
            : ch.status
              ? String(ch.status[1])
              : ch.due || ch.time
                ? "Deadline changed"
                : ch.priority
                  ? "Priority changed"
                  : ch.assignee ||
                      [
                        "create",
                        "Scheduled",
                        "publish",
                        "convert",
                        "copy",
                      ].includes(h.event)
                    ? "Assigned or shared"
                    : "";
      if (label) push(label, w.id + h.at);
    }
    if (active(d) && mine) {
      const end = deadline(d);
      if (late(d)) push("Overdue", w.id + "late" + end);
      else if (d.due && end <= ny(new Date(now + 86400000)))
        push("Due soon", w.id + "soon" + end);
      if (
        (d.remindAt && d.remindAt <= ny()) ||
        (d.due &&
          d.reminder >= 0 &&
          end <= ny(new Date(now + d.reminder * 60000)))
      )
        push("Reminder", w.id + "alarm" + end + d.remindAt);
    }
  }
  return result.reverse();
}
const base = "/admin/tasks";
export function WorkProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    [s, set] = useState<Snapshot>(),
    [error, fail] = useState(""),
    [menu, toggle] = useState(false);
  const tr = translator(s?.prefs.language);
  const [inbox, queue] = useState<string[]>([]);
  const seen = useRef<{ me: string; ids: Set<string> } | null>(null);
  const count = useRef(0),
    pending = useRef(Promise.resolve()),
    settings = useRef<Record<string, string>>({});
  const reload = useCallback(async () => {
    const i = ++count.current;
    try {
      const next: Snapshot = await (
        await request({ op: path === base ? "read" : "summary" })
      ).json();
      if (i === count.current) {
        const assigned = next.rows.filter(
          (w) => !w.personal && active(w.data) && w.data.assignee === next.me,
        );
        const ids = new Set(assigned.map((w) => w.id));
        const previous = seen.current;
        const arrivals =
          previous?.me === next.me
            ? assigned.filter((w) => !previous.ids.has(w.id)).map((w) => w.id)
            : [];
        seen.current = { me: next.me, ids };
        queue((current) => [
          ...new Set([...current.filter((id) => ids.has(id)), ...arrivals]),
        ]);
        settings.current = next.prefs;
        set(next);
        fail("");
      }
    } catch (e) {
      if (i === count.current) {
        if (String(e).includes("Session expired")) {
          seen.current = null;
          queue([]);
          set(undefined);
        }
        fail(String(e));
      }
    }
  }, [path]);
  useEffect(() => {
    if (path.includes("/login")) return;
    const refresh = () => {
      if (!document.hidden) void reload();
    };
    const start = setTimeout(refresh, 0),
      timer = setInterval(refresh, path === base ? 15000 : 60000);
    const key = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === "KeyJ") {
        e.preventDefault();
        toggle((x) => !x);
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      window.removeEventListener("keydown", key);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path, reload]);
  const me = s?.me;
  useEffect(() => {
    if (!me || path.includes("/login")) return;
    const source = new EventSource("/api/admin/tasks");
    // Reconcile the gap between the initial read and subscription, including reconnects.
    source.onopen = () => void reload();
    source.onmessage = () => void reload();
    return () => source.close();
  }, [me, path, reload]);
  if (path.includes("/login")) return children;
  if (!s || (path === base && s.summary))
    return (
      <Context.Provider value={null}>
        {children}
        {path === base && (
          <div className="p-8">
            {error || "Loading tasks…"}{" "}
            {error && <button onClick={reload}>{tr("Retry")}</button>}
          </div>
        )}
      </Context.Provider>
    );
  const run: Tools["run"] = async (a, file) => {
    try {
      const row = await (await request({ ...a, expected: s.me }, file)).json();
      ++count.current;
      if (row.id && seen.current?.me === s.me) {
        if (row.data.assignee === s.me && active(row.data))
          seen.current.ids.add(row.id);
        else seen.current.ids.delete(row.id);
      }
      set(
        (prev) =>
          prev && {
            ...prev,
            rows: [
              ...prev.rows.filter((w) => w.id !== (row.id || a.id)),
              ...(row.id ? [row] : []),
            ],
          },
      );
      if (!row.id || a.scope === "future") void reload();
      return row;
    } catch (e) {
      fail(String(e));
      return undefined;
    }
  };
  const pref = (v: Record<string, string>) => {
    const prefs = { ...settings.current, ...v };
    settings.current = prefs;
    set((prev) => prev && { ...prev, prefs });
    pending.current = pending.current
      .then(async () => {
        await request({ op: "prefs", prefs, expected: s.me });
      })
      .catch((e) => fail(String(e)));
  };
  const mine = s.rows.filter((w) => active(w.data) && w.data.assignee === s.me),
    alerts = s.summary ? [] : notices(s);
  const incoming = inbox
    .map((id) => mine.find((w) => !w.personal && w.id === id))
    .find(Boolean);
  const dismiss = () => queue((ids) => ids.filter((id) => id !== incoming?.id));
  const assignedBy = incoming?.data.history
    ?.slice()
    .reverse()
    .find(
      (h) =>
        h.changes?.assignee ||
        ["create", "copy", "convert", "Scheduled"].includes(h.event),
    )?.actor;
  const sender = s.people.find((x) => x.id === assignedBy)?.name;
  return (
    <Context.Provider
      value={{
        s,
        run,
        pref,
        name: (id) => s.people.find((p) => p.id === id)?.name || id || "—",
      }}
    >
      {children}
      {incoming && (
        <div className="wk assignment-alert" role="status" aria-live="polite">
          <button
            className="dismiss-alert"
            aria-label={tr("Dismiss")}
            onClick={dismiss}
          >
            ×
          </button>
          <b>
            {tr("New assignment")}
            {inbox.length > 1 ? " (" + inbox.length + ")" : ""}
          </b>
          <div>{incoming.data.title}</div>
          {sender && (
            <small>
              {tr("Assigned by")} · {sender}
            </small>
          )}
          <a
            href={base + "?id=" + incoming.id}
            onClick={(event) => {
              if (path === base && !document.querySelector(".wk .draw")) {
                event.preventDefault();
                window.dispatchEvent(
                  new CustomEvent("dapl-open-task", { detail: incoming.id }),
                );
                dismiss();
              }
            }}
          >
            {tr("Open task")} →
          </a>
        </div>
      )}
      <div className="wk launcher">
        {error && (
          <button className="danger" onClick={() => fail("")}>
            {tr(error.replace(/^Error: /, ""))} ×
          </button>
        )}
        {menu && (
          <div className="panel stack">
            {["Personal Task", "Team Task", "Note", "Idea", "Reminder"].map(
              (x) => (
                <a key={x} href={base + "?new=" + encodeURIComponent(x)}>
                  {tr("+ New " + x)}
                </a>
              ),
            )}
            <a href={base + "?tab=Notifications"}>
              {tr("Notifications")} {s.summary ? "" : alerts.length}
            </a>
          </div>
        )}
        <div className="line">
          <a href={base}>
            {tr("Tasks & Notes")} · {mine.length}{" "}
            {mine.some((w) => late(w.data)) && (
              <span className="danger">●</span>
            )}
          </a>
          <button
            className="primary"
            title={tr("Quick create (Alt Shift J)")}
            onClick={() => toggle(!menu)}
          >
            ＋
          </button>
        </div>
      </div>
    </Context.Provider>
  );
}
export function MyWidget() {
  const ctx = useWork();
  if (!ctx) return null;
  const { s } = ctx;
  const tr = translator(s.prefs.language);
  const rows = s.rows
    .filter((w) => active(w.data) && w.data.assignee === s.me)
    .sort((a, b) => (a.data.due || "z").localeCompare(b.data.due || "z"));
  return (
    <div className="wk panel line mt-4">
      <a href={base + "?tab=My+Tasks"}>
        {tr("My Tasks")} · {rows.length}
      </a>
      {rows.slice(0, 4).map((w) => (
        <a
          key={w.id}
          className={late(w.data) ? "danger" : ""}
          href={base + "?id=" + w.id}
        >
          {w.data.title} · {w.data.due}
        </a>
      ))}
    </div>
  );
}
