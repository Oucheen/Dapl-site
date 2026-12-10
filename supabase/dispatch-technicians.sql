create table if not exists public.dispatch_technicians (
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

grant select, insert, update, delete on public.dispatch_technicians to service_role;
