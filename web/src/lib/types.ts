// Shared domain types mirroring the Supabase schema (supabase/migrations/*.sql).

export type Need = "gp" | "er" | "pediatric" | "dental" | "womens" | "injury" | "other";

export const NEEDS: { code: Need; label: string; blurb: string; icon: string }[] = [
  { code: "gp", label: "Fever / stomach", blurb: "GP, clinic or hospital", icon: "thermo" },
  { code: "injury", label: "Injury", blurb: "Sprain, cut, fracture", icon: "bandage" },
  { code: "pediatric", label: "Child", blurb: "Paediatric care", icon: "child" },
  { code: "dental", label: "Dental", blurb: "Tooth pain, swelling", icon: "tooth" },
  { code: "womens", label: "Women's health", blurb: "Gynae & maternity", icon: "heart" },
  { code: "other", label: "Something else", blurb: "We'll help you choose", icon: "dots" },
];

export const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिंदी · Hindi" },
  { code: "ta", label: "தமிழ் · Tamil" },
  { code: "ru", label: "Русский · Russian" },
  { code: "mr", label: "मराठी · Marathi" },
];

export const TIER_LABELS: Record<number, string> = {
  0: "Not currently verified",
  1: "Registry-checked",
  2: "Site-verified",
  3: "Tourist-ready",
};

export const TIER_MEANING: Record<number, string> = {
  0: "We have paused this listing while we re-check it.",
  1: "Doctor registrations and facility licence checked against official records.",
  2: "Tier 1 + address, hours and languages confirmed by phone and a site visit; rate card matches the posted board.",
  3: "Tier 2 + a track record with travellers: 10+ closed cases, 4.0+ rating, bills match declared rates, itemised receipts, cards accepted, English-capable contact on duty.",
};

export const RED_FLAGS: { id: string; text: string }[] = [
  { id: "chest_pain", text: "Chest pain or pressure, or pain spreading to arm or jaw" },
  { id: "breathing", text: "Severe difficulty breathing, or lips / face turning blue" },
  { id: "stroke", text: "Face drooping, arm weakness, or slurred speech" },
  { id: "unconscious", text: "Fainted, unresponsive, or a seizure that won't stop" },
  { id: "bleeding", text: "Heavy bleeding that won't stop with pressure" },
  { id: "head_injury", text: "Head injury with vomiting, confusion, or drowsiness" },
  { id: "allergy", text: "Swelling of lips / tongue / throat, or a widespread rash with dizziness" },
  { id: "abdominal", text: "Severe abdominal pain that is sudden or getting worse" },
  { id: "poison", text: "Suspected poisoning or overdose" },
  { id: "child_danger", text: "A child under 5 who is limp, not feeding, or has a fever with a rash" },
];

export type SearchResult = {
  id: string;
  name_en: string;
  name_local: string | null;
  type: string;
  address_en: string;
  phone_public: string;
  er_24x7: boolean;
  tier: number;
  verified_until: string | null;
  distance_km: number;
  travel_min: number;
  lang_confirmed_now: boolean;
  open_now: boolean;
  pay_methods: string[];
  price_hint?: { low: number; high: number; confidence: string; service: string } | null;
};

export type City = {
  id: string;
  slug: string;
  name: string;
  state: string | null;
  emergency_numbers: Record<string, string>;
  active: boolean;
  lat: number;
  lng: number;
  /** Rollout order: lower = earlier. Maharashtra cities (10–15) lead; legacy pilots are 200+. */
  priority: number;
};

export type FacilityPublic = {
  id: string;
  city_id: string;
  city_slug: string;
  city_name: string;
  name_en: string;
  name_local: string | null;
  type: string;
  address_en: string;
  address_local: string | null;
  lat: number;
  lng: number;
  phone_public: string;
  er_24x7: boolean;
  hours: Record<string, [string, string][]>;
  pay_methods: string[];
  accreditations: { body: string; ref: string; verified: boolean }[] | null;
  tier: number;
  verified_until: string | null;
  last_verified_at: string | null;
  verification_expired: boolean;
};

export type LivePrice = {
  service_code: string;
  service_name: string;
  category: string;
  unit: string;
  sort: number;
  price_paise: number;
  inclusions: string | null;
  patient_type: string;
};

export type Band = {
  service_code: string;
  service_name: string;
  p25_paise: number;
  p75_paise: number;
  n: number;
  confidence: "low" | "medium" | "high";
};

export type Evidence = { type: string; collected_at: string; note: string | null };
export type LangSlot = { lang: string; dow: number; slot: string };
export type ProviderInsurer = { insurer_name: string; status: string; type: string };

export type CaseRow = {
  id: string;
  status: string;
  need: string;
  language: string;
  channel: string;
  city_id: string;
  facility_id: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string | null;
  outcome_code: string | null;
  sla_breached: boolean;
  purge_after: string;
  city_name?: string;
  facility_name?: string | null;
  assigned_name?: string | null;
};

export type CaseEvent = {
  id: string;
  type: string;
  actor_type: string;
  payload: Record<string, unknown>;
  created_at: string;
};
