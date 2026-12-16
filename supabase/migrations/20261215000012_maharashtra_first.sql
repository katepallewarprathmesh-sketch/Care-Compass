-- 000012: Maharashtra-first rollout.
-- 1) cities.priority — lower = earlier in the rollout order (and in the app's city list)
-- 2) public_cities exposes priority (server-side only; anon access was revoked in 000011)
-- 3) Maharashtra cohort published + seeded with clearly-labelled FIXTURES (same pattern as 000003/000004)
-- 4) cities activated once verified fixtures exist (activate_city requires >= 2 live tier>=1 facilities)
--
-- NOTE: like the rest of the pilot catalogue, every facility/practitioner row below is a
-- SYNTHETIC FIXTURE (place-based invented names, +9190000004xx numbers). Replace via ops
-- onboarding (F-08/F-09) before any real user relies on it.

-- ------------------------------------------------------------------ 1. priority column + view
alter table cities add column if not exists priority int not null default 100;
create index if not exists cities_priority_idx on cities (priority, name);

create or replace view public_cities as
  select id, slug, name, state, emergency_numbers, active,
         st_y(geo::geometry) as lat, st_x(geo::geometry) as lng,
         priority
  from cities where active;

-- ------------------------------------------------------------------ 2. publish Maharashtra cities
select publish_city('pune',           'Pune',                     'Maharashtra', 18.5204, 73.8567);
select publish_city('mumbai',         'Mumbai',                   'Maharashtra', 19.0760, 72.8777);
select publish_city('nagpur',         'Nagpur',                   'Maharashtra', 21.1458, 79.0882);
select publish_city('nashik',         'Nashik',                   'Maharashtra', 19.9975, 73.7898);
select publish_city('thane',          'Thane',                    'Maharashtra', 19.2183, 72.9781);
select publish_city('sambhajinagar',  'Chhatrapati Sambhajinagar','Maharashtra', 19.8762, 75.3433);

update cities set priority = case slug
  when 'pune' then 10 when 'mumbai' then 11 when 'nagpur' then 12
  when 'nashik' then 13 when 'thane' then 14 when 'sambhajinagar' then 15
  when 'goa' then 200 when 'jaipur' then 210 when 'delhi' then 220
  else priority end
where slug in ('pune','mumbai','nagpur','nashik','thane','sambhajinagar','goa','jaipur','delhi');

update cities set emergency_numbers =
  '{"unified":"112","ambulance":"108","police":"112","women":"1091","medical_helpline":"104"}'::jsonb
where state = 'Maharashtra';

-- ------------------------------------------------------------------ 3. fixture facilities (Maharashtra)
with h as (
  select
    '{"mon":[["00:00","23:59"]],"tue":[["00:00","23:59"]],"wed":[["00:00","23:59"]],"thu":[["00:00","23:59"]],"fri":[["00:00","23:59"]],"sat":[["00:00","23:59"]],"sun":[["00:00","23:59"]]}'::jsonb as h24,
    '{"mon":[["09:00","21:00"]],"tue":[["09:00","21:00"]],"wed":[["09:00","21:00"]],"thu":[["09:00","21:00"]],"fri":[["09:00","21:00"]],"sat":[["09:00","21:00"]],"sun":[]}'::jsonb as hstd,
    '{"mon":[["10:00","23:30"]],"tue":[["10:00","23:30"]],"wed":[["10:00","23:30"]],"thu":[["10:00","23:30"]],"fri":[["10:00","23:30"]],"sat":[["10:00","23:30"]],"sun":[["10:00","23:30"]]}'::jsonb as hlate,
    '{"mon":[["08:00","20:00"]],"tue":[["08:00","20:00"]],"wed":[["08:00","20:00"]],"thu":[["08:00","20:00"]],"fri":[["08:00","20:00"]],"sat":[["08:00","20:00"]],"sun":[["08:00","14:00"]]}'::jsonb as hday
),
rows as (
  select * from (values
   -- ── PUNE
   ('pune','Deccan Multispeciality Hospital','डेक्कन मल्टिस्पेशालिटी रुग्णालय','hospital','FC Road, Shivajinagar, Pune 411005','एफसी रोड, शिवाजीनगर, पुणे',18.5236,73.8478,'+919000000401',true,'24h',3,true,array['cash','upi','card','foreign_card'],'hospital'),
   ('pune','Koregaon Park Care Clinic','कोरेगाव पार्क केअर क्लिनिक','clinic','Lane 7, Koregaon Park, Pune 411001','लेन ७, कोरेगाव पार्क, पुणे',18.5362,73.8939,'+919000000402',false,'std',2,true,array['cash','upi','card'],'clinic'),
   ('pune','Baner Family Clinic','बाणेर फॅमिली क्लिनिक','clinic','Baner Road, Baner, Pune 411045','बाणेर रोड, पुणे',18.5590,73.7868,'+919000000403',false,'late',2,true,array['cash','upi'],'clinic'),
   ('pune','Laxmi Road Dental Studio','लक्ष्मी रोड डेंटल स्टुडिओ','dental','Laxmi Road, Sadashiv Peth, Pune 411030','लक्ष्मी रोड, पुणे',18.5140,73.8560,'+919000000404',false,'std',2,true,array['cash','upi','card'],'dental'),
   ('pune','Hadapsar ER Hospital','हडपसर ईआर हॉस्पिटल','hospital','Solapur Road, Hadapsar, Pune 411028','सोलापूर रोड, हडपसर, पुणे',18.5089,73.9260,'+919000000405',true,'24h',2,true,array['cash','upi','card'],'hospital'),
   -- ── MUMBAI
   ('mumbai','Andheri Multispeciality Hospital','अंधेरी मल्टिस्पेशालिटी रुग्णालय','hospital','Andheri East, Mumbai 400069','अंधेरी पूर्व, मुंबई',19.1136,72.8697,'+919000000411',true,'24h',3,true,array['cash','upi','card','foreign_card'],'hospital'),
   ('mumbai','Bandra West Care Clinic','बांद्रा वेस्ट केअर क्लिनिक','clinic','Hill Road, Bandra West, Mumbai 400050','बांद्रा वेस्ट, मुंबई',19.0596,72.8295,'+919000000412',false,'std',2,true,array['cash','upi','card'],'clinic'),
   ('mumbai','Colaba Family Clinic','कुलाबा फॅमिली क्लिनिक','clinic','Colaba Causeway, Mumbai 400001','कुलाबा कॉजवे, मुंबई',18.9217,72.8347,'+919000000413',false,'late',2,true,array['cash','upi'],'clinic'),
   ('mumbai','Dadar Smile Dental','दादर स्माइल डेंटल','dental','Ranade Road, Dadar West, Mumbai 400028','दादर वेस्ट, मुंबई',19.0186,72.8443,'+919000000414',false,'std',2,true,array['cash','upi','card'],'dental'),
   ('mumbai','Powai ER Hospital','पवई ईआर हॉस्पिटल','hospital','Central Avenue, Hiranandani Powai, Mumbai 400076','हिरानंदानी पवई, मुंबई',19.1197,72.9051,'+919000000415',true,'24h',2,true,array['cash','upi','card'],'hospital'),
   -- ── NAGPUR
   ('nagpur','Orange City Multispeciality Hospital','ऑरेंज सिटी मल्टिस्पेशालिटी रुग्णालय','hospital','Wardha Road, Nagpur 440010','वर्धा रोड, नागपूर',21.1320,79.0700,'+919000000421',true,'24h',3,true,array['cash','upi','card','foreign_card'],'hospital'),
   ('nagpur','Dharampeth Care Clinic','धरमपेठ केअर क्लिनिक','clinic','West High Court Road, Dharampeth, Nagpur 440010','धरमपेठ, नागपूर',21.1380,79.0620,'+919000000422',false,'std',2,true,array['cash','upi','card'],'clinic'),
   ('nagpur','Sitabuldi Family Clinic','सीताबर्डी फॅमिली क्लिनिक','clinic','Sitabuldi Main Road, Nagpur 440012','सीताबर्डी मेन रोड, नागपूर',21.1460,79.0840,'+919000000423',false,'late',2,true,array['cash','upi'],'clinic'),
   ('nagpur','Sadar Dental Studio','सदर डेंटल स्टुडिओ','dental','Sadar, Nagpur 440001','सदर, नागपूर',21.1560,79.0790,'+919000000424',false,'std',2,true,array['cash','upi'],'dental'),
   -- ── NASHIK
   ('nashik','Gangapur Road Care Clinic','गंगापूर रोड केअर क्लिनिक','clinic','Gangapur Road, Nashik 422013','गंगापूर रोड, नाशिक',20.0050,73.7600,'+919000000431',false,'std',2,true,array['cash','upi','card'],'clinic'),
   ('nashik','Panchavati Multispeciality Hospital','पंचवटी मल्टिस्पेशालिटी रुग्णालय','hospital','Panchavati, Nashik 422003','पंचवटी, नाशिक',20.0170,73.8190,'+919000000432',true,'24h',2,true,array['cash','upi','card'],'hospital'),
   -- ── THANE
   ('thane','Ghodbunder Care Clinic','घोडबंदर केअर क्लिनिक','clinic','Ghodbunder Road, Thane West 400615','घोडबंदर रोड, ठाणे',19.2380,72.9770,'+919000000441',false,'std',2,true,array['cash','upi','card'],'clinic'),
   ('thane','Naupada Multispeciality Hospital','नौपाडा मल्टिस्पेशालिटी रुग्णालय','hospital','Naupada, Thane West 400602','नौपाडा, ठाणे',19.1900,72.9750,'+919000000442',true,'24h',2,true,array['cash','upi','card'],'hospital'),
   -- ── CHHATRAPATI SAMBHAJINAGAR
   ('sambhajinagar','Cidco Care Clinic','सिडको केअर क्लिनिक','clinic','CIDCO, Chhatrapati Sambhajinagar 431003','सिडको, छत्रपती संभाजीनगर',19.8850,75.3600,'+919000000451',false,'std',2,true,array['cash','upi','card'],'clinic'),
   ('sambhajinagar','Station Road Multispeciality Hospital','स्टेशन रोड मल्टिस्पेशालिटी रुग्णालय','hospital','Station Road, Chhatrapati Sambhajinagar 431005','स्टेशन रोड, छत्रपती संभाजीनगर',19.8770,75.3420,'+919000000452',true,'24h',2,true,array['cash','upi','card'],'hospital')
  ) as v(city_slug, name_en, name_local, ftype, addr_en, addr_local, lat, lng, phone, er, hours_key, tier, confirmed, pays, kind)
)
insert into facilities (city_id, name_en, name_local, type, address_en, address_local, geo, phone_public, er_24x7, hours, pay_methods, tier, verified_until, last_verified_at, status)
select
  c.id, r.name_en, r.name_local, r.ftype::facility_type, r.addr_en, r.addr_local,
  st_setsrid(st_makepoint(r.lng, r.lat), 4326)::geography,
  r.phone, r.er,
  case r.hours_key when '24h' then h.h24 when 'std' then h.hstd when 'late' then h.hlate else h.hday end,
  r.pays, r.tier::smallint,
  case when r.confirmed then now() + interval '150 days' else now() - interval '10 days' end,
  case when r.confirmed then now() - interval '30 days' else now() - interval '200 days' end,
  'live'
from rows r
join cities c on c.slug = r.city_slug
cross join h
where not exists (
  select 1 from facilities f where f.city_id = c.id and f.name_en = r.name_en
);

update facilities f set accreditations = '[{"body":"NABH","ref":"FIXTURE-NABH-0002","verified":true}]'::jsonb
from cities c
where c.id = f.city_id and c.state = 'Maharashtra' and f.type = 'hospital' and f.tier = 3;

-- ------------------------------------------------------------------ 4. language slots
-- English everywhere; Marathi everywhere (home state); Hindi tier>=2 all slots, tier 1 day+evening.
insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'en', d, s.slot, now() - interval '25 days'
from facilities f join cities c on c.id = f.city_id
cross join generate_series(0,6) d
cross join (values ('morning'),('evening'),('night')) s(slot)
where c.state = 'Maharashtra'
on conflict do nothing;

insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'mr', d, s.slot, now() - interval '20 days'
from facilities f join cities c on c.id = f.city_id
cross join generate_series(0,6) d
cross join (values ('morning'),('evening'),('night')) s(slot)
where c.state = 'Maharashtra'
on conflict do nothing;

insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'hi', d, s.slot, now() - interval '25 days'
from facilities f join cities c on c.id = f.city_id
cross join generate_series(0,6) d
cross join (values ('morning'),('evening'),('night')) s(slot)
where c.state = 'Maharashtra' and f.tier >= 2
on conflict do nothing;

insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'hi', d, s.slot, now() - interval '25 days'
from facilities f join cities c on c.id = f.city_id
cross join generate_series(0,6) d
cross join (values ('morning'),('evening')) s(slot)
where c.state = 'Maharashtra' and f.tier = 1
on conflict do nothing;

-- ------------------------------------------------------------------ 5. practitioners + verifications
insert into practitioners (full_name, registration_body, registration_no, registration_verified_at, specialties)
select 'Dr. Fixture ' || f.name_en || ' Lead', 'State Medical Council (fixture)', 'FIXT-' || left(md5(f.id::text), 8), now() - interval '30 days', array['general medicine']
from facilities f join cities c on c.id = f.city_id
where c.state = 'Maharashtra'
on conflict do nothing;

insert into facility_practitioners (facility_id, practitioner_id)
select f.id, p.id
from facilities f join cities c on c.id = f.city_id
join practitioners p on p.registration_no = 'FIXT-' || left(md5(f.id::text), 8)
where c.state = 'Maharashtra'
on conflict do nothing;

insert into verifications (facility_id, target_tier, status, decided_at, expires_at)
select f.id, f.tier, 'approved', f.last_verified_at, f.verified_until
from facilities f join cities c on c.id = f.city_id
where c.state = 'Maharashtra' and f.tier >= 1
  and not exists (select 1 from verifications v where v.facility_id = f.id);

insert into verification_evidence (verification_id, type, note, collected_at)
select v.id, e.t::evidence_type, 'pilot fixture evidence', v.decided_at - interval '7 days'
from verifications v
join facilities f on f.id = v.facility_id
join cities c on c.id = f.city_id
cross join (values ('registry_check'),('licence_doc')) e(t)
where c.state = 'Maharashtra'
  and not exists (select 1 from verification_evidence ve where ve.verification_id = v.id and ve.type = e.t::evidence_type);

insert into verification_evidence (verification_id, type, note, collected_at)
select v.id, e.t::evidence_type, 'pilot fixture evidence', v.decided_at - interval '5 days'
from verifications v
join facilities f on f.id = v.facility_id
join cities c on c.id = f.city_id
cross join (values ('phone_confirm'),('language_test'),('site_visit'),('rate_board_photo')) e(t)
where c.state = 'Maharashtra' and v.target_tier >= 2
  and not exists (select 1 from verification_evidence ve where ve.verification_id = v.id and ve.type = e.t::evidence_type);

-- ------------------------------------------------------------------ 6. rate cards (live v1)
insert into rate_card_versions (facility_id, version, status, decided_at)
select f.id, 1, 'live', now() - interval '28 days'
from facilities f join cities c on c.id = f.city_id
where c.state = 'Maharashtra'
on conflict do nothing;

with base(code, inr) as (values
  ('CONSULT_GP',500),('CONSULT_SPECIALIST',900),('ER_VISIT_BASIC',1500),('HOME_VISIT',2500),
  ('XRAY_CHEST',700),('XRAY_LIMB',600),('ECG',450),('USG_ABDOMEN',1800),
  ('LAB_CBC',350),('LAB_MALARIA_DENGUE_PANEL',900),('IV_FLUIDS_SESSION',1200),
  ('MINOR_SUTURE',1500),('DENTAL_EMERGENCY_CONSULT',800)),
cityf(slug, m) as (values ('pune',1.00),('mumbai',1.25),('nagpur',0.85),('nashik',0.85),('thane',1.15),('sambhajinagar',0.85)),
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
  from facilities f join cities c on c.id = f.city_id
  where c.state = 'Maharashtra'
)
insert into rate_card_items (version_id, service_id, price_paise, inclusions, patient_type)
select
  rcv.id, s.id,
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
join rate_card_versions rcv on rcv.facility_id = f.id and rcv.version = 1
where c.state = 'Maharashtra'
  and not exists (
    select 1 from rate_card_items rci where rci.version_id = rcv.id and rci.service_id = s.id
  );

-- ------------------------------------------------------------------ 7. observations → bands
insert into price_observations (facility_id, service_id, price_paise, patient_type, observed_at, status)
select
  p.facility_id, s.id,
  round(p.price_paise * (1 + ((g.i - 2) * 0.045))),
  'all',
  now() - (g.i * 9 + (abs(hashtext(p.facility_id::text)) % 30)) * interval '1 day',
  'approved'
from public_live_prices p
join facilities f on f.id = p.facility_id
join cities c on c.id = f.city_id
join services s on s.code = p.service_code
cross join lateral generate_series(1, case
   when p.service_code in ('CONSULT_GP','ER_VISIT_BASIC') then 3
   when p.service_code in ('LAB_CBC','ECG','CONSULT_SPECIALIST') then 2
   else 1 end) g(i)
where c.state = 'Maharashtra'
  and not exists (
    select 1 from price_observations po where po.facility_id = p.facility_id and po.observed_at < now() - interval '12 months'
  );

insert into price_bands (city_id, service_id, patient_type, p25_paise, p75_paise, n, confidence, computed_at)
select
  f.city_id, po.service_id, 'all',
  round(percentile_cont(0.25) within group (order by po.price_paise))::bigint,
  round(percentile_cont(0.75) within group (order by po.price_paise))::bigint,
  count(*)::int,
  case when count(*) >= 5 then 'high' when count(*) >= 2 then 'medium' else 'low' end::confidence_level,
  now()
from price_observations po
join facilities f on f.id = po.facility_id
join cities c on c.id = f.city_id
where po.status = 'approved' and po.observed_at > now() - interval '12 months'
  and c.state = 'Maharashtra'
group by f.city_id, po.service_id
on conflict (city_id, service_id, patient_type) do update
  set p25_paise = excluded.p25_paise, p75_paise = excluded.p75_paise,
      n = excluded.n, confidence = excluded.confidence, computed_at = excluded.computed_at;

-- ------------------------------------------------------------------ 8. insurers accepted (fixtures)
with pick as (
  select f.id as fid, i.id as iid,
         row_number() over (partition by f.id order by hashtext(f.id::text || i.name)) rn
  from facilities f join cities c on c.id = f.city_id
  cross join insurers i
  where c.state = 'Maharashtra'
)
insert into provider_insurers (facility_id, insurer_id, status, confirmed_at)
select fid, iid,
       case when (hashtext(fid::text || iid::text) % 2) = 0 then 'confirmed' else 'declared' end::insurer_link_status,
       case when (hashtext(fid::text || iid::text) % 2) = 0 then now() - interval '15 days' end
from pick where rn <= 4
on conflict do nothing;

-- ------------------------------------------------------------------ 9. activate (needs >= 2 verified live facilities)
select activate_city('pune', 2);
select activate_city('mumbai', 2);
select activate_city('nagpur', 2);
select activate_city('nashik', 2);
select activate_city('thane', 2);
select activate_city('sambhajinagar', 2);
