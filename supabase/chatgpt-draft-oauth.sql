begin;
create table if not exists public.chatgpt_draft_oauth_codes (
  code_hash text primary key,
  code_challenge text not null,
  user_id text not null,
  expires_at timestamptz not null
);
create index if not exists chatgpt_draft_oauth_codes_expiry
  on public.chatgpt_draft_oauth_codes (expires_at);
alter table public.chatgpt_draft_oauth_codes enable row level security;
revoke all on public.chatgpt_draft_oauth_codes from anon, authenticated;
grant select, insert, delete on public.chatgpt_draft_oauth_codes to service_role;
commit;
