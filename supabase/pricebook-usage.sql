create table if not exists public.pricebook_usage (
  id text primary key,
  created_at timestamptz not null default now(),
  stage text not null check (stage in ('questions','search')),
  model text not null,
  searches integer not null,
  usd numeric(16,9)
);
create index if not exists pricebook_usage_date on public.pricebook_usage(created_at);
alter table public.pricebook_usage enable row level security;
revoke all on public.pricebook_usage from public, anon, authenticated;
grant select, insert on public.pricebook_usage to service_role;

create or replace function public.pricebook_totals() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with calendar as (select (now() at time zone 'America/New_York')::date as today)
  select jsonb_build_object(
    'today', coalesce(sum(usd) filter (where created_at >= today::timestamp at time zone 'America/New_York'),0),
    'month', coalesce(sum(usd),0),
    'missing', count(*) filter (where usd is null)
  ) from public.pricebook_usage cross join calendar
  where created_at >= date_trunc('month',today::timestamp) at time zone 'America/New_York';
$$;
revoke all on function public.pricebook_totals() from public, anon, authenticated;
grant execute on function public.pricebook_totals() to service_role;
