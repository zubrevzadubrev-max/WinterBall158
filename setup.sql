begin;
create schema if not exists winter;
revoke all on schema winter from public, anon, authenticated;
create table if not exists winter.admins(uid uuid primary key);
create table if not exists winter.tickets(id int generated always as identity primary key,code uuid unique default gen_random_uuid(),issued int default 0,used int default 0,copies int default 0,repeats int default 0);
create or replace function public.ball(action text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; n int;
begin
if not exists(select from winter.admins where uid=auth.uid()) then raise exception 'No access' using errcode='42501'; end if;
case action
when 'list' then
select coalesce(jsonb_agg(to_jsonb(t)-'code' order by id desc),'[]') into result from winter.tickets t;
return result;
when 'create' then
n:=(payload->>'count')::int;
if n between 1 and 500 then
insert into winter.tickets(code) select gen_random_uuid() from generate_series(1,n);
else raise exception 'Invalid count'; end if;
when 'qr' then
select to_jsonb(code) into strict result from winter.tickets where id=(payload->>'id')::int;
return result;
when 'copy','download' then
update winter.tickets set issued=1,copies=copies+(action='copy')::int where id=(payload->>'id')::int;
when 'scan' then
update winter.tickets set repeats=repeats+used,used=1,issued=1 where code::text=payload->>'code'
returning jsonb_build_object('id',id,'repeats',repeats) into result;
return result;
else raise exception 'Unknown action';
end case;
return 'true'::jsonb;
end $$;
revoke all on function public.ball(text,jsonb) from public,anon;
grant execute on function public.ball(text,jsonb) to authenticated;
commit;
