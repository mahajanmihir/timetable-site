begin;
create schema if not exists daybook_private;
revoke all on schema daybook_private from public;
grant usage on schema daybook_private to authenticated;

-- Use Supabase's protected Google identity, never editable profile metadata.
create function daybook_private.eligible() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join auth.identities i on i.user_id = u.id
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
      and i.provider = 'google' and lower(i.identity_data->>'email') = lower(u.email)
      and i.identity_data->>'email_verified' = 'true'
      and lower(u.email) ~ '^[^@[:space:]]+@thapar[.]edu$'
  );
$$;
revoke all on function daybook_private.eligible() from public;
grant execute on function daybook_private.eligible() to authenticated;

create function public.daybook_before_signup(event jsonb) returns jsonb
language sql immutable set search_path = '' as $$
 select case when event->'user'->'app_metadata'->>'provider' = 'google'
 and lower(event->'user'->>'email') ~ '^[^@[:space:]]+@thapar[.]edu$'
 then '{}'::jsonb else '{"error":{"http_code":403,"message":"Use your Thapar Google account."}}'::jsonb end
$$;
revoke all on function public.daybook_before_signup(jsonb) from public, anon, authenticated;
grant execute on function public.daybook_before_signup(jsonb) to supabase_auth_admin;

create table public.daybook_calendar (day date primary key, reason text not null);
alter table public.daybook_calendar enable row level security;
revoke all on public.daybook_calendar from anon, authenticated;
grant select on public.daybook_calendar to authenticated;
create policy calendar_read on public.daybook_calendar for select to authenticated using (true);

create table public.daybook_records (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null, batch text not null, day date not null, start_time text not null
    check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  code text not null, kind text not null check(kind in ('Lecture','Tutorial','Practical')),
  extra boolean not null, status text check(status in ('Present','Absent','Proxy','Cancelled')),
  primary key(owner,id),
  check(extra or (status is not null and id = batch || '/' || day::text || '/' || start_time))
);
create table public.daybook_targets (
 owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 target integer not null check(target between 1 and 100)
);
alter table public.daybook_records enable row level security;
alter table public.daybook_targets enable row level security;
revoke all on public.daybook_records, public.daybook_targets from anon, authenticated;
grant select, insert, update, delete on public.daybook_records, public.daybook_targets to authenticated;
create policy own_records on public.daybook_records to authenticated
 using (owner = (select auth.uid()) and (select daybook_private.eligible()))
 with check (owner = (select auth.uid()) and (select daybook_private.eligible())
   and (status is null or day <= (now() at time zone 'Asia/Kolkata')::date)
   and (extra or not exists(select 1 from public.daybook_calendar c where c.day=daybook_records.day)));
create policy own_target on public.daybook_targets to authenticated
 using (owner = (select auth.uid()) and (select daybook_private.eligible()))
 with check (owner = (select auth.uid()) and (select daybook_private.eligible()));
commit;
