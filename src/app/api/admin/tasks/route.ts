import {
  getCurrentAdminUser,
  getConfiguredAdminUsers,
  isElevatedAdminRole,
} from "@/lib/admin-auth";
import { isDeepStrictEqual } from "node:util";
import { listCrmUsers } from "@/lib/supabase-admin-users";
import {
  form,
  allowed,
  editable,
  visible,
  grants,
  type Row,
  type Snapshot,
} from "@/lib/work";
import { check, command, mutate, WorkError } from "@/lib/work-actions";

// The stream carries no record IDs or content. Reads always recheck the CRM session.
const listeners = new Map<string, Set<() => void>>();

function notifyAssignees(actor: string, ...items: Row[]) {
  const recipients = new Set<string>();
  for (const item of items) {
    if (
      !item ||
      item.personal ||
      item.data.kind !== "Task" ||
      item.data.visibility === "Private"
    )
      continue;
    recipients.add(item.data.assignee);
    recipients.add(item.owner_id);
  }
  recipients.delete(actor);
  for (const id of recipients) listeners.get(id)?.forEach((send) => send());
}

export async function GET(req: Request) {
  const user = await getCurrentAdminUser();
  if (!user) return new Response(null, { status: 401 });
  const id = user.id;
  const encoder = new TextEncoder();
  let release: () => void = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const group = listeners.get(id) ?? new Set<() => void>();
      listeners.set(id, group);
      let closed = false;
      const push = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          release();
        }
      };
      const send = () => push("data: refresh\n\n");
      const heartbeat = setInterval(() => push(": keepalive\n\n"), 20000);
      // Reconnect periodically so idle connections revalidate the session.
      const expiry = setTimeout(() => release(), 240000);
      release = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        clearTimeout(expiry);
        req.signal.removeEventListener("abort", release);
        group.delete(send);
        if (!group.size) listeners.delete(id);
        try {
          controller.close();
        } catch {
          /* client already disconnected */
        }
      };
      group.add(send);
      req.signal.addEventListener("abort", release, { once: true });
      if (req.signal.aborted) release();
      else push("retry: 1500\n: ready\n\n");
    },
    cancel() {
      release();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

async function db(path: string, method = "GET", body?: unknown) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const response = await fetch(
    process.env
      .SUPABASE_URL!.trim()
      .replace(/\/+$/, "")
      .replace(/\/rest\/v1$/, "") +
      "/rest/v1/" +
      path,
    {
      method,
      cache: "no-store",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Prefer: "return=representation,resolution=merge-duplicates",
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  if (!response.ok) throw Error("Database unavailable");
  return response.status === 204 || path === "rpc/work_tick"
    ? null
    : response.json();
}
type Profile = Snapshot["profiles"][number] & { prefs?: Snapshot["prefs"] };
export async function POST(req: Request) {
  try {
    const user = await getCurrentAdminUser();
    if (!user) return new Response(null, { status: 401 });
    check(req.headers.get("x-dapl-work") === "1");
    const me = user.id,
      admin = ["owner", "admin"].includes(user.role);
    const multipart = req.headers.get("content-type")?.startsWith("multipart/");
    const upload = multipart ? await req.formData() : null;
    const parsed = command.safeParse(
      upload ? JSON.parse(String(upload.get("cmd"))) : await req.json(),
    );
    check(parsed.success, parsed.error?.issues[0]?.message);
    const a = parsed.data;
    check(
      !a.expected || a.expected === me,
      "Session changed. Reload before continuing.",
    );
    if (a.op === "read" || a.op === "summary")
      await db("rpc/work_tick", "POST", {});
    if (a.op === "summary") {
      const [rows, [settings]] = await Promise.all([
        db("rpc/work_summary", "POST", { actor: me }),
        db(
          "work_profiles?select=language:prefs->>language&user_id=eq." +
            encodeURIComponent(me),
        ),
      ]);
      return Response.json({
        me,
        rows,
        summary: true,
        rights: [],
        admin: false,
        prefs: { language: settings?.language || "en" },
        profiles: [],
        people: [],
      });
    }
    const [data, users]: [
      { rows: Row[]; profiles: Profile[] },
      Awaited<ReturnType<typeof listCrmUsers>>,
    ] = await Promise.all([
      db("rpc/work_read", "POST", {
        actor: me,
        focus:
          a.op === "read" || a.op === "export" || a.scope === "future"
            ? null
            : (a.id ?? "00000000-0000-0000-0000-000000000000"),
      }),
      listCrmUsers(1000),
    ]);
    const profile = data.profiles.find((p) => p.user_id === me);
    const rights =
      profile?.rights ??
      (isElevatedAdminRole(user.role)
        ? grants
        : ["Create", "Deadline", "Archive", "Restore", "Export"]);
    const people = Array.from(
      new Map(
        [
          ...getConfiguredAdminUsers(),
          ...users.users.filter((x) => x.is_active),
          user,
        ].map(({ id, name }) => [
          id,
          {
            id,
            name,
            department:
              data.profiles.find((p) => p.user_id === id)?.department || "",
          },
        ]),
      ).values(),
    );
    const c = { me, admin, rights, people };
    const rows = data.rows.filter((w) => visible(c, w));
    if (a.op === "read")
      return Response.json({
        ...c,
        rows,
        prefs: profile?.prefs ?? {},
        profiles: admin
          ? people.map((person) => {
              const configured = data.profiles.find(
                (x) => x.user_id === person.id,
              );
              const role = [
                ...getConfiguredAdminUsers(),
                ...users.users,
                user,
              ].find((x) => x.id === person.id)?.role;
              return {
                user_id: person.id,
                department: person.department,
                rights:
                  configured?.rights ??
                  (isElevatedAdminRole(role)
                    ? grants
                    : ["Create", "Deadline", "Archive", "Restore", "Export"]),
              };
            })
          : [],
      });
    if (a.op === "prefs" || a.op === "roles") {
      const self = a.op === "prefs";
      check(
        self ||
          (admin &&
            people.some((p) => p.id === a.target) &&
            a.rights.every((x) => grants.includes(x))),
      );
      await db(
        "work_profiles",
        "POST",
        self
          ? { user_id: me, prefs: a.prefs }
          : { user_id: a.target, department: a.department, rights: a.rights },
      );
      return Response.json({});
    }
    if (a.op === "export") {
      const selected = rows.filter((w) => a.ids.includes(w.id));
      check(selected.every((w) => allowed(c, w, "Export")));
      const quote = (v: string) =>
        '"' + v.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"';
      return new Response(
        "\ufeffID,Title,Workspace,Assigned,Category,Priority,Status,Due,Completed\r\n" +
          selected
            .map(({ id, data: d, personal }) =>
              [
                id,
                d.title,
                personal ? "Personal" : "Team",
                people.find((x) => x.id === d.assignee)?.name || "",
                d.category,
                d.priority,
                d.status,
                d.due,
                d.completed,
              ]
                .map(quote)
                .join(","),
            )
            .join("\r\n"),
        { headers: { "Content-Type": "text/csv;charset=utf-8" } },
      );
    }
    const w = a.op === "create" ? undefined : rows.find((x) => x.id === a.id);
    check(w || a.op === "create");
    if (w && a.op === "download") {
      const f = w.data.files.find((x) => x.id === a.file);
      check(f);
      const [file] = await db(
        "work_files?select=body&item=eq." + w.id + "&id=eq." + f.id,
      );
      check(file);
      return new Response(Buffer.from(file.body, "base64"), {
        headers: {
          "Content-Type": "application/octet-stream",
          "Cache-Control": "private,no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": "attachment",
        },
      });
    }
    if (w && w.revision !== a.revision)
      return Response.json(
        { error: "Changed by another user. Copy your draft before reloading." },
        { status: 409 },
      );
    const path = "work_items?id=eq." + w?.id + "&revision=eq." + w?.revision;
    if (w && a.op === "purge") {
      check(
        a.confirmed &&
          w.data.state === "Trash" &&
          editable(c, w) &&
          allowed(c, w, "Delete"),
      );
      check((await db(path, "DELETE")).length, "Conflict");
      notifyAssignees(me, w);
      return Response.json({});
    }
    const file = upload?.get("file");
    if (a.op === "file") {
      check(
        file instanceof File && file.size <= 3000000,
        "Maximum file size is 3 MB",
      );
      a.file = crypto.randomUUID();
      a.text = file.name;
    }
    const next = mutate(c, a, w);
    if (!w || ["copy", "convert", "publish"].includes(a.op)) {
      const [row] = await db("work_items", "POST", {
        owner_id: me,
        personal: a.op === "publish" ? false : (w?.personal ?? a.personal),
        data: next,
      });
      notifyAssignees(me, row);
      return Response.json(row);
    }
    if (a.scope === "future") {
      const template = rows.find((x) => x.id === w.series);
      check(
        a.op === "save" &&
          template &&
          template.revision === a.templateRevision &&
          template.owner_id === me,
        "Template changed or unavailable",
      );
      const fields = form.parse(template.data);
      const shared = [
        "title",
        "body",
        "category",
        "assignee",
        "members",
        "priority",
        "tags",
        "links",
        "checks",
        "approval",
        "needChecks",
        "needComment",
        "needFile",
        "visibility",
        "department",
        "reminder",
        "interval",
      ] as const;
      const changed = Object.fromEntries(
        shared
          .filter((k) => !isDeepStrictEqual(next[k], w.data[k]))
          .map((k) => [k, next[k]]),
      );
      const template_data = mutate(
        c,
        { ...a, form: form.parse({ ...fields, ...changed }) },
        template,
      );
      const [updated] = await db("rpc/work_pair", "POST", {
        item: w.id,
        version_no: w.revision,
        payload: next,
        template_id: template.id,
        template_version: template.revision,
        template_data,
      });
      notifyAssignees(me, w, updated);
      return Response.json(updated);
    }
    const [row] =
      a.op === "file" && file instanceof File
        ? await db("rpc/work_upload", "POST", {
            file_id: a.file,
            parent_id: w.id,
            actor: me,
            version_no: w.revision,
            payload: next,
            content: Buffer.from(await file.arrayBuffer()).toString("base64"),
          })
        : await db(path, "PATCH", {
            data: next,
            revision: w.revision + 1,
          });
    if (!row) {
      return Response.json(
        { error: "Conflict. Reload before retrying." },
        { status: 409 },
      );
    }
    notifyAssignees(me, w, row);
    return Response.json(visible(c, row) ? row : {});
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof WorkError
            ? e.message
            : "Tasks unavailable. Check database setup and connection.",
      },
      { status: e instanceof WorkError ? 403 : 503 },
    );
  }
}
