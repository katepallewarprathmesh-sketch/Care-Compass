-- Scale wave 1: search prefilter, partial indexes, case claim/release
-- 1. search_facilities: push distance filtering down to the index (bbox + ST_DWithin)
--    instead of computing st_distance over every live facility. Optional city scope.
-- 2. Partial indexes for the two hottest access paths.
-- 3. Claim / release RPCs so two coordinators cannot hold the same case.
-- Additive only: old named-arg calls keep working (new args have defaults).

-- ------------------------------------------------------------------ 1. search
drop function if exists search_facilities(double precision, double precision, case_need, character, boolean, integer, timestamptz, integer, boolean);

create function search_facilities(
  p_lat double precision,
  p_lng double precision,
  p_need case_need default 'other',
  p_lang char(2) default 'en',
  p_open_now bool default true,
  p_max_minutes int default 20,
  p_now timestamptz default now(),
  p_limit int default 20,
  p_include_unverified bool default false,
  p_city_id uuid default null
) returns table (
  id uuid, name_en text, name_local text, type facility_type, address_en text,
  phone_public text, er_24x7 bool, tier smallint, verified_until timestamptz,
  distance_km double precision, travel_min double precision,
  lang_confirmed_now bool, open_now bool, pay_methods text[]
) language plpgsql stable as $$
declare
  -- 2.2 min/km heuristic (§7.5) until a route vendor is wired; radius gets a 15% safety margin
  -- so the heuristic boundary can never exclude a facility the old code would have returned.
  v_meters double precision := (greatest(p_max_minutes, 0) / 2.2) * 1000.0 * 1.15 + 50;
  v_origin geography := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
  v_box geometry := st_envelope(st_buffer(st_setsrid(st_makepoint(p_lng, p_lat), 4326), v_meters / 111320.0 * 1.2));
  v_dow smallint := extract(dow from (p_now at time zone 'Asia/Kolkata'))::smallint;
  v_slot text := case
                   when extract(hour from (p_now at time zone 'Asia/Kolkata')) between 6 and 13 then 'morning'
                   when extract(hour from (p_now at time zone 'Asia/Kolkata')) between 14 and 21 then 'evening'
                   else 'night' end;
  v_hhmm text := to_char(p_now at time zone 'Asia/Kolkata', 'HH24:MI');
  v_dowkey text := (array['sun','mon','tue','wed','thu','fri','sat'])[v_dow + 1];
begin
  return query
  with cand as (
    select f.*, st_distance(f.geo, v_origin) / 1000.0 as distance_km
    from facilities f
    where f.status = 'live'
      and f.geo is not null
      and f.geo && v_box                       -- index-assisted bounding box (uses facilities_geo_gix)
      and st_dwithin(f.geo, v_origin, v_meters) -- exact geodesic cutoff
      and (p_city_id is null or f.city_id = p_city_id)
      and (p_include_unverified or (f.tier >= 1 and (f.verified_until is null or f.verified_until > p_now)))
  ),
  enriched as (
    select
      c.*,
      c.distance_km * 2.2 as travel_min,
      exists (
        select 1 from language_slots ls
        where ls.facility_id = c.id and ls.lang = p_lang
          and ls.dow = v_dow and ls.slot = v_slot
      ) as lang_confirmed_now,
      exists (
        select 1
        from jsonb_array_elements(coalesce(c.hours -> v_dowkey, '[]'::jsonb)) r
        where v_hhmm between r->>0 and r->>1
      ) as hours_cover_now
    from cand c
  )
  select
    e.id, e.name_en, e.name_local, e.type, e.address_en, e.phone_public, e.er_24x7,
    e.tier, e.verified_until, e.distance_km, e.travel_min,
    e.lang_confirmed_now,
    (e.er_24x7 or e.hours_cover_now) as open_now,
    e.pay_methods
  from enriched e
  where e.travel_min <= p_max_minutes
    and (
      not p_open_now
      or (p_need = 'er' and e.er_24x7)
      or (p_need <> 'er' and (e.er_24x7 or e.hours_cover_now))
    )
  order by e.tier desc, e.lang_confirmed_now desc, e.travel_min asc
  limit least(greatest(p_limit, 1), 50);
end $$;

grant execute on function search_facilities(
  double precision, double precision, case_need, char, bool, int, timestamptz, int, bool, uuid
) to anon, authenticated;

-- ------------------------------------------------------------------ 2. indexes
-- Hottest path: live facilities ordered by city + tier.
create index if not exists facilities_live_tier_idx
  on facilities (city_id, tier desc)
  where status = 'live';

-- Partial index so the verified-until sweep only touches live, verified rows.
create index if not exists facilities_verified_live_idx
  on facilities (verified_until)
  where status = 'live' and tier >= 1;

-- Ops board: active (non-terminal) cases by recency; closed history stays out of the index.
create index if not exists cases_active_created_idx
  on cases (created_at desc)
  where status not in ('CLOSED', 'ABANDONED');

-- ------------------------------------------------------------------ 3. claim / release
-- Optimistic claim: only succeeds if the case is still unassigned (or already mine).
create or replace function claim_case(p_case_id uuid, p_staff_id uuid)
returns cases
language plpgsql volatile as $$
declare
  v_row cases;
begin
  update cases
     set assigned_to = coalesce(assigned_to, p_staff_id),
         updated_at = now()
   where id = p_case_id
     and status not in ('CLOSED', 'ABANDONED')
     and (assigned_to is null or assigned_to = p_staff_id)
  returning * into v_row;
  if v_row.id is null then
    -- Either gone/closes, or someone else holds it. Re-read for the caller.
    select * into v_row from cases where id = p_case_id;
    if v_row.id is null then
      raise exception 'Case not found';
    end if;
    if v_row.assigned_to is distinct from p_staff_id then
      raise exception 'ALREADY_CLAIMED';
    end if;
  end if;
  return v_row;
end $$;

create or replace function release_case(p_case_id uuid, p_staff_id uuid)
returns cases
language plpgsql volatile as $$
declare
  v_row cases;
begin
  update cases
     set assigned_to = null,
         updated_at = now()
   where id = p_case_id
     and assigned_to = p_staff_id;
  select * into v_row from cases where id = p_case_id;
  return v_row;
end $$;

grant execute on function claim_case(uuid, uuid) to authenticated, service_role;
grant execute on function release_case(uuid, uuid) to authenticated, service_role;
