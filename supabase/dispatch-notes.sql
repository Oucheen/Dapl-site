create table if not exists public.dispatch_notes (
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
for each row execute function public.set_updated_at();

alter table public.dispatch_notes enable row level security;
grant select, insert, update, delete on public.dispatch_notes to service_role;
