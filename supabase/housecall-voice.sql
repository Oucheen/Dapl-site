begin;

alter table public.admin_users
  add column if not exists can_review_call_intake boolean not null default false;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('housecall-voice', 'housecall-voice', false, 24000000,
  array['audio/mpeg','audio/mp4','audio/wav','audio/webm','audio/ogg'])
on conflict (id) do nothing;

create table if not exists public.housecall_voice_drafts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  revision uuid not null default gen_random_uuid(),
  created_by text not null,
  recording_name text not null,
  audio_type text not null,
  status text not null default 'uploaded'
    check (status in ('uploaded','review','sending','created')),
  transcript text,
  fields jsonb not null default '{}'::jsonb,
  conflicts jsonb,
  approved_by text,
  booking_employee text,
  booking_date date,
  job_id text unique
);
create unique index if not exists housecall_voice_pending_booking
  on public.housecall_voice_drafts (booking_employee, booking_date)
  where status = 'sending';
alter table public.housecall_voice_drafts enable row level security;
revoke all on public.housecall_voice_drafts from anon, authenticated;
grant select, insert, update on public.housecall_voice_drafts to service_role;

commit;
