begin;

create or replace function public.reserve_housecall_voice_booking(
  draft_id uuid, draft_revision uuid, next_revision uuid, draft_fields jsonb,
  dispatcher_id text, visit_date date
)
returns setof public.housecall_voice_drafts
language plpgsql
set search_path = public
as $$
declare
  employee_ids text[];
  employee text;
begin
  select array_agg(distinct id order by id) into employee_ids
  from (
    select draft_fields->>'employeeId' as id
    union all
    select technician->>'employeeId'
    from jsonb_array_elements(coalesce(draft_fields->'additionalTechnicians', '[]')) as technician
  ) selected
  where id is not null and id <> '';

  foreach employee in array employee_ids loop
    perform pg_advisory_xact_lock(hashtextextended('dapl-housecall-voice:' || visit_date || ':' || employee, 0));
  end loop;

  if exists (
    select 1 from public.housecall_voice_drafts d
    where d.id <> draft_id and d.status = 'sending' and d.booking_date = visit_date
      and (d.booking_employee = any(employee_ids) or exists (
        select 1 from jsonb_array_elements(coalesce(d.fields->'additionalTechnicians', '[]')) as technician
        where technician->>'employeeId' = any(employee_ids)
      ))
  ) then
    raise unique_violation using message = 'A selected technician already has an unconfirmed booking.';
  end if;

  return query
    update public.housecall_voice_drafts d
    set status = 'sending', revision = next_revision, fields = draft_fields, approved_by = dispatcher_id,
        booking_employee = draft_fields->>'employeeId', booking_date = visit_date
    where d.id = draft_id and d.revision = draft_revision and d.status = 'review'
    returning d.*;
end;
$$;

revoke all on function public.reserve_housecall_voice_booking(uuid,uuid,uuid,jsonb,text,date) from public,anon,authenticated;
grant execute on function public.reserve_housecall_voice_booking(uuid,uuid,uuid,jsonb,text,date) to service_role;

commit;
