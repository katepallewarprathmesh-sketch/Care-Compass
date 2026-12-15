-- CareCompass — helper RPCs used by the Next.js server layer.

-- nearest active city to a point, by great-circle distance (km)
create or replace function nearest_city_km(p_lat double precision, p_lng double precision)
returns table (id uuid, km double precision)
language sql stable as $$
  select c.id,
         st_distance(c.geo, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) / 1000.0 as km
  from cities c
  where c.active
  order by st_distance(c.geo, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography)
  limit 1;
$$;
grant execute on function nearest_city_km to anon, authenticated;

-- partner pin
create or replace function partner_point(p_id uuid)
returns table (lat double precision, lng double precision)
language sql stable as $$
  select st_y(p.geo::geometry), st_x(p.geo::geometry) from partners p where p.id = p_id;
$$;
grant execute on function partner_point to anon, authenticated;

-- recompute one city×service band from approved observations (p25–p75, confidence per §F-04)
create or replace function recompute_band(p_city_id uuid, p_service_id uuid)
returns void
language plpgsql as $$
declare
  v_n int; v_p25 bigint; v_p75 bigint;
begin
  select count(*)::int,
         round(percentile_cont(0.25) within group (order by po.price_paise))::bigint,
         round(percentile_cont(0.75) within group (order by po.price_paise))::bigint
    into v_n, v_p25, v_p75
  from price_observations po
  join facilities f on f.id = po.facility_id
  where f.city_id = p_city_id and po.service_id = p_service_id
    and po.status = 'approved' and po.patient_type = 'all'
    and po.observed_at > now() - interval '12 months';

  if v_n >= 2 then
    insert into price_bands (city_id, service_id, patient_type, p25_paise, p75_paise, n, confidence, computed_at)
    values (p_city_id, p_service_id, 'all', v_p25, v_p75, v_n,
            (case when v_n >= 5 then 'high' else 'medium' end)::confidence_level, now())
    on conflict (city_id, service_id, patient_type)
    do update set p25_paise = excluded.p25_paise, p75_paise = excluded.p75_paise,
                  n = excluded.n, confidence = excluded.confidence, computed_at = excluded.computed_at;
  end if;
end $$;

-- Cities need a geo point for nearest-city lookup. Add a generated helper column via view.
alter table cities add column if not exists geo geography(Point,4326);
update cities set geo = st_setsrid(st_makepoint(
  case slug when 'goa' then 73.8278 when 'jaipur' then 75.7873 when 'delhi' then 77.2090 else 78.0 end,
  case slug when 'goa' then 15.4909 when 'jaipur' then 26.9124 when 'delhi' then 28.6139 else 20.0 end
), 4326)::geography where geo is null;

-- partner stats for F-11 partner view (counts only, no health data)
create or replace function partner_stats(p_partner_id uuid)
returns table (cases_opened bigint, median_response_minutes double precision)
language sql stable as $$
  select count(*) as cases_opened,
         percentile_cont(0.5) within group (
           order by extract(epoch from (
             (select min(ce.created_at) from case_events ce where ce.case_id = c.id and ce.type = 'COORDINATOR_ACCEPTED') - c.created_at
           )) / 60.0
         ) as median_response_minutes
  from cases c where c.partner_id = p_partner_id;
$$;
grant execute on function partner_stats to anon, authenticated;
