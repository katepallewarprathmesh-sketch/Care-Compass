-- 000011 lockdown: close the PostgREST surface for anon/authenticated, strip the
-- implicit PUBLIC execute grants, and fix default privileges so future objects do
-- not re-create the same exposure.
--
-- Context: the web app talks to Postgres only from the Next.js server with the
-- service-role key (web/src/lib/supabase-admin.ts). The browser never calls
-- PostgREST directly, so anon/authenticated need no USAGE on schema public.
--
-- Audit evidence this fixes:
--  * PostGIS spatial_ref_sys (owner supabase_admin, RLS off) was INSERT/DELETE-able
--    with the public anon key. A table-level REVOKE by postgres is a silent no-op
--    for objects owned by another role, so the schema-level USAGE revoke is the
--    control that actually closes every anon entry point at once (tables, views,
--    functions, extension objects).
--  * All 16 app functions in public had EXECUTE granted to PUBLIC + anon + authenticated
--    through Supabase's default privileges. They only failed because table RLS
--    blocked the underlying reads: one careless GRANT away from a breach.
--  * Default privileges for role postgres in schema public auto-granted
--    anon/authenticated full privileges on every new table/sequence/function.

-- 1) Schema-level: remove USAGE on public from PUBLIC, anon and authenticated.
revoke usage on schema public from public, anon, authenticated;

-- 2) The read-only convenience views drop their anon/authenticated SELECT too, so a
--    future schema-usage grant cannot silently re-open them.
revoke all on table public_cities, public_evidence, public_facilities,
  public_language_slots, public_live_prices, public_price_bands,
  public_provider_insurers
from anon, authenticated;

-- 3) Function EXECUTE: strip the implicit PUBLIC grant and the anon/authenticated
--    grants on every postgres-owned function in public; keep service_role able to call them.
do $do$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and pg_get_userbyid(p.proowner) = 'postgres'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end
$do$;

-- 4) Default privileges: stop future objects created by postgres in schema public
--    from auto-granting to anon/authenticated/PUBLIC (root cause of #3).
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, public;
