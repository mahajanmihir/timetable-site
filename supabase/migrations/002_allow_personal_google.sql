begin;

-- Keep verified Google identities and the existing owner-only policies.
create or replace function daybook_private.eligible() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join auth.identities i on i.user_id = u.id
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
      and i.provider = 'google' and lower(i.identity_data->>'email') = lower(u.email)
      and i.identity_data->>'email_verified' = 'true'
  );
$$;

-- The enabled hook retains its permissions and allows Google signups from any domain.
create or replace function public.daybook_before_signup(event jsonb) returns jsonb
language sql immutable set search_path = '' as $$
 select case when event->'user'->'app_metadata'->>'provider' = 'google'
 then '{}'::jsonb else '{"error":{"http_code":403,"message":"Sign in with a Google account."}}'::jsonb end
$$;

commit;
