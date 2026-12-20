-- Run once in the SQL Editor of the dashboard Supabase project.
begin;
create schema if not exists ils_private;
revoke all on schema ils_private from public, anon, authenticated;
create table if not exists ils_private.dashboard_versions(
 revision integer primary key check(revision > 0),
 payload jsonb not null,
 saved_at timestamptz not null default now(),
 saved_by uuid not null
);
-- Empty by default. Membership grants read access to ALL financial data, including payroll.
create table if not exists ils_private.finance_readers(user_id uuid primary key references auth.users(id) on delete cascade);
alter table ils_private.dashboard_versions enable row level security;
alter table ils_private.finance_readers enable row level security;
revoke all on ils_private.dashboard_versions,ils_private.finance_readers from public,anon,authenticated;

create or replace function public.ils_dashboard_sync(
 expected integer default null, snapshot jsonb default null, restore_revision integer default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 who uuid := auth.uid();
 editor boolean;
 latest integer;
 result jsonb;
begin
 select encode(sha256(convert_to(lower(trim(u.email)), 'UTF8')), 'hex') =
 '19d42ae5ff6c6c040e7b68a4477df6d416e796c1c9aa78f413e2b600f50ea117'
 into editor from auth.users u
 where u.id=who and u.email_confirmed_at is not null and u.raw_app_meta_data->>'provider'='google'
 and exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google'
 and i.identity_data->>'email_verified'='true' and lower(i.identity_data->>'email')=lower(u.email));
 if editor is null or (not editor and not exists(select 1 from ils_private.finance_readers where user_id=who)) then
  raise insufficient_privilege;
 end if;
 if snapshot is not null or restore_revision is not null then
  if not editor then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(604219002);
  select coalesce(max(revision),0) into latest from ils_private.dashboard_versions;
  if expected is distinct from latest then raise exception 'revision_conflict'; end if;
  if restore_revision is not null then
   select payload into strict snapshot from ils_private.dashboard_versions where revision=restore_revision;
  end if;
  if jsonb_typeof(snapshot->'cost') is distinct from 'object' or jsonb_typeof(snapshot->'st') is distinct from 'array'
     or (snapshot->'cost'='{}'::jsonb and snapshot->'st'='[]'::jsonb)
     or octet_length(snapshot::text)>4000000 then raise exception 'invalid_snapshot'; end if;
  insert into ils_private.dashboard_versions(revision,payload,saved_by) values(latest+1,snapshot,who);
 end if;
 select jsonb_build_object('revision',revision,'payload',payload,'saved_at',saved_at)
 into result from ils_private.dashboard_versions order by revision desc limit 1;
 return coalesce(result,'{"revision":0}'::jsonb) || jsonb_build_object('editor',editor,'history',
 case when editor then (select jsonb_agg(jsonb_build_object('revision',revision,'saved_at',saved_at) order by revision desc)
 from ils_private.dashboard_versions) end);
end $$;
revoke all on function public.ils_dashboard_sync(integer,jsonb,integer) from public, anon, authenticated;
grant execute on function public.ils_dashboard_sync(integer,jsonb,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
