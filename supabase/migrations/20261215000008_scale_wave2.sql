-- Scale wave 2: retention (controlled purge), SLA flagging, queued band recompute,
-- public-view grant hardening, and the public_cities view recorded as a migration.
-- Additive and idempotent-ish; safe to run on the live DB.

-- ------------------------------------------------------------------ 0. public_cities (was ad-hoc)
create or replace view public_cities as
  select id, slug, name, state, emergency_numbers, active,
         st_y(geo::geometry) as lat, st_x(geo::geometry) as lng
  from cities where active;

-- ------------------------------------------------------------------ 1. grants hardening
-- Views are read-only by design. anon/authenticated only ever need SELECT on them.
revoke all on public_cities, public_evidence, public_facilities, public_language_slots,
  public_live_prices, public_price_bands, public_provider_insurers from anon, authenticated;
grant select on public_cities, public_evidence, public_facilities, public_language_slots,
  public_live_prices, public_price_bands, public_provider_insurers to anon, authenticated;

-- ------------------------------------------------------------------ 2. retention: controlled purge (R-3 option B)
-- case_events is append-only via cc_forbid_mutation(). Purge needs a documented,
-- narrow exception: a session setting that only the purge function sets.
create or replace function cc_forbid_mutation() returns trigger language plpgsql as $$
begin
  -- Narrow exception: only the retention job's transaction, only case_events (cascade delete of a purged case).
  if current_setting('cc.purge', true) = 'on' and tg_table_name = 'case_events' then
    return coalesce(old, new);
  end if;
  raise exception 'append-only table: % cannot be %', tg_table_name, tg_op;
end $$;

-- Purge hook: only the retention job sets cc.purge=on for its transaction.
create or replace function purge_expired_cases(p_limit int default 500)
returns int
language plpgsql volatile as $$
declare
  v_ids uuid[];
  v_n int;
begin
  perform set_config('cc.purge', 'on', true);
  select array_agg(id) into v_ids from (
    select id from cases
    where purge_after < now() and status in ('CLOSED', 'ABANDONED')
    order by purge_after
    limit greatest(p_limit, 1)
  ) s;
  if v_ids is null then
    perform set_config('cc.purge', 'off', true);
    return 0;
  end if;
  delete from cases where id = any(v_ids);
  v_n := array_length(v_ids, 1);
  perform set_config('cc.purge', 'off', true);
  insert into audit_logs (actor_type, action, entity, entity_id, after)
  values ('system', 'retention.purge_cases', 'cases', null, jsonb_build_object('count', v_n));
  return v_n;
end $$;

-- PII redaction for cases past purge_after that are still open (they should not be):
create or replace function redact_expired_contacts(p_limit int default 500)
returns int
language plpgsql volatile as $$
declare v_n int;
begin
  update cases
     set contact_encrypted = null
   where id in (
     select id from cases where purge_after < now() and contact_encrypted is not null
     order by purge_after limit greatest(p_limit, 1)
   );
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ------------------------------------------------------------------ 3. SLA flagging (120 s first response)
create or replace function flag_sla_breaches()
returns int
language plpgsql volatile as $$
declare v_n int;
begin
  update cases
     set sla_breached = true, updated_at = now()
   where sla_breached = false
     and status = 'NEW'
     and created_at < now() - interval '120 seconds';
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ------------------------------------------------------------------ 4. queued band recompute (debounced 5 min)
create table if not exists band_recompute_queue (
  city_id uuid not null references cities(id),
  service_id uuid not null references services(id),
  queued_at timestamptz not null default now(),
  primary key (city_id, service_id)
);
alter table band_recompute_queue enable row level security;
revoke all on band_recompute_queue from anon, authenticated;
grant select, insert, update, delete on band_recompute_queue to service_role;

create or replace function enqueue_band_recompute(p_city_id uuid, p_service_id uuid)
returns void language sql as $$
  insert into band_recompute_queue (city_id, service_id, queued_at)
  values (p_city_id, p_service_id, now())
  on conflict (city_id, service_id) do update set queued_at = now();
$$;

create or replace function drain_band_recompute_queue()
returns int
language plpgsql volatile as $$
declare r record; v_n int := 0;
begin
  for r in select city_id, service_id from band_recompute_queue where queued_at < now() - interval '5 minutes' limit 200 loop
    perform recompute_band(r.city_id, r.service_id);
    delete from band_recompute_queue where city_id = r.city_id and service_id = r.service_id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ------------------------------------------------------------------ 5. scheduled jobs (pg_cron)
select cron.schedule('cc_flag_sla', '*/1 * * * *', $$select flag_sla_breaches()$$);
select cron.schedule('cc_drain_band_queue', '*/5 * * * *', $$select drain_band_recompute_queue()$$);
select cron.schedule('cc_retention_purge', '30 20 * * *', $$select purge_expired_cases(500)$$);
select cron.schedule('cc_retention_redact', '0 21 * * *', $$select redact_expired_contacts(500)$$);
