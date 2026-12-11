export type DispatchNotePriority = "normal" | "important";

export type DispatchNoteRecord = {
  id: string;
  created_at: string;
  updated_at: string;
  service_date: string;
  technician: string;
  note: string;
  priority: DispatchNotePriority;
  created_by: string | null;
};

const DEFAULT_DISPATCH_NOTES_TABLE = "dispatch_notes";

function normalizeSupabaseUrl(url: string) {
  return url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}

function getConfig() {
  const rawUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!rawUrl || !serviceRoleKey) {
    return null;
  }

  return {
    url: normalizeSupabaseUrl(rawUrl),
    serviceRoleKey,
    table: process.env.SUPABASE_DISPATCH_NOTES_TABLE?.trim() || DEFAULT_DISPATCH_NOTES_TABLE,
  };
}

function getTableUrl(config: NonNullable<ReturnType<typeof getConfig>>) {
  return `${config.url}/rest/v1/${config.table}`;
}

function getHeaders(config: NonNullable<ReturnType<typeof getConfig>>) {
  return {
    apikey: config.serviceRoleKey,
    Authorization: `Bearer ${config.serviceRoleKey}`,
    "Content-Type": "application/json",
  };
}

function assertId(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id.trim())) {
    throw new Error("Invalid dispatch note ID.");
  }
}

function normalizeDate(value: string) {
  const date = value.trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Choose a valid note date.");
  }

  return date;
}

function normalizeRequiredText(value: string, field: string) {
  const text = value.trim();

  if (!text) {
    throw new Error(`${field} is required.`);
  }

  return text;
}

function normalizePriority(value: string | null | undefined): DispatchNotePriority {
  return value === "important" ? "important" : "normal";
}

function isSetupError(status: number, details: string) {
  return (
    status === 404 ||
    details.includes("PGRST205") ||
    details.includes("Could not find the table") ||
    details.includes("permission denied for table")
  );
}

export const dispatchNotesTableSql = `create table if not exists public.dispatch_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  service_date date not null,
  technician text not null,
  note text not null,
  priority text not null default 'normal' check (priority in ('normal', 'important')),
  created_by text
);

create index if not exists dispatch_notes_schedule_idx
  on public.dispatch_notes (service_date, technician, priority);

drop trigger if exists set_dispatch_notes_updated_at on public.dispatch_notes;

create trigger set_dispatch_notes_updated_at
before update on public.dispatch_notes
for each row
execute function public.set_updated_at();

alter table public.dispatch_notes enable row level security;

grant select, insert, update, delete on public.dispatch_notes to service_role;`;

export async function listDispatchNotes(serviceDate: string, limit = 200) {
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const params = new URLSearchParams({
    select: "*",
    service_date: `eq.${normalizeDate(serviceDate)}`,
    order: "priority.desc,created_at.asc",
    limit: String(limit),
  });
  const response = await fetch(`${getTableUrl(config)}?${params.toString()}`, {
    headers: getHeaders(config),
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();

    if (isSetupError(response.status, details)) {
      return { notes: [] as DispatchNoteRecord[], ready: false, error: details };
    }

    throw new Error(`Supabase dispatch notes fetch failed: ${response.status} ${details}`);
  }

  return {
    notes: (await response.json()) as DispatchNoteRecord[],
    ready: true,
    error: "",
  };
}

export async function createDispatchNote(input: {
  serviceDate: string;
  technician: string;
  note: string;
  priority?: string;
  createdBy?: string | null;
}) {
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await fetch(getTableUrl(config), {
    method: "POST",
    headers: { ...getHeaders(config), Prefer: "return=minimal" },
    body: JSON.stringify({
      service_date: normalizeDate(input.serviceDate),
      technician: normalizeRequiredText(input.technician, "Technician"),
      note: normalizeRequiredText(input.note, "Note"),
      priority: normalizePriority(input.priority),
      created_by: input.createdBy?.trim() || null,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase dispatch note insert failed: ${response.status} ${details}`);
  }
}

export async function updateDispatchNote(id: string, input: {
  serviceDate: string;
  technician: string;
  note: string;
  priority?: string;
}) {
  assertId(id);
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await fetch(`${getTableUrl(config)}?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...getHeaders(config), Prefer: "return=minimal" },
    body: JSON.stringify({
      service_date: normalizeDate(input.serviceDate),
      technician: normalizeRequiredText(input.technician, "Technician"),
      note: normalizeRequiredText(input.note, "Note"),
      priority: normalizePriority(input.priority),
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase dispatch note update failed: ${response.status} ${details}`);
  }
}

export async function deleteDispatchNote(id: string) {
  assertId(id);
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await fetch(`${getTableUrl(config)}?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { ...getHeaders(config), Prefer: "return=minimal" },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase dispatch note delete failed: ${response.status} ${details}`);
  }
}
