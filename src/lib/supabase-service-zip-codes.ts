export type ServiceZipCodeRecord = {
  id: string;
  created_at: string;
  updated_at: string;
  zip_code: string;
  label: string | null;
  is_active: boolean;
};

export type ServiceZipCodeInput = {
  zipCode: string;
  label?: string | null;
  isActive?: boolean;
};

const DEFAULT_SERVICE_ZIP_CODES_TABLE = "service_zip_codes";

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
    table: process.env.SUPABASE_SERVICE_ZIP_CODES_TABLE?.trim() || DEFAULT_SERVICE_ZIP_CODES_TABLE,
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
    throw new Error("Invalid service ZIP code ID.");
  }
}

export function normalizeServiceZipCode(value: string) {
  const zipCode = value.trim().split("-")[0];

  if (!/^\d{5}$/.test(zipCode)) {
    throw new Error("ZIP code must contain 5 digits.");
  }

  return zipCode;
}

function normalizeLabel(value: string | null | undefined) {
  return value?.trim() || null;
}

function isSetupError(status: number, details: string) {
  return (
    status === 404 ||
    details.includes("PGRST205") ||
    details.includes("Could not find the table") ||
    details.includes("permission denied for table")
  );
}

export const serviceZipCodesTableSql = `create table if not exists public.service_zip_codes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  zip_code text not null unique check (zip_code ~ '^[0-9]{5}$'),
  label text,
  is_active boolean not null default true
);

create index if not exists service_zip_codes_active_idx on public.service_zip_codes (is_active);
create index if not exists service_zip_codes_zip_code_idx on public.service_zip_codes (zip_code);

drop trigger if exists set_service_zip_codes_updated_at on public.service_zip_codes;

create trigger set_service_zip_codes_updated_at
before update on public.service_zip_codes
for each row
execute function public.set_updated_at();

alter table public.service_zip_codes enable row level security;

grant select, insert, update, delete on public.service_zip_codes to service_role;`;

export async function listServiceZipCodes(limit = 500) {
  const config = getConfig();

  if (!config) {
    throw new Error("Supabase is not configured.");
  }

  const params = new URLSearchParams({
    select: "*",
    order: "zip_code.asc",
    limit: String(limit),
  });
  const response = await fetch(`${getTableUrl(config)}?${params.toString()}`, {
    headers: getHeaders(config),
    cache: "no-store",
  });

  if (!response.ok) {
    const details = await response.text();

    if (isSetupError(response.status, details)) {
      return { zipCodes: [] as ServiceZipCodeRecord[], ready: false, error: details };
    }

    throw new Error(`Supabase service ZIP codes fetch failed: ${response.status} ${details}`);
  }

  return {
    zipCodes: (await response.json()) as ServiceZipCodeRecord[],
    ready: true,
    error: "",
  };
}

export async function addServiceZipCode(input: ServiceZipCodeInput) {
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
      zip_code: normalizeServiceZipCode(input.zipCode),
      label: normalizeLabel(input.label),
      is_active: input.isActive ?? true,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase service ZIP code insert failed: ${response.status} ${details}`);
  }
}

export async function updateServiceZipCode(id: string, input: ServiceZipCodeInput) {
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
      zip_code: normalizeServiceZipCode(input.zipCode),
      label: normalizeLabel(input.label),
      is_active: input.isActive ?? false,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase service ZIP code update failed: ${response.status} ${details}`);
  }
}

export async function deleteServiceZipCode(id: string) {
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
    throw new Error(`Supabase service ZIP code delete failed: ${response.status} ${details}`);
  }
}
