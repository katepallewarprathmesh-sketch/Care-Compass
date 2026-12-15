-- CareCompass — Pilot seed (fixtures)
-- IMPORTANT: All facility/provider names, phone numbers and registration numbers below
-- are SYNTHETIC FIXTURES for the pilot build. They are not real endorsements of any
-- real provider. Replace via ops onboarding (F-08/F-09) before any real users.

-- ---------------------------------------------------------------- cities
insert into cities (slug, name, state, country_code, emergency_numbers, timezone, active) values
 ('goa',   'Goa (North & South)', 'Goa',            'IN', '{"unified":"112","ambulance":"108","police":"112","women":"1091","medical_helpline":"104"}', 'Asia/Kolkata', true),
 ('jaipur','Jaipur',              'Rajasthan',      'IN', '{"unified":"112","ambulance":"108","police":"112","women":"1090","medical_helpline":"104"}', 'Asia/Kolkata', true),
 ('delhi', 'Delhi NCR',           'Delhi',          'IN', '{"unified":"112","ambulance":"102","police":"112","women":"1091","medical_helpline":"104"}', 'Asia/Kolkata', true);

-- ---------------------------------------------------------------- services (13, §8.5)
insert into services (code, name_en, category, unit, sort) values
 ('CONSULT_GP','Doctor consultation (GP)','Consultation','per visit',1),
 ('CONSULT_SPECIALIST','Specialist consultation','Consultation','per visit',2),
 ('ER_VISIT_BASIC','Emergency room visit (basic)','Emergency','per visit',3),
 ('HOME_VISIT','Doctor home visit','Consultation','per visit',4),
 ('XRAY_CHEST','Chest X-ray','Imaging','per scan',5),
 ('XRAY_LIMB','Limb X-ray','Imaging','per scan',6),
 ('ECG','ECG','Diagnostics','per test',7),
 ('USG_ABDOMEN','Abdominal ultrasound','Imaging','per scan',8),
 ('LAB_CBC','Blood count (CBC)','Labs','per test',9),
 ('LAB_MALARIA_DENGUE_PANEL','Malaria / dengue panel','Labs','per test',10),
 ('IV_FLUIDS_SESSION','IV fluids session','Treatment','per session',11),
 ('MINOR_SUTURE','Minor suturing (wound)','Treatment','per procedure',12),
 ('DENTAL_EMERGENCY_CONSULT','Dental emergency consult','Dental','per visit',13);

-- ---------------------------------------------------------------- insurers (12, list is a pilot assumption)
insert into insurers (name, type) values
 ('Star Health & Allied Insurance','insurer'),
 ('HDFC ERGO General Insurance','insurer'),
 ('ICICI Lombard General Insurance','insurer'),
 ('Bajaj Allianz General Insurance','insurer'),
 ('New India Assurance','insurer'),
 ('Niva Bupa Health Insurance','insurer'),
 ('Care Health Insurance','insurer'),
 ('Tata AIG General Insurance','insurer'),
 ('Medi Assist','tpa'),
 ('Paramount Health Services','tpa'),
 ('Allianz Care (travel)','travel_insurer'),
 ('AXA Partners (travel)','travel_insurer'),
 ('GeoBlue (travel)','travel_insurer');

-- ---------------------------------------------------------------- facilities (synthetic fixtures)
-- hours presets
-- 24h  : all days 00:00-23:59 (used with er_24x7)
-- std  : Mon-Sat 09:00-21:00
-- late : all days 10:00-23:30
-- day  : all days 08:00-20:00
with h as (
  select
    '{"mon":[["00:00","23:59"]],"tue":[["00:00","23:59"]],"wed":[["00:00","23:59"]],"thu":[["00:00","23:59"]],"fri":[["00:00","23:59"]],"sat":[["00:00","23:59"]],"sun":[["00:00","23:59"]]}'::jsonb as h24,
    '{"mon":[["09:00","21:00"]],"tue":[["09:00","21:00"]],"wed":[["09:00","21:00"]],"thu":[["09:00","21:00"]],"fri":[["09:00","21:00"]],"sat":[["09:00","21:00"]],"sun":[]}'::jsonb as hstd,
    '{"mon":[["10:00","23:30"]],"tue":[["10:00","23:30"]],"wed":[["10:00","23:30"]],"thu":[["10:00","23:30"]],"fri":[["10:00","23:30"]],"sat":[["10:00","23:30"]],"sun":[["10:00","23:30"]]}'::jsonb as hlate,
    '{"mon":[["08:00","20:00"]],"tue":[["08:00","20:00"]],"wed":[["08:00","20:00"]],"thu":[["08:00","20:00"]],"fri":[["08:00","20:00"]],"sat":[["08:00","20:00"]],"sun":[["08:00","14:00"]]}'::jsonb as hday
),
rows as (
  select * from (values
   -- ── GOA
   ('goa','Calangute Care Clinic','कॅलंगुट केअर क्लिनिक','clinic','Near Calangute Beach Road, Calangute, Bardez, Goa 403516','कॅलंगुट बीच रोड, बर्देझ, गोंय',15.5439,73.7553,'+919000000101',false,'std',2,true, array['cash','upi','card'],'clinic'),
   ('goa','Mandovi Multispeciality Hospital','मांडवी मल्टिस्पेशालिटी रुग्णालय','hospital','NH-66 Service Road, Panaji, Goa 403001','पणजी, गोंय',15.4909,73.8278,'+919000000102',true,'24h',3,true, array['cash','upi','card','foreign_card'],'hospital'),
   ('goa','Anjuna Beach Medical Centre','अंजुना बीच मेडिकल सेंटर','clinic','Anjuna Mapusa Road, Anjuna, Goa 403509','अंजुना, गोंय',15.5735,73.7400,'+919000000103',false,'late',2,true, array['cash','upi','card'],'clinic'),
   ('goa','Salcete Smile Dental','सालसेट स्माइल डेंटल','dental','Margao Market Road, Margao, Goa 403601','मडगाव, गोंय',15.2832,73.9862,'+919000000104',false,'std',2,true, array['cash','upi'],'dental'),
   ('goa','Colva Coast Hospital','कोलवा कोस्ट हॉस्पिटल','hospital','Colva Beach Rd, Colva, Goa 403708','कोलवा, गोंय',15.2790,73.9220,'+919000000105',true,'24h',2,false, array['cash','upi','card'],'hospital'),
   -- ── JAIPUR
   ('jaipur','Aravalli Care Clinic','अरावली केयर क्लिनिक','clinic','C-Scheme, Ashok Marg, Jaipur 302001','सी-स्कीम, अशोक मार्ग, जयपुर',26.9124,75.7873,'+919000000201',false,'std',2,true, array['cash','upi','card'],'clinic'),
   ('jaipur','Pink City Multispeciality Hospital','पिंक सिटी मल्टिस्पेशालिटी अस्पताल','hospital','Tonk Road, Durgapura, Jaipur 302018','टोंक रोड, दुर्गापुरा, जयपुर',26.8500,75.8000,'+919000000202',true,'24h',3,true, array['cash','upi','card','foreign_card'],'hospital'),
   ('jaipur','Vaishali Family Clinic','वैशाली फैमिली क्लिनिक','clinic','Vaishali Nagar, Queens Road, Jaipur 302021','वैशाली नगर, जयपुर',26.9130,75.7400,'+919000000203',false,'late',2,true, array['cash','upi'],'clinic'),
   ('jaipur','Malviya Dental Studio','मालवीय डेंटल स्टूडियो','dental','Malviya Nagar, Calgiri Road, Jaipur 302017','मालवीय नगर, जयपुर',26.8580,75.8065,'+919000000204',false,'std',2,true, array['cash','upi','card'],'dental'),
   ('jaipur','Amer Road Hospital','आमेर रोड अस्पताल','hospital','Amer Road, Kunda, Jaipur 302002','आमेर रोड, जयपुर',26.9855,75.8513,'+919000000205',true,'24h',1,true, array['cash','upi'],'hospital'),
   -- ── DELHI NCR
   ('delhi','Yamuna View Hospital','यमुना व्यू अस्पताल','hospital','Barakhamba Road, Connaught Place, New Delhi 110001','बाराखंभा रोड, कनॉट प्लेस, नई दिल्ली',28.6315,77.2167,'+919000000301',true,'24h',3,true, array['cash','upi','card','foreign_card'],'hospital'),
   ('delhi','Saket Square Clinic','साकेत स्क्वायर क्लिनिक','clinic','Press Enclave Road, Saket, New Delhi 110017','प्रेस एन्क्लेव रोड, साकेत, नई दिल्ली',28.5245,77.2066,'+919000000302',false,'std',2,true, array['cash','upi','card'],'clinic'),
   ('delhi','Aerocity Medical Point','एरोसिटी मेडिकल पॉइंट','clinic','Worldmark, Aerocity, New Delhi 110037','वर्ल्डमार्क, एरोसिटी, नई दिल्ली',28.5527,77.1189,'+919000000303',false,'late',1,true, array['cash','upi','card'],'clinic'),
   ('delhi','Dwarka Dental & Emergency','द्वारका डेंटल एंड इमरजेंसी','dental','Sector 12, Dwarka, New Delhi 110078','सेक्टर 12, द्वारका, नई दिल्ली',28.5921,77.0460,'+919000000304',false,'std',2,true, array['cash','upi'],'dental'),
   ('delhi','Vasant Kunj Hospital','वसंत कुंज अस्पताल','hospital','Nelson Mandela Marg, Vasant Kunj, New Delhi 110070','नेल्सन मंडेला मार्ग, वसंत कुंज, नई दिल्ली',28.5200,77.1550,'+919000000305',true,'24h',2,true, array['cash','upi','card'],'hospital')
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
cross join h;

update facilities set accreditations = '[{"body":"NABH","ref":"FIXTURE-NABH-0001","verified":true}]'::jsonb
where type = 'hospital' and tier = 3;

-- ---------------------------------------------------------------- language slots
-- English everywhere (all slots, all days). Hindi where marked. Tamil at 4 venues
-- (for the Chennai-traveller persona). Russian at 3 Goa venues. Marathi at 2 Goa venues.
insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'en', d, s.slot, now() - interval '25 days'
from facilities f
cross join generate_series(0,6) d
cross join (values ('morning'),('evening'),('night')) s(slot);

-- Hindi: all slots at tier >= 2 facilities; morning+evening only at tier 1
insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'hi', d, s.slot, now() - interval '25 days'
from facilities f
cross join generate_series(0,6) d
cross join (values ('morning'),('evening'),('night')) s(slot)
where f.tier >= 2
union all
select f.id, 'hi', d, s.slot, now() - interval '25 days'
from facilities f
cross join generate_series(0,6) d
cross join (values ('morning'),('evening')) s(slot)
where f.tier = 1;

-- Tamil: Jaipur hospital + clinic, Delhi hospital, Goa hospital (day/evening)
insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'ta', d, s.slot, now() - interval '20 days'
from facilities f
cross join generate_series(0,6) d
cross join (values ('morning'),('evening')) s(slot)
where f.name_en in ('Pink City Multispeciality Hospital','Aravalli Care Clinic','Yamuna View Hospital','Mandovi Multispeciality Hospital');

-- Russian: three Goa venues, evening+night (typical tourist hours)
insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'ru', d, s.slot, now() - interval '20 days'
from facilities f
cross join generate_series(0,6) d
cross join (values ('evening'),('night')) s(slot)
where f.name_en in ('Calangute Care Clinic','Anjuna Beach Medical Centre','Mandovi Multispeciality Hospital');

-- Marathi: two Goa venues
insert into language_slots (facility_id, lang, dow, slot, verified_at)
select f.id, 'mr', d, s.slot, now() - interval '20 days'
from facilities f
cross join generate_series(0,6) d
cross join (values ('morning'),('evening'),('night')) s(slot)
where f.name_en in ('Mandovi Multispeciality Hospital','Colva Coast Hospital');

