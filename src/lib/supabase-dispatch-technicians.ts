export type DispatchTechnicianRecord = {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  is_active: boolean;
};

export type DispatchTechnicianInput = {
  name: string;
  isActive?: boolean;
};

const DEFAULT_DISPATCH_TECHNICIANS_TABLE = "dispatch_technicians";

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
    table: process.env.SUPABASE_DISPATCH_TECHNICIANS_TABLE?.trim() || DEFAULT_DISPATCH_TECHNICIANS_TABLE,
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
    throw new Error("Invalid dispatch technician ID.");
  }
}

function normalizeName(value: string) {
  const name = value.trim();

  if (!name) {
    throw new Error("Technician name is required.");
  }

  return name;
}

function isSetupError(status: number, details: string) {
  return (
    status === 404 ||
    details.includes("PGRST205") ||
    details.includes("Could not find the table") ||
    details.includes("permission denied for table")
  );
}

export const dispatchTechniciansTableSql = `create table if not exists public.dispatch_technicians (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  is_active boolean not null default true
);

create unique index if not exists dispatch_technicians_name_lower_idx
  on public.dispatch_technicians (lower(name));
create index if not exists dispatch_technicians_active_idx on public.dispatch_technicians (is_active);

drop trigger if exists set_dispatch_technicians_updated_at on public.dispatch_technicians;

create trigger set_dispatch_technicians_updated_at
before update on public.dispatch_technicians
for each row
execute function public.set_updated_at();

alter table public.dispatch_technicians enable row level security;

grant select, insert, update, delete on public.dispatch_technicians to service_role;`;

export async function listDispatchTechnicians(limit = 200) {
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const params = new URLSearchParams({
    select: "*",
    order: "name.asc",
    limit: String(limit),
  });
  const response = await fetch(`${getTableUrl(config)}?${params.toString()}`, {
    headers: getHeaders(config),
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();

    if (isSetupError(response.status, details)) {
      return { technicians: [] as DispatchTechnicianRecord[], ready: false, error: details };
    }

    throw new Error(`Supabase dispatch technicians fetch failed: ${response.status} ${details}`);
  }

  return {
    technicians: (await response.json()) as DispatchTechnicianRecord[],
    ready: true,
    error: "",
  };
}

export async function addDispatchTechnician(input: DispatchTechnicianInput) {
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await fetch(getTableUrl(config), {
    method: "POST",
    headers: {
      ...getHeaders(config),
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      name: normalizeName(input.name),
      is_active: input.isActive ?? true,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase dispatch technician insert failed: ${response.status} ${details}`);
  }
}

export async function updateDispatchTechnician(id: string, input: DispatchTechnicianInput) {
  assertId(id);
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await fetch(`${getTableUrl(config)}?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      ...getHeaders(config),
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      name: normalizeName(input.name),
      is_active: input.isActive ?? false,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase dispatch technician update failed: ${response.status} ${details}`);
  }
}

export async function deleteDispatchTechnician(id: string) {
  assertId(id);
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const response = await fetch(`${getTableUrl(config)}?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: {
      ...getHeaders(config),
      Prefer: "return=minimal",
    },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase dispatch technician delete failed: ${response.status} ${details}`);
  }
}
