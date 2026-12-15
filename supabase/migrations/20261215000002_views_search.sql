-- CareCompass — anon-safe views + search_facilities (applied after schema)

-- ------------------------------------------------------------------ public views (anon-safe)
create or replace view public_facilities as
select
  f.id, f.city_id, c.slug as city_slug, c.name as city_name,
  f.name_en, f.name_local, f.type, f.address_en, f.address_local,
  st_y(f.geo::geometry) as lat, st_x(f.geo::geometry) as lng,
  f.phone_public, f.er_24x7, f.hours, f.pay_methods, f.accreditations,
  f.tier, f.verified_until, f.last_verified_at,
  (f.verified_until is not null and f.verified_until < now()) as verification_expired
from facilities f
join cities c on c.id = f.city_id
where f.status = 'live';

create or replace view public_language_slots as
select ls.facility_id, ls.lang, ls.dow, ls.slot, ls.verified_at
from language_slots ls
join facilities f on f.id = ls.facility_id
where f.status = 'live';

create or replace view public_live_prices as
select rcv.facility_id, s.code as service_code, s.name_en as service_name, s.category,
       s.unit, s.sort, rci.price_paise, rci.inclusions, rci.patient_type, rcv.version
from rate_card_items rci
join rate_card_versions rcv on rcv.id = rci.version_id and rcv.status = 'live'
join services s on s.id = rci.service_id
join facilities f on f.id = rcv.facility_id and f.status = 'live';

create or replace view public_evidence as
select f.id as facility_id, ve.type, ve.collected_at, ve.note
from verification_evidence ve
join verifications v on v.id = ve.verification_id
join facilities f on f.id = v.facility_id
where f.status = 'live';

create or replace view public_provider_insurers as
select pi.facility_id, i.name as insurer_name, i.type, pi.status
from provider_insurers pi
join insurers i on i.id = pi.insurer_id
join facilities f on f.id = pi.facility_id
where f.status = 'live';

create or replace view public_price_bands as
select pb.city_id, s.code as service_code, s.name_en as service_name,
       pb.patient_type, pb.p25_paise, pb.p75_paise, pb.n, pb.confidence, pb.computed_at
from price_bands pb
join services s on s.id = pb.service_id;

grant select on public_facilities, public_language_slots, public_live_prices,
  public_evidence, public_provider_insurers, public_price_bands to anon, authenticated;

-- ------------------------------------------------------------------ search function (§F-02)
-- Ranking: tier desc -> open & language staffed now -> travel minutes asc.
-- There is deliberately NO sponsored/paid input parameter and no rank column anywhere.
-- Language/hours resolution is done in IST (Asia/Kolkata) for the pilot cities.
create or replace function search_facilities(
  p_lat double precision,
  p_lng double precision,
  p_need case_need default 'other',
  p_lang char(2) default 'en',
  p_open_now bool default true,
  p_max_minutes int default 20,
  p_now timestamptz default now(),
  p_limit int default 20,
  p_include_unverified bool default false
) returns table (
  id uuid, name_en text, name_local text, type facility_type, address_en text,
  phone_public text, er_24x7 bool, tier smallint, verified_until timestamptz,
  distance_km double precision, travel_min double precision,
  lang_confirmed_now bool, open_now bool, pay_methods text[]
) language plpgsql stable as $$
declare
  v_local timestamp := p_now at time zone 'Asia/Kolkata';
  v_dow smallint := extract(dow from (p_now at time zone 'Asia/Kolkata'))::smallint;
  v_hour int := extract(hour from (p_now at time zone 'Asia/Kolkata'))::int;
  v_slot text := case
                   when extract(hour from (p_now at time zone 'Asia/Kolkata')) between 6 and 13 then 'morning'
                   when extract(hour from (p_now at time zone 'Asia/Kolkata')) between 14 and 21 then 'evening'
                   else 'night' end;
  v_hhmm text := to_char(p_now at time zone 'Asia/Kolkata', 'HH24:MI');
  v_dowkey text := (array['sun','mon','tue','wed','thu','fri','sat'])[v_dow + 1];
begin
  return query
  with origin as (
    select st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography as g
  ),
  cand as (
    select f.*, st_distance(f.geo, origin.g) / 1000.0 as distance_km
    from facilities f, origin
    where f.status = 'live'
      and (p_include_unverified or (f.tier >= 1 and (f.verified_until is null or f.verified_until > p_now)))
  ),
  enriched as (
    select
      c.*,
      c.distance_km * 2.2 as travel_min, -- 2.2 min/km heuristic (§7.5) until a route vendor is wired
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
      or (p_need = 'er' and e.er_24x7)          -- ER searches: 24x7 ER capability required
      or (p_need <> 'er' and (e.er_24x7 or e.hours_cover_now))
    )
  order by e.tier desc, e.lang_confirmed_now desc, e.travel_min asc
  limit least(greatest(p_limit, 1), 50);
end $$;

grant execute on function search_facilities to anon, authenticated;
