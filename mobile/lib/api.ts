// API client for the CareCompass server (/api/v1). The app never talks to Supabase
// directly — the anon PostgREST surface is locked down; all reads/writes go through
// the same server the website uses.

export type City = {
  id: string; slug: string; name: string; state: string | null;
  emergency_numbers: Record<string, string>; active: boolean;
  lat: number; lng: number; priority: number;
};

export type SearchResult = {
  id: string; name_en: string; name_local: string | null; type: string;
  address_en: string; phone_public: string; er_24x7: boolean; tier: number;
  verified_until: string | null; distance_km: number; travel_min: number;
  lang_confirmed_now: boolean; open_now: boolean; pay_methods: string[];
  price_hint?: { low: number; high: number; confidence: string; service?: string } | null;
};

export type FacilityDetail = {
  facility: {
    id: string; city_id: string; city_slug: string; city_name: string;
    name_en: string; name_local: string | null; type: string;
    address_en: string; address_local: string | null;
    lat: number; lng: number; phone_public: string; er_24x7: boolean;
    hours: Record<string, [string, string][]>;
    pay_methods: string[]; accreditations: { body: string; ref?: string; verified?: boolean }[] | null;
    tier: number; verified_until: string | null; last_verified_at: string | null;
    verification_expired: boolean;
  };
  prices: { service_code: string; service_name: string; category: string; unit: string;
    price_paise: number; inclusions: string | null; patient_type: string;
    band?: { p25_paise: number; p75_paise: number; confidence: string } | null }[];
  bands: { service_code: string; service_name: string; p25_paise: number; p75_paise: number; n: number; confidence: string }[];
  evidence: { type: string; collected_at: string; note: string | null }[];
  slots: { lang: string; dow: number; slot: string }[];
  insurers: { insurer_name: string; status: string; type: string }[];
  practitioners: { full_name: string; registration_body: string; specialties: string[] }[];
};

export type CaseEvent = { id: string; type: string; actor_type: string; payload: Record<string, unknown>; created_at: string };
export type CaseRow = {
  id: string; status: string; need: string; language: string; channel: string;
  city_id: string; facility_id: string | null; created_at: string;
  city_name?: string; facility_name?: string | null; events: CaseEvent[];
};

export type Need = "gp" | "er" | "pediatric" | "dental" | "womens" | "injury" | "other";

export const NEEDS: { code: Need; label: string; blurb: string }[] = [
  { code: "gp", label: "Fever / stomach", blurb: "GP, clinic or hospital" },
  { code: "injury", label: "Injury", blurb: "Sprain, cut, fracture" },
  { code: "pediatric", label: "Child", blurb: "Paediatric care" },
  { code: "dental", label: "Dental", blurb: "Tooth pain, swelling" },
  { code: "womens", label: "Women's health", blurb: "Gynae & maternity" },
  { code: "other", label: "Something else", blurb: "We'll help you choose" },
];

export const LANGUAGES: { code: string; label: string }[] = [
  { code: "en", label: "English" },
  { code: "mr", label: "मराठी · Marathi" },
  { code: "hi", label: "हिंदी · Hindi" },
  { code: "ta", label: "தமிழ் · Tamil" },
  { code: "ru", label: "Русский · Russian" },
];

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

// Base URL resolution:
//  - EXPO_PUBLIC_API_URL always wins (e.g. http://192.168.x.x:3100 when testing on a device).
//  - Web builds use relative paths ("" + /api/v1/...) — works when the export is served
//    from the same origin as the API (dev proxy) or reverse-proxied.
//  - Native builds default to the production web app.
import { Platform } from "react-native";

function resolveBase(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, "");
  if (Platform.OS === "web") return "";
  return "https://carecompass-psk12.vercel.app";
}

const BASE = resolveBase();

type ApiOpts = { timeoutMs?: number };

async function request<T>(path: string, init?: RequestInit & ApiOpts): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 12000);
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const body = (await res.json().catch(() => null)) as (T & { ok?: boolean; error?: string }) | null;
    if (!res.ok || !body || body.ok === false) {
      throw new Error(body?.error ?? `Request failed (${res.status})`);
    }
    return body;
  } finally {
    clearTimeout(t);
  }
}

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const api = {
  health: () => request<{ ok: boolean; db: boolean }>("/api/v1/health", { timeoutMs: 5000 }),
  cities: () => request<{ cities: City[] }>("/api/v1/cities"),
  nearestCity: (lat: number, lng: number) =>
    request<{ city: City | null; km: number | null; covered: boolean; coverageKm: number }>(
      `/api/v1/nearest-city${qs({ lat, lng })}`),
  search: (a: { lat: number; lng: number; need: string; lang: string; openNow?: boolean; maxMinutes?: number; city?: string }) =>
    request<{ results: SearchResult[] }>(`/api/v1/search${qs({
      lat: a.lat, lng: a.lng, need: a.need, lang: a.lang,
      open: a.openNow === false ? 0 : 1, min: a.maxMinutes ?? 20, city: a.city, limit: 20,
    })}`),
  facility: (id: string) => request<FacilityDetail>(`/api/v1/facilities/${id}`),
  createCase: (a: { citySlug: string; need: Need; language: string; facilityId?: string | null; lat?: number | null; lng?: number | null; phone?: string | null }) =>
    request<{ caseId: string }>("/api/v1/cases", { method: "POST", body: JSON.stringify(a) }),
  getCase: (id: string) => request<{ case: CaseRow }>(`/api/v1/cases/${id}`),
  transition: (id: string, to: "EN_ROUTE" | "ARRIVED") =>
    request<{ ok: true }>(`/api/v1/cases/${id}/transition`, { method: "POST", body: JSON.stringify({ to }) }),
  handoff: (id: string, payload: Record<string, string>) =>
    request<{ token: string; expiresAt: string; url: string }>(`/api/v1/cases/${id}/handoff`, { method: "POST", body: JSON.stringify(payload) }),
  bill: (id: string, payload: { totalPaise: number; patientType?: string; shareConsent?: boolean }) =>
    request<{ observations: number }>(`/api/v1/cases/${id}/bill`, { method: "POST", body: JSON.stringify(payload) }),
  report: (facilityId: string, type: string, note?: string) =>
    request<{ ok: true }>("/api/v1/reports", { method: "POST", body: JSON.stringify({ facilityId, type, note }) }),
};

export { BASE as API_BASE };
