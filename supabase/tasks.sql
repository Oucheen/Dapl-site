begin;
create table if not exists public.work_items(
 id uuid primary key default gen_random_uuid(),
 owner_id text not null,
 personal boolean not null,
 revision integer not null default 1,
 data jsonb not null,
 series uuid,
 occurrence timestamp,
 unique(series,occurrence)
);
create index if not exists work_owner on public.work_items(personal,owner_id);
create table if not exists public.work_profiles(
 user_id text primary key, prefs jsonb not null default '{}', rights jsonb, department text default ''
);
create table if not exists public.work_files(
 id uuid primary key default gen_random_uuid(), item uuid not null references public.work_items on delete cascade,
 uploader text not null, body text not null
);
create index if not exists work_parent on public.work_files(item);
alter table public.work_items enable row level security;
alter table public.work_profiles enable row level security;
alter table public.work_files enable row level security;
revoke all on public.work_items,public.work_profiles,public.work_files from public,anon,authenticated;
grant select,insert,update,delete on public.work_items,public.work_profiles,public.work_files to service_role;

-- Commit file data only if the parent version is still current.
create or replace function public.work_upload(parent_id uuid,version_no int,payload jsonb,file_id uuid,actor text,content text)
returns setof public.work_items language plpgsql set search_path=public as $$
begin
 return query update work_items set revision=revision+1,data=payload
 where id=parent_id and revision=version_no returning *;
 if found then
 insert into work_files(id,item,uploader,body) values(file_id,parent_id,actor,content);
 end if;
end $$;
revoke all on function public.work_upload(uuid,int,jsonb,uuid,text,text) from public,anon,authenticated;
grant execute on function public.work_upload(uuid,int,jsonb,uuid,text,text) to service_role;

-- Update the current occurrence and template in one transaction.
create or replace function public.work_pair(item uuid,version_no int,payload jsonb,template_id uuid,template_version int,template_data jsonb)
returns setof public.work_items language plpgsql set search_path=public as $$
begin
 update work_items set revision=revision+1,data=template_data
 where id=template_id and revision=template_version;
 if not found then raise exception 'Template conflict'; end if;
 return query update work_items set revision=revision+1,data=payload
 where id=item and revision=version_no and series=template_id returning *;
 if not found then raise exception 'Occurrence conflict'; end if;
end $$;
revoke all on function public.work_pair(uuid,int,jsonb,uuid,int,jsonb) from public,anon,authenticated;
grant execute on function public.work_pair(uuid,int,jsonb,uuid,int,jsonb) to service_role;

create index if not exists work_assignment on public.work_items ((data->>'assignee'))
 where data->>'kind'='Task' and data->>'state'='Live';
create or replace function public.work_summary(actor text) returns jsonb language sql stable set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'personal',personal,'data',
   jsonb_build_object('status',data->>'status','title',data->>'title','due',data->>'due',
     'time',data->>'time','assignee',actor,'kind','Task','state','Live','repeat',jsonb_build_object('mode','Off')))), '[]')
 from work_items where (owner_id=actor or (not personal and data->>'visibility'<>'Private'))
   and data->>'assignee'=actor and data->>'kind'='Task' and data->>'state'='Live'
   and data#>>'{repeat,mode}'='Off' and data->>'status' not in ('Completed','Cancelled')
$$;
revoke all on function public.work_summary(text) from public,anon,authenticated;
grant execute on function public.work_summary(text) to service_role;

-- The server additionally checks team visibility before serializing any record.
create or replace function public.work_read(actor text,focus uuid default null) returns jsonb language sql stable set search_path=public as $$
 select jsonb_build_object('rows',coalesce((select jsonb_agg(w) from work_items w where (focus is null or id=focus) and (not personal or owner_id=actor)),'[]'),
 'profiles',coalesce((select jsonb_agg(case when user_id=actor then to_jsonb(p) else to_jsonb(p)-'prefs' end) from work_profiles p),'[]'))
$$;

create or replace function public.work_tick() returns void language plpgsql set search_path=public as $$
declare w work_items; d jsonb; r jsonb; t timestamp; localnow timestamp:=now() at time zone 'America/New_York';
 n int; stamp text; mode text; anchor timestamp; checks jsonb;
begin
 for w in select * from work_items where data->>'state'='Live' and data#>>'{repeat,mode}' <> 'Off'
 and data#>>'{repeat,paused}'='false' and (data#>>'{repeat,next}')::timestamp <=localnow for update skip locked loop
 d:=w.data; r:=d->'repeat'; t:=(r->>'next')::timestamp; anchor:=(r->>'start')::timestamp;
 mode:=r->>'mode'; n:=(r->>'interval')::int;
 select coalesce(jsonb_agg(c || '{"done":""}'),'[]') into checks from jsonb_array_elements(d->'checks') c;
 for i in 1..500 loop
 exit when t>localnow;
 if nullif(r->>'end','')::date<t::date then r:=r||'{"paused":true}'; exit; end if;
 if (case mode when 'Weekdays' then extract(isodow from t)<6 when 'Weekends' then extract(isodow from t)>5
 when 'Selected days' then (r->'days') ? extract(dow from t)::int::text
 when 'Last day' then extract(day from t+interval '1 day')=1
 when 'Custom' then (r->'dates') ? to_char(t,'YYYY-MM-DD') else true end) then
 stamp:=to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 insert into work_items(owner_id,personal,series,occurrence,data) values(w.owner_id,w.personal,w.id,t,
 (d-'template')||jsonb_build_object('repeat',r||'{"mode":"Off"}'::jsonb,'status','To Do','checks',checks,'comments','[]'::jsonb,'files','[]'::jsonb,
 'created',stamp,'updated',stamp,'start',t::date,'due',t::date,'time',to_char(t,'HH24:MI'),'remindAt','',
 'completed','','by','','history',jsonb_build_array(jsonb_build_object('at',stamp,'actor',w.owner_id,'event','Scheduled'))))
 on conflict(series,occurrence) do nothing;
 end if;
 t:=case mode when 'Hourly' then t+make_interval(hours=>n) when 'Every N days' then t+make_interval(days=>n)
 when 'Weekly' then t+interval '7 days' when 'Monthly' then date_trunc('month',t)+interval '1 month'+
 (least(extract(day from anchor),extract(day from date_trunc('month',t)+interval '2 months - 1 day'))::int-1)*interval '1 day'+t::time
 else t+interval '1 day' end;
 end loop;
 update work_items set data=jsonb_set(d,'{repeat}',r||jsonb_build_object('next',to_char(t,'YYYY-MM-DD"T"HH24:MI'))),revision=revision+1 where id=w.id;
 end loop;
end $$;
revoke all on function public.work_read(text,uuid),public.work_tick() from public,anon,authenticated;
grant execute on function public.work_read(text,uuid),public.work_tick() to service_role;
do $$ begin
 if exists(select from pg_extension where extname='pg_cron') then
 perform cron.schedule('dapl-work','* * * * *','select public.work_tick()');
 end if;
end $$;
commit;
