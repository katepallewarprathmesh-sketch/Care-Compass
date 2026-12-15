-- Publishing a city is DATA, not a deploy. Adding a city = one call + verified facilities.
--   select publish_city('pune', 'Pune', 'Maharashtra', 18.5204, 73.8567);
-- The city only becomes visible on the home screen once active = true, which should be
-- flipped only after at least one facility there has passed verification (preflight below).

create or replace function publish_city(
  p_slug text, p_name text, p_state text, p_lat double precision, p_lng double precision
) returns uuid
language plpgsql volatile as $$
declare v_id uuid;
begin
  insert into cities (slug, name, state, emergency_numbers, active, geo)
  values (
    p_slug, p_name, p_state,
    jsonb_build_object('unified', '112', 'ambulance', '108'),
    false,
    st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography
  )
  on conflict (slug) do update
    set name = excluded.name, state = excluded.state, geo = excluded.geo, updated_at = now()
  returning id into v_id;
  return v_id;
end $$;

-- Activate a city only once supply exists: at least p_min_facilities live tier>=1 facilities.
create or replace function activate_city(p_slug text, p_min_facilities int default 1)
returns boolean
language plpgsql volatile as $$
declare v_id uuid; v_n int;
begin
  select id into v_id from cities where slug = p_slug;
  if v_id is null then raise exception 'unknown city: %', p_slug; end if;
  select count(*) into v_n from facilities
   where city_id = v_id and status = 'live' and tier >= 1;
  if v_n < greatest(p_min_facilities, 1) then
    raise exception 'city % has % verified live facilities (need %)', p_slug, v_n, greatest(p_min_facilities, 1);
  end if;
  update cities set active = true, updated_at = now() where id = v_id;
  return true;
end $$;

grant execute on function publish_city(text, text, text, double precision, double precision) to service_role;
grant execute on function activate_city(text, int) to service_role;
