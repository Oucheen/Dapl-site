create extension if not exists "pgcrypto";

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'new' check (
    status in ('new', 'contacted', 'confirmed', 'invoiced', 'completed', 'cancelled')
  ),
  name text not null,
  phone text not null,
  email text not null,
  service_address text not null,
  appliance text,
  promo_code text,
  lead_source text,
  preferred_date date,
  message text not null,
  admin_notes text,
  scheduled_date date,
  estimated_price numeric(10,2),
  assigned_technician text,
  housecall_pro_lead_id text,
  housecall_pro_job_id text,
  housecall_pro_appointment_id text,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  follow_up_required boolean not null default false,
  follow_up_reason text,
  follow_up_due_at timestamptz,
  follow_up_previous_stage text,
  pipeline_archived boolean not null default false,
  pipeline_stage text not null default 'new_lead',
  pipeline_telegram_enabled boolean not null default false,
  call_intake jsonb not null default '{}'::jsonb
);

create table if not exists public.dispatch_manual_jobs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  service_address text not null,
  service_date date not null,
  scheduled_start timestamptz not null,
  scheduled_end timestamptz,
  assigned_technician text not null
);

create index if not exists dispatch_manual_jobs_schedule_idx
  on public.dispatch_manual_jobs (service_date, scheduled_start);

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

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  invoice_number text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'draft' check (
    status in ('draft', 'sent', 'paid', 'void')
  ),
  customer_name text not null,
  customer_phone text,
  customer_email text,
  service_address text,
  appliance text,
  service_date date,
  assigned_technician text,
  notes text,
  promo_code text,
  discount_amount numeric(10,2) not null default 0,
  subtotal numeric(10,2) not null default 0,
  tax numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  payment_method text,
  paid_date date
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  created_at timestamptz not null default now(),
  description text not null,
  quantity numeric(10,2) not null default 1,
  unit_price numeric(10,2) not null default 0,
  line_total numeric(10,2) not null default 0
);

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  created_at timestamptz not null default now(),
  payment_date timestamptz not null default now(),
  amount numeric(10,2) not null check (amount > 0),
  method text not null default 'cash',
  note text
);

create table if not exists public.invoice_signatures (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  created_at timestamptz not null default now(),
  signed_at timestamptz not null default now(),
  signer_name text not null,
  signature_data_url text not null,
  accepted_terms boolean not null default true
);

create table if not exists public.invoice_checks (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  payment_id uuid references public.invoice_payments(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  received_at date not null default current_date,
  amount numeric(10,2) not null check (amount > 0),
  check_number text,
  payer_name text,
  payer_bank text,
  front_image_url text,
  back_image_url text,
  increase_check_deposit_id text,
  increase_status text,
  status text not null default 'received' check (
    status in ('received', 'ready_to_submit', 'submitted', 'accepted', 'cleared', 'rejected', 'void')
  ),
  note text
);

create table if not exists public.warehouse_parts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  part_name text not null,
  part_number text,
  supplier text,
  status text not null default 'in_stock' check (
    status in ('in_stock', 'reserved', 'used', 'returned', 'archived')
  ),
  quantity_on_hand numeric(10,2) not null default 0 check (quantity_on_hand >= 0),
  unit_cost numeric(10,2) not null default 0 check (unit_cost >= 0),
  location text,
  note text
);

create table if not exists public.lead_activity (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lead_id uuid references public.leads(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete set null,
  event_type text not null,
  title text not null,
  details text,
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  twilio_call_sid text not null unique,
  parent_call_sid text,
  lead_id uuid references public.leads(id) on delete set null,
  customer_name text,
  customer_phone text,
  direction text not null default 'incoming' check (direction in ('incoming', 'outgoing')),
  status text not null default 'initiated' check (status in ('initiated', 'ringing', 'answered', 'completed', 'missed', 'failed', 'busy')),
  employee_id text,
  employee_name text,
  started_at timestamptz,
  answered_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer,
  recording_sid text,
  recording_url text,
  recording_status text,
  recording_duration_seconds integer,
  intake_data jsonb not null default '{}'::jsonb
);

create table if not exists public.review_summary (
  id text primary key,
  updated_at timestamptz not null default now(),
  rating numeric(2,1) not null,
  review_count integer not null check (review_count >= 0),
  review_url text,
  reviews jsonb not null default '[]'::jsonb
);

create table if not exists public.telegram_users (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  telegram_user_id text not null unique,
  technician_name text not null,
  role text not null default 'technician' check (role in ('technician', 'dispatcher', 'owner')),
  is_active boolean not null default true,
  note text
);

create table if not exists public.telegram_bot_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  telegram_user_id text not null,
  mode text not null check (mode in ('add_part', 'add_photo')),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  expires_at timestamptz not null,
  payload jsonb not null default '{}'::jsonb
);

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  role text not null default 'staff',
  password_hash text not null,
  password_salt text not null,
  is_active boolean not null default true,
  note text
);

alter table public.admin_users drop constraint if exists admin_users_role_check;
alter table public.admin_users
  add constraint admin_users_role_check
  check (role in ('staff', 'technician', 'manager', 'admin', 'boss', 'owner'));

alter table public.leads
  add column if not exists admin_notes text,
  add column if not exists scheduled_date date,
  add column if not exists estimated_price numeric(10,2),
  add column if not exists assigned_technician text,
  add column if not exists housecall_pro_lead_id text,
  add column if not exists housecall_pro_job_id text,
  add column if not exists housecall_pro_appointment_id text,
  add column if not exists scheduled_start timestamptz,
  add column if not exists scheduled_end timestamptz,
  add column if not exists follow_up_required boolean not null default false,
  add column if not exists follow_up_reason text,
  add column if not exists follow_up_due_at timestamptz,
  add column if not exists follow_up_previous_stage text,
  add column if not exists pipeline_archived boolean not null default false,
  add column if not exists pipeline_stage text not null default 'new_lead',
  add column if not exists pipeline_telegram_enabled boolean not null default false,
  add column if not exists call_intake jsonb not null default '{}'::jsonb;

alter table public.calls
  add column if not exists intake_data jsonb not null default '{}'::jsonb;

alter table public.invoices
  add column if not exists promo_code text,
  add column if not exists discount_amount numeric(10,2) not null default 0;

alter table public.review_summary
  add column if not exists reviews jsonb not null default '[]'::jsonb;

create index if not exists leads_created_at_idx on public.leads (created_at desc);
create index if not exists leads_status_idx on public.leads (status);
create index if not exists leads_pipeline_stage_idx on public.leads (pipeline_stage);
create unique index if not exists leads_housecall_pro_lead_id_unique_idx
  on public.leads (housecall_pro_lead_id)
  where housecall_pro_lead_id is not null;
create unique index if not exists leads_housecall_pro_job_id_unique_idx
  on public.leads (housecall_pro_job_id)
  where housecall_pro_job_id is not null;
create unique index if not exists leads_housecall_pro_appointment_id_unique_idx
  on public.leads (housecall_pro_appointment_id)
  where housecall_pro_appointment_id is not null;
create index if not exists leads_email_idx on public.leads (email);
create index if not exists invoices_created_at_idx on public.invoices (created_at desc);
create index if not exists invoices_lead_id_idx on public.invoices (lead_id);
create unique index if not exists invoices_lead_id_unique_idx
  on public.invoices (lead_id)
  where lead_id is not null;
create index if not exists invoices_status_idx on public.invoices (status);
create index if not exists invoice_items_invoice_id_idx on public.invoice_items (invoice_id);
create index if not exists invoice_payments_invoice_id_payment_date_idx
  on public.invoice_payments (invoice_id, payment_date asc);
create index if not exists invoice_signatures_invoice_id_signed_at_idx
  on public.invoice_signatures (invoice_id, signed_at desc);
create index if not exists invoice_checks_invoice_id_idx on public.invoice_checks (invoice_id);
create index if not exists invoice_checks_status_received_at_idx
  on public.invoice_checks (status, received_at desc);
create index if not exists invoice_checks_payment_id_idx on public.invoice_checks (payment_id);
create index if not exists warehouse_parts_status_idx on public.warehouse_parts (status);
create index if not exists warehouse_parts_part_number_idx on public.warehouse_parts (part_number);
create index if not exists lead_activity_lead_id_created_at_idx
  on public.lead_activity (lead_id, created_at desc);
create index if not exists lead_activity_invoice_id_created_at_idx
  on public.lead_activity (invoice_id, created_at desc);
create index if not exists calls_created_at_idx on public.calls (created_at desc);
create index if not exists calls_lead_id_idx on public.calls (lead_id);
create index if not exists calls_status_idx on public.calls (status);
create index if not exists calls_recording_sid_idx on public.calls (recording_sid);
create index if not exists telegram_users_active_idx on public.telegram_users (is_active);
create index if not exists telegram_users_role_idx on public.telegram_users (role);
create unique index if not exists telegram_bot_sessions_user_id_idx
  on public.telegram_bot_sessions (telegram_user_id);
create index if not exists telegram_bot_sessions_expires_at_idx
  on public.telegram_bot_sessions (expires_at);
create index if not exists admin_users_active_idx on public.admin_users (is_active);
create index if not exists admin_users_role_idx on public.admin_users (role);

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_leads_updated_at on public.leads;

create trigger set_leads_updated_at
before update on public.leads
for each row
execute function public.set_updated_at();

drop trigger if exists set_calls_updated_at on public.calls;
create trigger set_calls_updated_at
before update on public.calls
for each row execute function public.set_updated_at();

drop trigger if exists set_invoices_updated_at on public.invoices;

create trigger set_invoices_updated_at
before update on public.invoices
for each row
execute function public.set_updated_at();

drop trigger if exists set_review_summary_updated_at on public.review_summary;

create trigger set_review_summary_updated_at
before update on public.review_summary
for each row
execute function public.set_updated_at();

drop trigger if exists set_invoice_checks_updated_at on public.invoice_checks;

create trigger set_invoice_checks_updated_at
before update on public.invoice_checks
for each row
execute function public.set_updated_at();

drop trigger if exists set_warehouse_parts_updated_at on public.warehouse_parts;

create trigger set_warehouse_parts_updated_at
before update on public.warehouse_parts
for each row
execute function public.set_updated_at();

drop trigger if exists set_telegram_users_updated_at on public.telegram_users;

create trigger set_telegram_users_updated_at
before update on public.telegram_users
for each row
execute function public.set_updated_at();

drop trigger if exists set_telegram_bot_sessions_updated_at on public.telegram_bot_sessions;

create trigger set_telegram_bot_sessions_updated_at
before update on public.telegram_bot_sessions
for each row
execute function public.set_updated_at();

drop trigger if exists set_admin_users_updated_at on public.admin_users;

create trigger set_admin_users_updated_at
before update on public.admin_users
for each row
execute function public.set_updated_at();

drop trigger if exists set_dispatch_technicians_updated_at on public.dispatch_technicians;

create trigger set_dispatch_technicians_updated_at
before update on public.dispatch_technicians
for each row
execute function public.set_updated_at();

drop trigger if exists set_dispatch_notes_updated_at on public.dispatch_notes;

create trigger set_dispatch_notes_updated_at
before update on public.dispatch_notes
for each row
execute function public.set_updated_at();

alter table public.leads enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.invoice_payments enable row level security;
alter table public.invoice_signatures enable row level security;
alter table public.invoice_checks enable row level security;
alter table public.warehouse_parts enable row level security;
alter table public.lead_activity enable row level security;
alter table public.review_summary enable row level security;
alter table public.telegram_users enable row level security;
alter table public.telegram_bot_sessions enable row level security;
alter table public.admin_users enable row level security;
alter table public.dispatch_technicians enable row level security;
alter table public.dispatch_notes enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on public.leads to service_role;
grant select, insert, update, delete on public.dispatch_manual_jobs to service_role;
grant select, insert, update, delete on public.dispatch_technicians to service_role;
grant select, insert, update, delete on public.dispatch_notes to service_role;
grant select, insert, update, delete on public.invoices to service_role;
grant select, insert, update, delete on public.invoice_items to service_role;
grant select, insert, delete on public.invoice_payments to service_role;
grant select, insert, delete on public.invoice_signatures to service_role;
grant select, insert, update, delete on public.invoice_checks to service_role;
grant select, insert, update, delete on public.warehouse_parts to service_role;
grant select, insert on public.lead_activity to service_role;
grant select, insert, update, delete on public.calls to service_role;
grant select, insert, update, delete on public.review_summary to service_role;
grant select, insert, update, delete on public.telegram_users to service_role;
grant select, insert, update, delete on public.telegram_bot_sessions to service_role;
grant select, insert, update, delete on public.admin_users to service_role;
