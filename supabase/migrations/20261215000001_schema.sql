-- CareCompass — Pilot schema (v0.1)
-- Implements §8 of carecompass-product-spec.md, compressed for the pilot slice:
--   cities, facilities (+geo), services, rate_card_versions/items, language_slots,
--   practitioners, verifications/evidence, insurers/provider_insurers,
--   travelers, partners, cases, case_events (append-only), handoff_packs/views,
--   bills, price_observations, price_bands, feedback, provider_flags,
--   staff_users, audit_logs, consent_records.
-- Design notes:
--   * Health-adjacent data lives in ap-south-1 (this project's region).
--   * RLS is ON for every table. Public read goes through narrow, anon-safe views.
--   * All writes go through the service-role server API (no anon writes).
--   * "No pay-for-rank" is enforced structurally: facilities has no sponsored/rank column
--     and search ordering is computed in the search_facilities() function only.

create extension if not exists pgcrypto;
create extension if not exists postgis;
create extension if not exists citext;

-- ------------------------------------------------------------------ enums
create type facility_type as enum ('hospital','clinic','dental','diagnostic','pharmacy_24x7');
create type facility_status as enum ('draft','submitted','live','suspended','archived');
create type rate_card_status as enum ('live','pending_review','superseded','rejected');
create type patient_type as enum ('all','foreign','domestic');
create type verification_status as enum ('open','approved','rejected','needs_info');
create type evidence_type as enum ('registry_check','licence_doc','phone_confirm','language_test','site_photo','site_visit','rate_board_photo','insurer_confirm');
create type insurer_type as enum ('insurer','tpa','travel_insurer');
create type insurer_link_status as enum ('declared','confirmed');
create type partner_type as enum ('hotel','hostel','tour_operator','insurer','corporate');
create type case_channel as enum ('web','voice','whatsapp','partner');
create type case_need as enum ('gp','er','pediatric','dental','womens','injury','other');
create type case_status as enum ('NEW','TRIAGED','PROVIDER_MATCHED','PROVIDER_CONFIRMED','EN_ROUTE','ARRIVED','CLOSED','ESCALATED_EMERGENCY','ABANDONED');
create type outcome_code as enum ('seen','referred_er','emergency','no_show','self_resolved','unreachable');
create type actor_type as enum ('traveler','staff','system');
create type bill_status as enum ('pending','approved','rejected');
create type observation_status as enum ('pending','approved','rejected','outlier');
create type confidence_level as enum ('low','medium','high');
create type flag_source as enum ('traveler','ops','partner');
create type flag_type as enum ('overcharge','misrepresentation','refused_care','wrong_info','other');
create type flag_status as enum ('open','confirmed','dismissed');
create type staff_role as enum ('coordinator','verifier','clinical_advisor','admin');
create type consent_purpose as enum ('care_coordination','price_sharing','marketing');

-- ------------------------------------------------------------------ cities
create table cities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  state text,
  country_code char(2) not null default 'IN',
  emergency_numbers jsonb not null,
  timezone text not null default 'Asia/Kolkata',
  active bool not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  constraint cities_emergency_numbers_check check (emergency_numbers ? 'unified' or emergency_numbers ? 'ambulance')
);

-- ------------------------------------------------------------------ facilities
create table facilities (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cities(id),
  name_en text not null,
  name_local text,
  type facility_type not null,
  address_en text not null,
  address_local text,
  geo geography(Point,4326) not null,
  phone_public text not null,
  er_24x7 bool not null default false,
  hours jsonb not null default '{}'::jsonb,
  pay_methods text[] not null default '{cash}',
  accreditations jsonb,
  tier smallint not null default 0 check (tier between 0 and 3),
  verified_until timestamptz,
  last_verified_at timestamptz,
  status facility_status not null default 'draft',
  owner_provider_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index facilities_geo_gix on facilities using gist (geo);
create index facilities_city_status_tier_idx on facilities (city_id, status, tier);
create index facilities_verified_until_idx on facilities (verified_until);

-- ------------------------------------------------------------------ practitioners
create table practitioners (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  registration_body text not null,
  registration_no text not null,
  registration_verified_at timestamptz,
  specialties text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  unique (registration_body, registration_no)
);
create table facility_practitioners (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities(id) on delete cascade,
  practitioner_id uuid not null references practitioners(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (facility_id, practitioner_id)
);

-- ------------------------------------------------------------------ languages
create table language_slots (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities(id) on delete cascade,
  lang char(2) not null,
  dow smallint not null check (dow between 0 and 6),
  slot text not null check (slot in ('morning','evening','night')),
  verified_at timestamptz,
  staff_note text,
  created_at timestamptz not null default now(),
  unique (facility_id, lang, dow, slot)
);

-- ------------------------------------------------------------------ services / pricing
create table services (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_en text not null,
  category text not null,
  unit text not null default 'per visit',
  sort smallint not null default 0,
  created_at timestamptz not null default now()
);

create table rate_card_versions (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities(id) on delete cascade,
  version int not null,
  status rate_card_status not null default 'pending_review',
  submitted_by uuid,
  approved_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  decided_at timestamptz,
  unique (facility_id, version)
);
create table rate_card_items (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references rate_card_versions(id) on delete cascade,
  service_id uuid not null references services(id),
  price_paise bigint not null check (price_paise > 0),
  inclusions text,
  patient_type patient_type not null default 'all',
  created_at timestamptz not null default now(),
  unique (version_id, service_id, patient_type)
);

-- ------------------------------------------------------------------ verification
create table verifications (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities(id) on delete cascade,
  target_tier smallint not null check (target_tier between 1 and 3),
  status verification_status not null default 'open',
  assigned_to uuid,
  decided_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create table verification_evidence (
  id uuid primary key default gen_random_uuid(),
  verification_id uuid not null references verifications(id) on delete cascade,
  type evidence_type not null,
  s3_key text,
  note text,
  collected_by uuid,
  collected_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ insurers
create table insurers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  type insurer_type not null,
  created_at timestamptz not null default now()
);
create table provider_insurers (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities(id) on delete cascade,
  insurer_id uuid not null references insurers(id),
  status insurer_link_status not null default 'declared',
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (facility_id, insurer_id)
);

-- ------------------------------------------------------------------ travelers / partners
create table travelers (
  id uuid primary key default gen_random_uuid(),
  email citext,
  phone_e164 text,
  locale text not null default 'en',
  nationality_category text not null default 'unknown' check (nationality_category in ('domestic','foreign','unknown')),
  anonymous bool not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index travelers_email_idx on travelers (email) where email is not null;

create table partners (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  type partner_type not null,
  city_id uuid references cities(id),
  geo geography(Point,4326),
  active bool not null default true,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ cases (core)
create table cases (
  id uuid primary key default gen_random_uuid(),
  traveler_id uuid references travelers(id) on delete set null,
  city_id uuid not null references cities(id),
  partner_id uuid references partners(id),
  channel case_channel not null default 'web',
  need case_need not null default 'other',
  language char(2) not null default 'en',
  location geography(Point,4326),
  status case_status not null default 'NEW',
  facility_id uuid references facilities(id),
  assigned_to uuid,
  sla_breached bool not null default false,
  outcome_code outcome_code,
  contact_encrypted bytea,
  purge_after timestamptz not null default (now() + interval '90 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  closed_at timestamptz,
  constraint cases_outcome_required check (status not in ('CLOSED') or outcome_code is not null)
);
create index cases_status_created_idx on cases (status, created_at);

create table case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references cases(id) on delete cascade,
  type text not null,
  actor_type actor_type not null default 'system',
  actor_id uuid,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index case_events_case_created_idx on case_events (case_id, created_at);

create table handoff_packs (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null unique references cases(id) on delete cascade,
  payload_encrypted bytea not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  lang_out text not null default 'en',
  created_at timestamptz not null default now()
);
create table handoff_views (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references handoff_packs(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  ip_hash text
);

create table bills (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references cases(id) on delete cascade,
  s3_key text,
  total_paise bigint not null check (total_paise >= 0),
  status bill_status not null default 'pending',
  delete_after timestamptz,
  created_at timestamptz not null default now()
);
create table price_observations (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid references bills(id) on delete set null,
  facility_id uuid not null references facilities(id),
  service_id uuid not null references services(id),
  price_paise bigint not null check (price_paise > 0),
  patient_type patient_type not null default 'all',
  observed_at timestamptz not null default now(),
  status observation_status not null default 'pending',
  created_at timestamptz not null default now()
);
create index price_observations_lookup_idx on price_observations (service_id, facility_id, status);

create table price_bands (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references cities(id),
  service_id uuid not null references services(id),
  patient_type patient_type not null default 'all',
  p25_paise bigint not null,
  p75_paise bigint not null,
  n int not null,
  confidence confidence_level not null default 'low',
  computed_at timestamptz not null default now(),
  unique (city_id, service_id, patient_type)
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null unique references cases(id) on delete cascade,
  care_rating smallint check (care_rating between 1 and 5),
  price_clarity smallint check (price_clarity between 1 and 5),
  language_rating smallint check (language_rating between 1 and 5),
  private_note varchar(140),
  share_price_consent bool not null default false,
  created_at timestamptz not null default now()
);

create table provider_flags (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities(id) on delete cascade,
  source flag_source not null,
  type flag_type not null,
  severity smallint not null default 1 check (severity between 1 and 5),
  status flag_status not null default 'open',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

create table staff_users (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  display_name text,
  role staff_role not null default 'coordinator',
  active bool not null default true,
  created_at timestamptz not null default now()
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null,
  actor_id text,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);

create table consent_records (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null,
  subject_id uuid not null,
  purpose consent_purpose not null,
  granted bool not null,
  text_version text not null default '2026-12-v1',
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ append-only guards
create or replace function cc_forbid_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'append-only table: % cannot be %', tg_table_name, tg_op;
end $$;

create trigger case_events_no_update before update or delete on case_events
  for each row execute function cc_forbid_mutation();
create trigger audit_logs_no_update before update or delete on audit_logs
  for each row execute function cc_forbid_mutation();

-- ------------------------------------------------------------------ RLS
alter table cities enable row level security;
alter table facilities enable row level security;
alter table practitioners enable row level security;
alter table facility_practitioners enable row level security;
alter table language_slots enable row level security;
alter table services enable row level security;
alter table rate_card_versions enable row level security;
alter table rate_card_items enable row level security;
alter table verifications enable row level security;
alter table verification_evidence enable row level security;
alter table insurers enable row level security;
alter table provider_insurers enable row level security;
alter table travelers enable row level security;
alter table partners enable row level security;
alter table cases enable row level security;
alter table case_events enable row level security;
alter table handoff_packs enable row level security;
alter table handoff_views enable row level security;
alter table bills enable row level security;
alter table price_observations enable row level security;
alter table price_bands enable row level security;
alter table feedback enable row level security;
alter table provider_flags enable row level security;
alter table staff_users enable row level security;
alter table audit_logs enable row level security;
alter table consent_records enable row level security;

-- Anon (publishable key) gets read-only access to public catalogue data ONLY.
-- The Next.js server uses the service role, which bypasses RLS; these grants
-- exist so the anon key can never read cases/bills/handoff/feedback even if leaked.
grant select on cities, services, price_bands to anon, authenticated;
grant select on facilities to anon, authenticated;
revoke all on travelers, cases, case_events, handoff_packs, handoff_views, bills,
  price_observations, feedback, provider_flags, staff_users, audit_logs, consent_records,
  verifications, verification_evidence, rate_card_versions, rate_card_items,
  practitioners, facility_practitioners, language_slots, provider_insurers, partners
  from anon, authenticated;

