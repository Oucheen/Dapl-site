import { z } from "zod";
export const statuses = [
  "To Do",
  "In Progress",
  "Waiting",
  "Pending Review",
  "Completed",
  "Cancelled",
] as const;
export const ideas = [
  "New Idea",
  "Under Review",
  "Planned",
  "In Development",
  "Implemented",
  "On Hold",
  "Rejected",
] as const;
export const categories =
  "General|Management|Dispatch|Technicians|Accounting|Payroll|Payments|Refunds|Marketing|Google Ads|Google LSA|Yelp|eLocal|Lead Disputes|Housecall Pro|Insurance|Documents|CRM Development|Automation|Business Development|Other".split(
    "|",
  );
export const themes =
  "Business Growth|Marketing|Automation|CRM Improvements|New Services|Cost Optimization|Employee Management|Other".split(
    "|",
  );
export const grants = [
  "Create",
  "View all",
  "Assign",
  "Edit others",
  "Deadline",
  "Approve",
  "Analytics",
  "Categories",
  "Archive",
  "Delete",
  "Restore",
  "Export",
];
export type Person = { id: string; name: string; department: string };
export type Context = {
  me: string;
  people: Person[];
  rights: string[];
  admin: boolean;
};
const str = z.string().max(500),
  date = z.union([z.iso.date(), z.literal("")]),
  time = z.union([z.iso.time({ precision: -1 }), z.literal("")]);
const local = z.iso
  .datetime({ local: true, precision: -1 })
  .refine((x) => x.length === 16);

export const form = z.object({
  kind: z.enum(["Task", "Note", "Idea", "Category"]),
  title: str.trim().min(1),
  body: z.string().max(80000),
  category: str,
  assignee: str,
  members: z.array(str),
  priority: z.enum(["Low", "Normal", "High", "Urgent"]),
  status: z.enum([...statuses, ...ideas]),
  start: date,
  due: date,
  time,
  visibility: z.enum(["Private", "Selected Users", "Department", "Everyone"]),
  department: str,
  access: z.record(str, z.enum(["View Only", "Can Comment", "Can Edit"])),
  tags: str,
  links: z.array(z.url({ protocol: /^https?$/ }).max(2048)),
  pinned: z.boolean(),
  folder: str,
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  icon: str,
  approval: z.boolean(),
  needComment: z.boolean(),
  needFile: z.boolean(),
  needChecks: z.boolean(),
  result: str,
  budget: str,
  savings: str,
  checks: z.array(
    z.object({ id: z.uuid(), title: str, who: str, due: date, done: str }),
  ),
  reminder: z.number().int().min(-1).max(525600),
  remindAt: z.union([local, z.literal("")]),
  interval: z.number().int().min(0).max(525600),
  repeat: z.object({
    mode: z.enum([
      "Off",
      "Daily",
      "Weekdays",
      "Weekends",
      "Weekly",
      "Selected days",
      "Monthly",
      "Last day",
      "Hourly",
      "Every N days",
      "Custom",
    ]),
    start: local,
    next: local,
    end: date,
    paused: z.boolean(),
    interval: z.number().int().min(1).max(10000),
    days: z.array(str),
    dates: z.array(z.iso.date()),
  }),
});
export type Form = z.infer<typeof form>;
export type Entry = Form & {
  created: string;
  updated: string;
  completed: string;
  by: string;
  source: string;
  files: { id: string; name: string }[];
  comments: {
    id: string;
    text: string;
    actor: string;
    at: string;
    parent: string;
    file: string;
  }[];
  history: {
    actor: string;
    at: string;
    event: string;
    changes?: Record<string, unknown[]>;
  }[];
  state: "Live" | "Archive" | "Trash";
};
export type Row = {
  id: string;
  revision: number;
  owner_id: string;
  personal: boolean;
  data: Entry;
  series?: string;
};
export type Snapshot = Context & {
  summary?: boolean;
  rows: Row[];
  prefs: Record<string, string>;
  profiles: { user_id: string; department: string; rights: string[] | null }[];
};
export function ny(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute;
}
export function blank(kind: Form["kind"], me: string): Form {
  const start = ny();
  return {
    kind,
    title: "",
    body: "",
    category: kind === "Idea" ? themes[0] : "General",
    assignee: me,
    members: [],
    priority: "Normal",
    status: kind === "Idea" ? "New Idea" : "To Do",
    start: "",
    due: "",
    time: "",
    visibility: "Private",
    department: "",
    access: {},
    tags: "",
    links: [],
    pinned: false,
    folder: "",
    color: "#eef6ff",
    icon: "",
    approval: false,
    needComment: false,
    needFile: false,
    needChecks: false,
    result: "",
    budget: "",
    savings: "",
    checks: [],
    reminder: -1,
    remindAt: "",
    interval: 0,
    repeat: {
      mode: "Off",
      start,
      next: start,
      end: "",
      paused: false,
      interval: 1,
      days: [],
      dates: [],
    },
  };
}
export function allowed(c: Context, w: Row, right: string) {
  return w.personal ? w.owner_id === c.me : c.rights.includes(right);
}
export function visible(c: Context, w: Row) {
  if (w.owner_id === c.me) return true;
  const d = w.data;
  if (w.personal || d.visibility === "Private") return false;
  return (
    d.visibility === "Everyone" ||
    d.assignee === c.me ||
    d.members.includes(c.me) ||
    !!Object.hasOwn(d.access, c.me) ||
    (d.visibility === "Department" &&
      !!d.department &&
      c.people.some((p) => p.id === c.me && p.department === d.department)) ||
    (d.kind === "Task" && allowed(c, w, "View all"))
  );
}
export function editable(c: Context, w: Row) {
  return (
    visible(c, w) &&
    (w.owner_id === c.me ||
      (w.data.kind === "Note"
        ? w.data.access[c.me] === "Can Edit"
        : allowed(c, w, "Edit others")))
  );
}
export function active(d: Entry) {
  return (
    d.kind === "Task" &&
    d.repeat.mode === "Off" &&
    d.state === "Live" &&
    !["Completed", "Cancelled"].includes(d.status)
  );
}
export function deadline(d: Form) {
  return d.due + "T" + (d.time || "23:59");
}
export function late(d: Entry) {
  return active(d) && !!d.due && deadline(d) < ny();
}
export function matching(rows: Row[], q: string) {
  return rows.filter(({ data: d, id }) =>
    [
      id,
      d.title,
      d.body,
      d.category,
      d.tags,
      d.folder,
      ...d.checks.map((x) => x.title),
      ...d.comments.map((x) => x.text),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
}
