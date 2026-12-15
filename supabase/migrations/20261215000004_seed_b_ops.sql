-- ---------------------------------------------------------------- practitioners (fixtures)
insert into practitioners (full_name, registration_body, registration_no, registration_verified_at, specialties)
select 'Dr. Fixture ' || f.name_en || ' Lead', 'State Medical Council (fixture)', 'FIXT-' || left(md5(f.id::text), 8), now() - interval '30 days', array['general medicine']
from facilities f;
insert into facility_practitioners (facility_id, practitioner_id)
select f.id, p.id from facilities f join practitioners p on p.registration_no = 'FIXT-' || left(md5(f.id::text), 8);

-- ---------------------------------------------------------------- verifications + evidence
insert into verifications (facility_id, target_tier, status, decided_at, expires_at)
select f.id, f.tier, 'approved', f.last_verified_at, f.verified_until
from facilities f where f.tier >= 1;

-- Tier 1 evidence: registry_check + licence_doc
insert into verification_evidence (verification_id, type, note, collected_at)
select v.id, e.t::evidence_type, 'pilot fixture evidence', v.decided_at - interval '7 days'
from verifications v
cross join (values ('registry_check'),('licence_doc')) e(t);

-- Tier 2+ evidence: phone_confirm, language_test day, language_test night, site_visit, rate_board_photo
insert into verification_evidence (verification_id, type, note, collected_at)
select v.id, e.t::evidence_type, 'pilot fixture evidence', v.decided_at - interval '5 days'
from verifications v
cross join (values ('phone_confirm'),('language_test'),('site_visit'),('rate_board_photo')) e(t)
where v.target_tier >= 2;

insert into verification_evidence (verification_id, type, note, collected_at)
select v.id, 'language_test', 'night-slot language call (pilot fixture)', v.decided_at - interval '4 days'
from verifications v
where v.target_tier >= 2;

-- ---------------------------------------------------------------- rate cards (live v1)
insert into rate_card_versions (facility_id, version, status, decided_at)
select f.id, 1, 'live', now() - interval '28 days'
from facilities f;

-- pricing model: city base × facility kind × jitter baked deterministically
with base(code, inr) as (values
  ('CONSULT_GP',500),('CONSULT_SPECIALIST',900),('ER_VISIT_BASIC',1500),('HOME_VISIT',2500),
  ('XRAY_CHEST',700),('XRAY_LIMB',600),('ECG',450),('USG_ABDOMEN',1800),
  ('LAB_CBC',350),('LAB_MALARIA_DENGUE_PANEL',900),('IV_FLUIDS_SESSION',1200),
  ('MINOR_SUTURE',1500),('DENTAL_EMERGENCY_CONSULT',800)),
cityf(slug, m) as (values ('goa',1.15),('jaipur',0.90),('delhi',1.10)),
offered(kind, code) as (values
  ('clinic','CONSULT_GP'),('clinic','HOME_VISIT'),('clinic','ECG'),('clinic','LAB_CBC'),
  ('clinic','LAB_MALARIA_DENGUE_PANEL'),('clinic','IV_FLUIDS_SESSION'),('clinic','MINOR_SUTURE'),('clinic','CONSULT_SPECIALIST'),
  ('hospital','CONSULT_GP'),('hospital','CONSULT_SPECIALIST'),('hospital','ER_VISIT_BASIC'),('hospital','XRAY_CHEST'),
  ('hospital','XRAY_LIMB'),('hospital','ECG'),('hospital','USG_ABDOMEN'),('hospital','LAB_CBC'),
  ('hospital','LAB_MALARIA_DENGUE_PANEL'),('hospital','IV_FLUIDS_SESSION'),('hospital','MINOR_SUTURE'),
  ('dental','DENTAL_EMERGENCY_CONSULT'),('dental','XRAY_LIMB'),('dental','CONSULT_GP')
),
kindmap(fid, kind) as (
  select f.id, case when f.type = 'hospital' then 'hospital' when f.type = 'dental' then 'dental' else 'clinic' end
  from facilities f
)
insert into rate_card_items (version_id, service_id, price_paise, inclusions, patient_type)
select
  rcv.id,
  s.id,
  round(b.inr * cf.m *
        case km.kind when 'clinic' then 0.65 when 'dental' then 0.80 else 1.00 end *
        (0.92 + (abs(hashtext(f.id::text || s.code)) % 17) / 100.0) * 100)::bigint,
  'Consultation + standard consumables (pilot fixture rate card)',
  'all'
from facilities f
join cities c on c.id = f.city_id
join cityf cf on cf.slug = c.slug
join kindmap km on km.fid = f.id
join offered o on o.kind = km.kind
join base b on b.code = o.code
join services s on s.code = o.code
join rate_card_versions rcv on rcv.facility_id = f.id and rcv.version = 1;

-- ---------------------------------------------------------------- price observations (approved bills → bands)
-- Each facility's own live price generates 1-3 observations with small jitter, so the
-- p25–p75 band has real spread. n>=5 → High, 2-4 → Medium, 1 → Low (§F-04).
insert into price_observations (facility_id, service_id, price_paise, patient_type, observed_at, status)
select
  p.facility_id, s.id,
  round(p.price_paise * (1 + ((g.i - 2) * 0.045))),
  'all',
  now() - (g.i * 9 + (abs(hashtext(p.facility_id::text)) % 30)) * interval '1 day',
  'approved'
from public_live_prices p
join services s on s.code = p.service_code
cross join lateral generate_series(1, case
   when p.service_code in ('CONSULT_GP','ER_VISIT_BASIC') then 3
   when p.service_code in ('LAB_CBC','ECG','CONSULT_SPECIALIST') then 2
   else 1 end) g(i);

-- ---------------------------------------------------------------- price bands (what the nightly job would compute)
insert into price_bands (city_id, service_id, patient_type, p25_paise, p75_paise, n, confidence, computed_at)
select
  f.city_id,
  po.service_id,
  'all',
  round(percentile_cont(0.25) within group (order by po.price_paise))::bigint,
  round(percentile_cont(0.75) within group (order by po.price_paise))::bigint,
  count(*)::int,
  case when count(*) >= 5 then 'high' when count(*) >= 2 then 'medium' else 'low' end::confidence_level,
  now()
from price_observations po
join facilities f on f.id = po.facility_id
where po.status = 'approved' and po.observed_at > now() - interval '12 months'
group by f.city_id, po.service_id;

-- ---------------------------------------------------------------- insurers accepted (confirmed by phone for tier 2+)
with pick as (
  select f.id as fid, i.id as iid,
         row_number() over (partition by f.id order by hashtext(f.id::text || i.name) ) rn
  from facilities f cross join insurers i
)
insert into provider_insurers (facility_id, insurer_id, status, confirmed_at)
select fid, iid,
       case when (hashtext(fid::text || iid::text) % 2) = 0 then 'confirmed' else 'declared' end::insurer_link_status,
       case when (hashtext(fid::text || iid::text) % 2) = 0 then now() - interval '15 days' end
from pick where rn <= 4;

-- ---------------------------------------------------------------- partners (hotel fixtures)
insert into partners (slug, name, type, city_id, geo, active)
select 'pilot-hotel-goa', 'Pilot Beach Resort (partner fixture)', 'hotel', id,
       st_setsrid(st_makepoint(73.7558, 15.5420), 4326)::geography, true
from cities where slug = 'goa';
insert into partners (slug, name, type, city_id, geo, active)
select 'pilot-hotel-jaipur', 'Pilot Heritage Haveli (partner fixture)', 'hotel', id,
       st_setsrid(st_makepoint(75.7900, 26.9150), 4326)::geography, true
from cities where slug = 'jaipur';
insert into partners (slug, name, type, city_id, geo, active)
select 'pilot-hotel-delhi', 'Pilot Aerocity Suites (partner fixture)', 'hotel', id,
       st_setsrid(st_makepoint(77.1200, 28.5530), 4326)::geography, true
from cities where slug = 'delhi';

-- ---------------------------------------------------------------- staff (pilot fixtures)
insert into staff_users (email, display_name, role, active) values
 ('coordinator@carecompass.pilot','Kavita (coordinator)','coordinator',true),
 ('coordinator2@carecompass.pilot','Rohan (coordinator)','coordinator',true),
 ('verifier@carecompass.pilot','Meera (verifier)','verifier',true),
 ('admin@carecompass.pilot','Ops admin','admin',true);

-- ---------------------------------------------------------------- demo cases (so the ops board has signal on day 1)
with fac as (
  select f.id, f.city_id from facilities f where f.name_en = 'Mandovi Multispeciality Hospital'
), c1 as (
  insert into cases (city_id, channel, need, language, location, status, facility_id, assigned_to, created_at, updated_at)
  select fac.city_id, 'web', 'gp', 'en',
         st_setsrid(st_makepoint(73.7553, 15.5439), 4326)::geography,
         'PROVIDER_CONFIRMED', fac.id,
         (select id from staff_users where email = 'coordinator@carecompass.pilot'),
         now() - interval '42 minutes', now() - interval '18 minutes'
  from fac returning id
)
insert into case_events (case_id, type, actor_type, payload, created_at)
select c1.id, e.type, e.actor::actor_type,
       e.payload::jsonb,
       now() - e.ago
from c1
cross join (values
  ('CASE_CREATED', 'traveler', '{}', interval '42 minutes'),
  ('COORDINATOR_ACCEPTED', 'staff', '{"coordinator":"Kavita"}', interval '40 minutes'),
  ('PROVIDER_MATCHED', 'staff', '{"facility":"Mandovi Multispeciality Hospital"}', interval '25 minutes'),
  ('PROVIDER_CONFIRMED', 'staff', '{"note":"Confirmed by phone; English-speaking doctor on duty until 06:00"}', interval '18 minutes')
) e(type, actor, payload, ago);

with fac as (
  select f.id, f.city_id from facilities f where f.name_en = 'Pink City Multispeciality Hospital'
), c2 as (
  insert into cases (city_id, channel, need, language, location, status, facility_id, assigned_to, created_at, updated_at)
  select fac.city_id, 'web', 'er', 'ta',
         st_setsrid(st_makepoint(75.7873, 26.9124), 4326)::geography,
         'ARRIVED', fac.id,
         (select id from staff_users where email = 'coordinator2@carecompass.pilot'),
         now() - interval '3 hours', now() - interval '2 hours'
  from fac returning id
)
insert into case_events (case_id, type, actor_type, payload, created_at)
select c2.id, e.type, e.actor::actor_type, e.payload::jsonb, now() - e.ago
from c2
cross join (values
  ('CASE_CREATED', 'traveler', '{}', interval '3 hours'),
  ('COORDINATOR_ACCEPTED', 'staff', '{"coordinator":"Rohan"}', interval '3 hours'),
  ('PROVIDER_MATCHED', 'staff', '{"facility":"Pink City Multispeciality Hospital"}', interval '2 hours 50 minutes'),
  ('PROVIDER_CONFIRMED', 'staff', '{"note":"Tamil-speaking duty doctor confirmed"}', interval '2 hours 40 minutes'),
  ('EN_ROUTE', 'traveler', '{}', interval '2 hours 20 minutes'),
  ('ARRIVED', 'traveler', '{}', interval '2 hours')
) e(type, actor, payload, ago);

with fac as (
  select f.id, f.city_id from facilities f where f.name_en = 'Yamuna View Hospital'
)
insert into cases (city_id, channel, need, language, location, status, facility_id, created_at, updated_at)
select fac.city_id, 'web', 'pediatric', 'en',
       st_setsrid(st_makepoint(77.2167, 28.6315), 4326)::geography,
       'NEW', null,
       now() - interval '3 minutes', now() - interval '3 minutes'
from fac;

insert into case_events (case_id, type, actor_type, payload, created_at)
select id, 'CASE_CREATED', 'traveler', '{}'::jsonb, created_at
from cases where status = 'NEW';

-- out-of-band: one case flagged for language barrier (for the ops board filter demo)
with fac as (select f.id, f.city_id from facilities f where f.name_en = 'Aerocity Medical Point')
insert into cases (city_id, channel, need, language, status, facility_id, created_at, updated_at)
select fac.city_id, 'web', 'dental', 'ru', 'TRIAGED', fac.id, now() - interval '11 minutes', now() - interval '6 minutes'
from fac;

insert into case_events (case_id, type, actor_type, payload, created_at)
select id, 'CASE_CREATED', 'traveler', '{"note":"Language barrier flagged: ru"}', created_at
from cases where language = 'ru';

-- done
