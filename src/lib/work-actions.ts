import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  allowed,
  editable,
  visible,
  form,
  ideas,
  type Context,
  type Row,
  type Entry,
} from "./work";
export class WorkError extends Error {}
export function check(ok: unknown, msg = "Access denied"): asserts ok {
  if (!ok) throw new WorkError(msg);
}
export const command = z.object({
  op: z.enum([
    "create",
    "save",
    "comment",
    "file",
    "approve",
    "revision",
    "archive",
    "trash",
    "restore",
    "purge",
    "copy",
    "convert",
    "publish",
    "export",
    "prefs",
    "roles",
    "read",
    "summary",
    "download",
  ]),
  id: z.uuid().optional(),
  revision: z.number().optional(),
  personal: z.boolean().default(true),
  form: form.optional(),
  text: z.string().max(10000).default(""),
  parent: z.string().default(""),
  commentId: z.string().default(""),
  file: z.string().default(""),
  target: z.string().default(""),
  department: z.string().max(100).default(""),
  rights: z.array(z.string()).default([]),
  prefs: z.record(z.string().max(100), z.string().max(10000)).default({}),
  ids: z.array(z.string().max(150)).default([]),
  scope: z.enum(["current", "future"]).default("current"),
  expected: z.string().optional(),
  templateRevision: z.number().optional(),
  confirmed: z.boolean().default(false),
});
export type Cmd = z.infer<typeof command>;
export function mutate(c: Context, a: Cmd, w?: Row): Entry {
  const now = new Date().toISOString(),
    me = c.me,
    old = w?.data,
    op = a.op;
  if (w) check(visible(c, w));
  const create = ["create", "copy", "convert", "publish"].includes(op);
  const personal = op === "publish" ? false : (w?.personal ?? a.personal);
  const owner = create ? me : w!.owner_id;
  const can = (r: string) => personal || c.rights.includes(r);
  const own = owner === me;
  let event: string = op;
  if (create) {
    check(can("Create"));
    if (w) check(editable(c, w));
    if (op === "publish")
      check(
        w?.personal && old?.kind === "Note" && a.confirmed && a.ids.length > 0,
        "Confirm recipients",
      );
  }
  let d: Entry;
  if (create) {
    const f = op === "create" ? a.form : form.parse(old);
    check(f);
    if (op === "convert") {
      f.members = [...new Set([...f.members, ...Object.keys(f.access)])];
      f.access = {};
      check(["Idea", "Note"].includes(f.kind));
      Object.assign(f, {
        kind: "Task",
        status: "To Do",
        approval: false,
        category: "General",
      });
    }
    if (op === "publish")
      Object.assign(f, {
        folder: "",
        tags: "",
        result: "",
        budget: "",
        savings: "",
        remindAt: "",
        reminder: -1,
        interval: 0,
        pinned: false,
        checks: f.checks.map((x) => ({ ...x, who: me })),
        visibility: "Selected Users",
        access: Object.fromEntries(a.ids.map((id) => [id, "View Only"])),
        members: [],
        department: "",
        category: "General",
      });
    if (op === "copy" && f.kind === "Note") f.assignee = me;
    if (op === "copy")
      Object.assign(f, {
        title: f.title + " (copy)",
        status: f.kind === "Idea" ? "New Idea" : "To Do",
        checks: f.checks.map((x) => ({ ...x, done: "" })),
      });
    d = {
      ...f,
      created: now,
      updated: now,
      completed: "",
      by: "",
      state: "Live",
      history: [],
      files: [],
      comments: [],
      source: op === "convert" ? w!.id : "",
    };
  } else {
    check(w && old);
    d = structuredClone(old);
    const edit = editable(c, w),
      participate =
        edit ||
        (old.kind === "Task" &&
          (old.assignee === me || old.members.includes(me)));
    if (op === "archive" || op === "trash" || op === "restore") {
      check(
        edit &&
          allowed(
            c,
            w,
            op === "archive"
              ? "Archive"
              : op === "trash"
                ? "Delete"
                : "Restore",
          ),
      );
      check(op !== "archive" || old.state === "Live");
      d.state =
        op === "archive" ? "Archive" : op === "trash" ? "Trash" : "Live";
    } else {
      check(old.state === "Live");
      if (op === "comment" || op === "file") {
        check(
          participate ||
            old.access[me] === "Can Comment" ||
            (old.kind !== "Note" && !personal),
        );
        if (op === "file") {
          check(z.uuid().safeParse(a.file).success);
          d.files.push({ id: a.file, name: a.text.slice(0, 200) });
        } else {
          check(a.text.trim(), "Comment required");
          if (a.file) check(d.files.some((f) => f.id === a.file));
          if (a.commentId) {
            const msg = d.comments.find((x) => x.id === a.commentId);
            check(msg?.actor === me);
            msg.text = a.text;
            msg.at = now;
            event = "Edited comment";
          } else {
            check(!a.parent || d.comments.some((x) => x.id === a.parent));
            d.comments.push({
              actor: me,
              at: now,
              text: a.text,
              id: crypto.randomUUID(),
              file: a.file,
              parent: a.parent,
            });
          }
        }
      } else if (op === "approve" || op === "revision") {
        check(
          !personal &&
            can("Approve") &&
            old.approval &&
            old.status === "Pending Review" &&
            old.assignee !== me,
        );
        if (op === "revision") {
          check(a.text.trim(), "Revision comment required");
          d.comments.push({
            actor: me,
            at: now,
            text: a.text,
            id: crypto.randomUUID(),
            file: "",
            parent: "",
          });
          d.status = "In Progress";
        } else d.status = "Completed";
      } else {
        check(op === "save" && a.form && participate);
        const fields = form.parse(old);
        for (const k of Object.keys(fields) as (keyof typeof fields)[]) {
          if (isDeepStrictEqual(fields[k], a.form[k])) continue;
          check(k !== "kind");
          if (!edit) check(["status", "checks", "result"].includes(k));
          if (
            [
              "visibility",
              "department",
              "members",
              "access",
              "approval",
              "needFile",
              "needChecks",
              "needComment",
            ].includes(k)
          )
            check(own);
          if (k === "due" || k === "time") check(can("Deadline"));
          if (k === "assignee" || k === "members") check(can("Assign"));
          if (k === "repeat") check(own);
          if (k === "checks" && !can("Deadline"))
            check(
              a.form.checks.every(
                (x) =>
                  !x.due ||
                  old.checks.some((y) => y.id === x.id && y.due === x.due),
              ),
            );
        }
        Object.assign(d, a.form);
        if (old.approval && old.status === "Pending Review")
          check(false, "Review this submission first");
        if (
          old.approval &&
          old.status === "Completed" &&
          d.status === "Completed"
        )
          check(false, "Reopen before editing");
        if (old.status === "Completed" && d.status !== "Completed")
          event = "Reopened";
      }
    }
  }
  if (d.kind === "Category") check(can("Categories"));
  if (op === "save" || create) {
    const ids = [
      d.assignee,
      ...d.members,
      ...Object.keys(d.access),
      ...d.checks.map((x) => x.who),
    ].filter(Boolean);
    check(
      ids.every((id) => c.people.some((p) => p.id === id)),
      "Unknown participant",
    );
    if (personal || d.visibility === "Private")
      check(
        ids.every((id) => id === owner) && d.visibility === "Private",
        "Private items are owner-only",
      );
    if (d.kind === "Note" && create) check(d.assignee === me);
    if (create && ids.some((x) => x !== me) && d.kind !== "Note")
      check(can("Assign"));
    if (create && (d.due || d.time)) check(can("Deadline"));
    if (
      d.kind === "Task" &&
      d.visibility === "Selected Users" &&
      d.assignee !== owner
    )
      check(!Object.keys(d.access).length);
    if (d.visibility === "Department") check(d.department, "Choose department");
    if (d.kind === "Note") check(d.assignee === owner && !d.members.length);
    if (d.kind !== "Note") check(!Object.keys(d.access).length);
    if (d.kind === "Task" && d.start && d.due)
      check(d.start <= d.due, "Due date precedes start");
    if (d.kind === "Idea") check(ideas.some((x) => x === d.status));
    else check(!ideas.some((x) => x === d.status));
    if (d.kind !== "Task")
      check(d.status !== "Completed" && !d.approval && d.repeat.mode === "Off");
    if (d.approval) {
      check(!personal && d.assignee !== owner, "Choose another employee");
      if (create || !old?.approval) check(can("Approve"));
    }
    if (d.repeat.mode !== "Off") {
      check(d.kind === "Task" && d.status === "To Do" && !w?.series);
      check(
        !d.repeat.end || d.repeat.end >= d.repeat.start.slice(0, 10),
        "Schedule ends before it starts",
      );
      check(
        d.repeat.paused ||
          d.repeat.mode !== "Selected days" ||
          d.repeat.days.some((x) => /^[0-6]$/.test(x)),
        "Choose weekdays",
      );
      check(
        d.repeat.paused || d.repeat.mode !== "Custom" || d.repeat.dates.length,
        "Choose dates",
      );
      if (
        create ||
        old?.repeat.start !== d.repeat.start ||
        old?.repeat.mode !== d.repeat.mode
      )
        d.repeat.next = d.repeat.start;
      else d.repeat.next = old!.repeat.next;
    }
    for (const x of d.checks) {
      const prev = create ? undefined : old?.checks.find((y) => y.id === x.id);
      if (
        x.who &&
        x.who !== owner &&
        x.who !== d.assignee &&
        !d.members.includes(x.who)
      )
        check(false, "Add checklist assignee to collaborators");
      if (x.who && x.who !== prev?.who && x.who !== me) check(can("Assign"));
      if (w && !create && !editable(c, w) && x.who !== prev?.who) check(false);
      x.done = x.done ? prev?.done || now : "";
    }
    if (w && !create && !editable(c, w))
      check(
        isDeepStrictEqual(
          old!.checks.map((x) => ({ ...x, done: "" })),
          d.checks.map((x) => ({ ...x, done: "" })),
        ),
      );
    if (d.status === "Pending Review") check(d.approval);
    if (
      (create || old?.status !== d.status) &&
      ["Completed", "Pending Review"].includes(d.status)
    ) {
      check(
        !d.needChecks || (d.checks.length && d.checks.every((x) => x.done)),
        "Finish checklist",
      );
      check(!d.needFile || d.files.length, "Attach a file");
      check(!d.needComment || d.result.trim(), "Add completion comment");
      if (d.approval) {
        check(d.assignee === me);
        d.status = "Pending Review";
      }
    }
  }
  if (d.status === "Completed" && (create || old?.status !== "Completed")) {
    d.completed = now;
    d.by = op === "approve" ? d.assignee : me;
  }
  if (d.status !== "Completed") {
    d.completed = "";
    d.by = "";
  }
  const changes: Record<string, unknown[]> = {};
  if (!create && old)
    for (const k of Object.keys(d) as (keyof Entry)[])
      if (k !== "history" && !isDeepStrictEqual(old[k], d[k]))
        changes[k] = [old[k], d[k]];
  d.updated = now;
  d.history.push({ at: now, actor: me, event, changes });
  return d;
}
