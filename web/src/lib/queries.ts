import "server-only";
import { createHash, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { unstable_cache } from "next/cache";
import { db } from "./supabase-admin";
import { serverEnv } from "./env";
import type {
  Band, CaseEvent, CaseRow, City, Evidence, FacilityPublic, LangSlot, LivePrice,
  ProviderInsurer, SearchResult,
} from "./types";

// ------------------------------------------------------------------ helpers
export const SLOT_RANGES: Record<string, [string, string]> = {
  morning: ["06:00", "14:00"],
  evening: ["14:00", "22:00"],
  night: ["22:00", "06:00"],
};

/** IST clock parts for "now" — pilot cities all use Asia/Kolkata. */
export function istNow(at: Date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(at).map((p) => [p.type, p.value]));
  const dowMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dow = dowMap[parts.weekday] ?? new Date(at).getUTCDay();
  const hour = parseInt(parts.hour, 10);
  const slot = hour >= 6 && hour < 14 ? "morning" : hour >= 14 && hour < 22 ? "evening" : "night";
  const hhmm = `${parts.hour}:${parts.minute}`;
  return { dow, hour, slot, hhmm, dayKey: ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][dow] };
}

export function isOpenNow(hours: Record<string, [string, string][]>, at: Date = new Date()): boolean {
  const t = istNow(at);
  const ranges = hours?.[t.dayKey] ?? [];
  return ranges.some(([from, to]) => t.hhmm >= from && t.hhmm <= to);
}

export function inr(paise: number): string {
  return "₹" + Math.round(paise / 100).toLocaleString("en-IN");
}

export function hashCode(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// ------------------------------------------------------------------ cities
export async function getCities(): Promise<City[]> {
  const { data, error } = await db()
    .from("public_cities").select("id,slug,name,state,emergency_numbers,active,lat,lng,priority").order("priority").order("name");
  if (error) throw error;
  return (data ?? []) as City[];
}

export async function getCityBySlug(slug: string): Promise<City | null> {
  const { data } = await db()
    .from("public_cities").select("id,slug,name,state,emergency_numbers,active,lat,lng,priority").eq("slug", slug).maybeSingle();
  return (data as City) ?? null;
}

/**
 * How close a traveller must be to a covered city for us to call it "near you".
 * Beyond this we say so plainly ("outside a CareCompass city") instead of pretending
 * the nearest city is local. 75 km ≈ 2.5 h on Indian roads.
 */
export const CITY_COVERAGE_KM = 75;

/** Nearest active city to a lat/lng (straight-line). `covered` = within CITY_COVERAGE_KM. */
export async function nearestCity(lat: number, lng: number): Promise<{ city: City; km: number; covered: boolean } | null> {
  const cities = await getCities();
  if (!cities.length) return null;
  const { data, error } = await db().rpc("nearest_city_km", { p_lat: lat, p_lng: lng });
  if (!error && data?.length) {
    const row = data[0] as { id: string; km: number };
    const city = cities.find((c) => c.id === row.id);
    if (city) return { city, km: Number(row.km), covered: Number(row.km) <= CITY_COVERAGE_KM };
  }
  const c = cities[0];
  const a = Math.PI / 180;
  const dLat = (lat - c.lat) * a, dLng = (lng - c.lng) * a;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(c.lat * a) * Math.cos(lat * a) * Math.sin(dLng / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  return { city: c, km, covered: km <= CITY_COVERAGE_KM };
}

// ------------------------------------------------------------------ search (F-02)
export type SearchArgs = {
  lat: number; lng: number; need: string; lang: string;
  openNow: boolean; maxMinutes: number; limit?: number; includeUnverified?: boolean;
  /** Optional scope: only search inside this city (uses the city/tier partial index). */
  cityId?: string | null;
};

// 60 s result cache (scale wave 1): the same (city, need, lang, radius, …) tuple
// otherwise re-runs 3 round trips per page view. Short TTL keeps "open now" honest.
// Failures are not cached (unstable_cache only stores resolved values).
const searchFacilitiesCached = unstable_cache(
  async (args: SearchArgs) => searchFacilitiesUncached(args),
  ["search-facilities-v1"],
  { revalidate: 60, tags: ["search"] },
);

export async function searchFacilities(args: SearchArgs): Promise<SearchResult[]> {
  return searchFacilitiesCached(args);
}

async function searchFacilitiesUncached(args: SearchArgs): Promise<SearchResult[]> {
  const { data, error } = await db().rpc("search_facilities", {
    p_lat: args.lat, p_lng: args.lng, p_need: args.need, p_lang: args.lang,
    p_open_now: args.openNow, p_max_minutes: args.maxMinutes,
    p_limit: args.limit ?? 20, p_include_unverified: args.includeUnverified ?? false,
    p_city_id: args.cityId ?? null,
  });
  if (error) throw error;
  const rows = (data ?? []) as SearchResult[];
  if (!rows.length) return rows;

  // Price hints: cheapest live declared price per facility for the need's likely service.
  const serviceForNeed: Record<string, string[]> = {
    gp: ["CONSULT_GP"], er: ["ER_VISIT_BASIC"], pediatric: ["CONSULT_GP"],
    dental: ["DENTAL_EMERGENCY_CONSULT"], womens: ["CONSULT_SPECIALIST"],
    injury: ["XRAY_LIMB", "MINOR_SUTURE"], other: ["CONSULT_GP"],
  };
  const codes = serviceForNeed[args.need] ?? ["CONSULT_GP"];
  const ids = rows.map((r) => r.id);
  const cityIdRes = await db().from("facilities").select("city_id").in("id", ids).limit(1);
  const cityId = cityIdRes.data?.[0]?.city_id as string | undefined;

  const [pricesRes, bandsRes] = await Promise.all([
    db().from("public_live_prices").select("facility_id,service_code,price_paise").in("facility_id", ids).in("service_code", codes),
    cityId
      ? db().from("public_price_bands").select("service_code,p25_paise,p75_paise,confidence").eq("city_id", cityId).in("service_code", codes).eq("patient_type", "all")
      : Promise.resolve({ data: [] as Band[] }),
  ]);
  const priceByFac = new Map<string, { service: string; price: number }>();
  for (const p of (pricesRes.data ?? []) as { facility_id: string; service_code: string; price_paise: number }[]) {
    const prev = priceByFac.get(p.facility_id);
    if (!prev || p.price_paise < prev.price) priceByFac.set(p.facility_id, { service: p.service_code, price: p.price_paise });
  }
  const bands = new Map<string, Band>();
  for (const b of (bandsRes.data ?? []) as Band[]) bands.set(b.service_code, b);

  return rows.map((r) => {
    const decl = priceByFac.get(r.id);
    const band = decl ? bands.get(decl.service) : undefined;
    return {
      ...r,
      distance_km: Number(r.distance_km),
      travel_min: Number(r.travel_min),
      price_hint: decl && band
        ? { low: band.p25_paise, high: band.p75_paise, confidence: band.confidence, service: band.service_name }
        : decl
          ? { low: decl.price, high: decl.price, confidence: "low", service: decl.service }
          : null,
    };
  });
}

// ------------------------------------------------------------------ facility detail (F-03, F-04)
export type FacilityDetail = {
  facility: FacilityPublic;
  prices: (LivePrice & { band?: Band | null })[];
  bands: Band[];
  evidence: Evidence[];
  slots: LangSlot[];
  insurers: ProviderInsurer[];
  practitioners: { full_name: string; registration_body: string; specialties: string[] }[];
};

export async function getFacilityDetail(id: string): Promise<FacilityDetail | null> {
  const { data: f, error } = await db().from("public_facilities").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!f) return null;
  const facility = f as FacilityPublic;

  const [pricesRes, bandsRes, evidenceRes, slotsRes, insurersRes, fpRes] = await Promise.all([
    db().from("public_live_prices").select("service_code,service_name,category,unit,sort,price_paise,inclusions,patient_type").eq("facility_id", id).eq("patient_type", "all").order("sort"),
    db().from("public_price_bands").select("service_code,service_name,p25_paise,p75_paise,n,confidence").eq("city_id", facility.city_id).eq("patient_type", "all"),
    db().from("public_evidence").select("type,collected_at,note").eq("facility_id", id).order("collected_at", { ascending: false }),
    db().from("public_language_slots").select("lang,dow,slot").eq("facility_id", id),
    db().from("public_provider_insurers").select("insurer_name,status,type").eq("facility_id", id).order("insurer_name"),
    db().from("facility_practitioners").select("practitioners(full_name,registration_body,specialties)").eq("facility_id", id),
  ]);

  const bands = (bandsRes.data ?? []) as Band[];
  const bandByCode = new Map(bands.map((b) => [b.service_code, b]));
  const prices = ((pricesRes.data ?? []) as LivePrice[]).map((p) => ({ ...p, band: bandByCode.get(p.service_code) ?? null }));

  type FP = { practitioners: { full_name: string; registration_body: string; specialties: string[] } | { full_name: string; registration_body: string; specialties: string[] }[] | null };
  const practitioners = ((fpRes.data ?? []) as unknown as FP[])
    .map((r) => (Array.isArray(r.practitioners) ? r.practitioners[0] : r.practitioners))
    .filter((p): p is { full_name: string; registration_body: string; specialties: string[] } => !!p);

  return {
    facility,
    prices,
    bands,
    evidence: (evidenceRes.data ?? []) as Evidence[],
    slots: (slotsRes.data ?? []) as LangSlot[],
    insurers: (insurersRes.data ?? []) as ProviderInsurer[],
    practitioners,
  };
}

// ------------------------------------------------------------------ cases (F-05)
const STATUS_EVENT: Record<string, string> = {
  NEW: "CASE_CREATED",
  TRIAGED: "COORDINATOR_ACCEPTED",
};

export async function createCase(input: {
  cityId: string; need: string; language: string; channel?: string;
  facilityId?: string | null; partnerId?: string | null;
  lat?: number | null; lng?: number | null; phone?: string | null;
}): Promise<CaseRow> {
  const payload: Record<string, unknown> = {
    city_id: input.cityId,
    channel: input.channel ?? "web",
    need: input.need,
    language: input.language,
    facility_id: input.facilityId ?? null,
    partner_id: input.partnerId ?? null,
  };
  if (input.lat != null && input.lng != null) {
    payload.location = `SRID=4326;POINT(${input.lng} ${input.lat})`;
  }
  const { data, error } = await db().from("cases").insert(payload).select("*").single();
  if (error) throw error;
  const row = data as CaseRow;

  if (input.phone) {
    const enc = encryptText(input.phone);
    await db().from("cases").update({ contact_encrypted: enc }).eq("id", row.id);
  }
  await addCaseEvent(row.id, "CASE_CREATED", "traveler", {
    need: input.need, language: input.language, channel: input.channel ?? "web",
  });
  if (input.facilityId) {
    await db().from("cases").update({ status: "PROVIDER_MATCHED" }).eq("id", row.id);
    await addCaseEvent(row.id, "PROVIDER_MATCHED", "traveler", { facility_id: input.facilityId });
  }
  return row;
}

export async function getCase(id: string): Promise<(CaseRow & { events: CaseEvent[] }) | null> {
  const { data, error } = await db().from("cases").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const c = data as CaseRow;
  const [cityRes, facRes, staffRes, eventsRes] = await Promise.all([
    db().from("cities").select("name").eq("id", c.city_id).maybeSingle(),
    c.facility_id ? db().from("facilities").select("name_en").eq("id", c.facility_id).maybeSingle() : Promise.resolve({ data: null }),
    c.assigned_to ? db().from("staff_users").select("display_name").eq("id", c.assigned_to).maybeSingle() : Promise.resolve({ data: null }),
    db().from("case_events").select("id,type,actor_type,payload,created_at").eq("case_id", id).order("created_at"),
  ]);
  return {
    ...c,
    city_name: (cityRes.data as { name?: string } | null)?.name,
    facility_name: (facRes.data as { name_en?: string } | null)?.name_en ?? null,
    assigned_name: (staffRes.data as { display_name?: string } | null)?.display_name ?? null,
    events: (eventsRes.data ?? []) as CaseEvent[],
  };
}

export async function addCaseEvent(
  caseId: string, type: string, actorType: "traveler" | "staff" | "system",
  payload: Record<string, unknown> = {}, actorId?: string | null,
): Promise<void> {
  const { error } = await db().from("case_events").insert({
    case_id: caseId, type, actor_type: actorType, payload, actor_id: actorId ?? null,
  });
  if (error) throw error;
}

/** Traveler-facing transitions: EN_ROUTE, ARRIVED (idempotent-ish, validated). */
export async function travelerTransition(caseId: string, to: "EN_ROUTE" | "ARRIVED"): Promise<CaseRow> {
  const c = await getCase(caseId);
  if (!c) throw new Error("Case not found");
  if (to === "EN_ROUTE" && !["PROVIDER_CONFIRMED", "PROVIDER_MATCHED", "TRIAGED"].includes(c.status)) {
    throw new Error(`Cannot mark en route from ${c.status}`);
  }
  if (to === "ARRIVED" && !["EN_ROUTE", "PROVIDER_CONFIRMED", "PROVIDER_MATCHED", "TRIAGED", "ARRIVED"].includes(c.status)) {
    throw new Error(`Cannot mark arrived from ${c.status}`);
  }
  if (c.status === to) return c;
  const { data, error } = await db().from("cases").update({ status: to, updated_at: new Date().toISOString() }).eq("id", caseId).select("*").single();
  if (error) throw error;
  await addCaseEvent(caseId, to, "traveler", {});
  return data as CaseRow;
}

/** Ops transitions. Every change writes an immutable case_events row + audit_logs row. */
export async function staffTransition(input: {
  caseId: string; to: string; staffId: string; staffName: string;
  facilityId?: string | null; outcomeCode?: string | null; note?: string;
}): Promise<CaseRow> {
  const c = await getCase(input.caseId);
  if (!c) throw new Error("Case not found");
  const allowed: Record<string, string[]> = {
    TRIAGED: ["NEW"],
    PROVIDER_MATCHED: ["NEW", "TRIAGED", "PROVIDER_CONFIRMED"],
    PROVIDER_CONFIRMED: ["TRIAGED", "PROVIDER_MATCHED"],
    EN_ROUTE: ["PROVIDER_CONFIRMED", "PROVIDER_MATCHED"],
    ARRIVED: ["EN_ROUTE", "PROVIDER_CONFIRMED", "PROVIDER_MATCHED", "TRIAGED"],
    ESCALATED_EMERGENCY: ["NEW", "TRIAGED", "PROVIDER_MATCHED", "PROVIDER_CONFIRMED", "EN_ROUTE", "ARRIVED"],
    CLOSED: ["NEW", "TRIAGED", "PROVIDER_MATCHED", "PROVIDER_CONFIRMED", "EN_ROUTE", "ARRIVED", "ESCALATED_EMERGENCY"],
    ABANDONED: ["NEW", "TRIAGED", "PROVIDER_MATCHED", "PROVIDER_CONFIRMED", "EN_ROUTE"],
  };
  if (!allowed[input.to]?.includes(c.status)) throw new Error(`Invalid transition ${c.status} → ${input.to}`);
  // Claim lock (scale wave 1): a case held by another coordinator cannot be moved.
  if (c.assigned_to && c.assigned_to !== input.staffId) {
    throw new Error(`Claimed by ${c.assigned_name ?? "another coordinator"} — release it there first`);
  }
  if (input.to === "CLOSED" && !input.outcomeCode) throw new Error("outcome_code is required to close a case");

  const patch: Record<string, unknown> = { status: input.to, updated_at: new Date().toISOString() };
  if (input.to === "TRIAGED" && !c.assigned_name) { patch.assigned_to = input.staffId; }
  if (input.to === "PROVIDER_MATCHED" && input.facilityId) patch.facility_id = input.facilityId;
  if (input.to === "CLOSED") { patch.outcome_code = input.outcomeCode; patch.closed_at = new Date().toISOString(); }

  const { data, error } = await db().from("cases").update(patch).eq("id", input.caseId).select("*").single();
  if (error) throw error;
  await addCaseEvent(input.caseId, input.to, "staff", { staff: input.staffName, ...(input.note ? { note: input.note } : {}), ...(input.facilityId ? { facility_id: input.facilityId } : {}) }, input.staffId);
  await db().from("audit_logs").insert({
    actor_type: "staff", actor_id: input.staffId, action: `case.${input.to.toLowerCase()}`,
    entity: "cases", entity_id: input.caseId, before: { status: c.status, facility_id: c.facility_id }, after: patch,
  });
  return data as CaseRow;
}

/** First page of the ops board: 100 most recent cases. `nextCursor` continues with older rows. */
export async function listActiveCases(): Promise<CaseRow[]> {
  const page = await listCasesPage(null);
  return page.cases;
}

export type CasesPage = { cases: CaseRow[]; nextCursor: string | null };

/**
 * Keyset-paginated case list (scale wave 2): `created_at` desc, tie-broken by id, so the
 * ops board never loads the whole table and paging stays O(page) however long the history.
 * `cursor` is the raw `created_at` of the last row of the previous page (ISO string).
 */
export async function listCasesPage(cursor: string | null, pageSize = 100): Promise<CasesPage> {
  let q = db().from("cases").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(pageSize + 1);
  if (cursor) q = q.lt("created_at", cursor);
  const { data, error } = await q;
  if (error) throw error;
  const all = (data ?? []) as CaseRow[];
  const rows = all.slice(0, pageSize);
  const nextCursor = all.length > pageSize ? rows[rows.length - 1]?.created_at ?? null : null;
  const cityIds = [...new Set(rows.map((r) => r.city_id))];
  const facIds = [...new Set(rows.map((r) => r.facility_id).filter(Boolean))] as string[];
  const staffIds = [...new Set(rows.map((r) => r.assigned_to).filter(Boolean))] as string[];
  const [cities, facs, staff] = await Promise.all([
    cityIds.length ? db().from("cities").select("id,name").in("id", cityIds) : Promise.resolve({ data: [] }),
    facIds.length ? db().from("facilities").select("id,name_en").in("id", facIds) : Promise.resolve({ data: [] }),
    staffIds.length ? db().from("staff_users").select("id,display_name").in("id", staffIds) : Promise.resolve({ data: [] }),
  ]);
  const cm = new Map(((cities.data ?? []) as { id: string; name: string }[]).map((x) => [x.id, x.name]));
  const fm = new Map(((facs.data ?? []) as { id: string; name_en: string }[]).map((x) => [x.id, x.name_en]));
  const sm = new Map(((staff.data ?? []) as { id: string; display_name: string }[]).map((x) => [x.id, x.display_name]));
  const cases = rows.map((r) => ({
    ...r,
    city_name: cm.get(r.city_id) ?? "",
    facility_name: r.facility_id ? fm.get(r.facility_id) ?? null : null,
    assigned_name: r.assigned_to ? sm.get(r.assigned_to) ?? null : null,
  }));
  return { cases, nextCursor };
}

export async function listStaff(): Promise<{ id: string; display_name: string; role: string }[]> {
  const { data } = await db().from("staff_users").select("id,display_name,role").eq("active", true).order("display_name");
  return (data ?? []) as { id: string; display_name: string; role: string }[];
}

// ------------------------------------------------------------------ contact encryption (at-rest for phone)
function key32(): Buffer {
  return createHash("sha256").update(serverEnv.handoffSecret()).digest();
}
// Stored in `bytea` columns → PostgREST expects the "\x<hex>" literal form.
export function encryptText(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key32(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return "\\x" + Buffer.concat([iv, tag, enc]).toString("hex");
}
export function decryptText(stored: string): string | null {
  try {
    const hex = stored.startsWith("\\x") ? stored.slice(2) : Buffer.from(stored, "base64").toString("hex");
    const buf = Buffer.from(hex, "hex");
    const iv = buf.subarray(0, 12), tag = buf.subarray(12, 28), enc = buf.subarray(28);
    const d = createDecipheriv("aes-256-gcm", key32(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ handoff pack (F-06)
export type HandoffPayload = {
  name?: string; age_band?: string; symptoms?: string; duration?: string;
  allergies?: string; medications?: string; pregnant?: string;
  insurer?: string; policy_no?: string; preferred_language: string;
};

export async function createHandoffPack(caseId: string, payload: HandoffPayload): Promise<{ token: string; expiresAt: string }> {
  const token = randomBytes(24).toString("base64url"); // 192-bit
  const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  const enc = encryptText(JSON.stringify(payload));
  const { error } = await db().from("handoff_packs").upsert({
    case_id: caseId, payload_encrypted: enc, token_hash: hashCode(token),
    expires_at: expiresAt, lang_out: payload.preferred_language || "en",
  }, { onConflict: "case_id" });
  if (error) throw error;
  await addCaseEvent(caseId, "HANDOFF_PACK_CREATED", "traveler", { expires_at: expiresAt });
  return { token, expiresAt };
}

export async function getHandoffPackByToken(token: string): Promise<
  { status: "ok"; payload: HandoffPayload; expiresAt: string; views: number } | { status: "expired" } | { status: "missing" }
> {
  const { data } = await db().from("handoff_packs").select("id,payload_encrypted,token_hash,expires_at").eq("token_hash", hashCode(token)).maybeSingle();
  if (!data) return { status: "missing" };
  if (new Date(data.expires_at) < new Date()) return { status: "expired" };
  await db().from("handoff_views").insert({ pack_id: data.id });
  const { count } = await db().from("handoff_views").select("id", { count: "exact", head: true }).eq("pack_id", data.id);
  const plain = decryptText(data.payload_encrypted as string);
  if (!plain) return { status: "missing" };
  return { status: "ok", payload: JSON.parse(plain) as HandoffPayload, expiresAt: data.expires_at, views: count ?? 1 };
}

// ------------------------------------------------------------------ bill capture + band recompute (F-07)
export async function submitBill(input: {
  caseId: string; totalPaise: number; patientType: "all" | "foreign" | "domestic";
  lineItems: { serviceCode: string; pricePaise: number }[];
  ratings?: { care?: number; priceClarity?: number; language?: number };
  shareConsent: boolean; note?: string;
}): Promise<{ observations: number }> {
  const c = await getCase(input.caseId);
  if (!c) throw new Error("Case not found");
  // Server-side gate mirroring the UI: a post-visit bill can only be filed once the
  // traveler has arrived (or the case is closed). Otherwise a stranger with a case id
  // could push fabricated price observations into the public price bands.
  const arrived = c.events.some((e) => e.type === "ARRIVED");
  const closed = c.status === "CLOSED" || c.status === "ABANDONED";
  if (!arrived && !closed) throw new Error("NOT_ARRIVED");

  const { data: bill, error: bErr } = await db().from("bills").insert({
    case_id: input.caseId, total_paise: input.totalPaise, status: "pending",
    delete_after: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
  }).select("id").single();
  if (bErr) throw bErr;

  let obsCount = 0;
  if (input.shareConsent && c.facility_id && input.lineItems.length) {
    const codes = input.lineItems.map((li) => li.serviceCode);
    const { data: svcs } = await db().from("services").select("id,code").in("code", codes);
    const smap = new Map(((svcs ?? []) as { id: string; code: string }[]).map((s) => [s.code, s.id]));
    const rows = input.lineItems
      .filter((li) => smap.has(li.serviceCode) && li.pricePaise > 0)
      .map((li) => ({
        bill_id: bill.id, facility_id: c.facility_id, service_id: smap.get(li.serviceCode)!,
        price_paise: li.pricePaise, patient_type: input.patientType === "all" ? "all" : input.patientType,
        status: "pending",
      }));
    if (rows.length) {
      // Insert as pending, then run the outlier check + auto-approve (pilot mode:
      // stands in for the O-03 ops review queue), then recompute affected bands.
      const { data: inserted, error } = await db().from("price_observations").insert(rows).select("id,service_id,price_paise");
      if (error) throw error;
      obsCount = inserted?.length ?? 0;

      const { data: bands } = await db().from("price_bands").select("service_id,p25_paise,p75_paise").eq("city_id", c.city_id);
      const bandByService = new Map(((bands ?? []) as { service_id: string; p25_paise: number; p75_paise: number }[]).map((b) => [b.service_id, b]));
      const touched = new Set<string>();
      for (const r of (inserted ?? []) as { id: string; service_id: string; price_paise: number }[]) {
        const band = bandByService.get(r.service_id);
        const mid = band ? (band.p25_paise + band.p75_paise) / 2 : 0;
        const isOutlier = !!band && (r.price_paise > 3 * mid || r.price_paise < 0.2 * mid);
        await db().from("price_observations").update({ status: isOutlier ? "outlier" : "approved" }).eq("id", r.id);
        if (!isOutlier) touched.add(r.service_id);
      }
      // Queued recompute (scale wave 2): one debounced row per (city, service); the
      // pg_cron drain runs every 5 minutes so a bill write never pays for percentiles.
      for (const serviceId of touched) await enqueueBandRecompute(c.city_id, serviceId);
    }
  }

  if (input.ratings) {
    await db().from("feedback").upsert({
      case_id: input.caseId,
      care_rating: input.ratings.care ?? null,
      price_clarity: input.ratings.priceClarity ?? null,
      language_rating: input.ratings.language ?? null,
      private_note: input.note?.slice(0, 140) ?? null,
      share_price_consent: input.shareConsent,
    }, { onConflict: "case_id" });
  }
  return { observations: obsCount };
}

// ------------------------------------------------------------------ partners (F-11)
export async function getPartnerBySlug(slug: string) {
  const { data } = await db().from("partners").select("id,slug,name,type,city_id,active").eq("slug", slug).eq("active", true).maybeSingle();
  if (!data) return null;
  const [geoRes, cityRes, statsRes] = await Promise.all([
    db().rpc("partner_point", { p_id: data.id }),
    db().from("cities").select("id,slug,name,emergency_numbers").eq("id", data.city_id).maybeSingle(),
    db().from("cases").select("id", { count: "exact", head: true }).eq("partner_id", data.id),
  ]);
  const pt = (geoRes.data as { lat: number; lng: number }[] | null)?.[0];
  return { ...data, lat: pt?.lat ?? null, lng: pt?.lng ?? null, city: cityRes.data, cases_opened: statsRes.count ?? 0 };
}

// ------------------------------------------------------------------ cached public facility detail (ISR data layer)
// Provider pages are statically revalidated (see app/provider/[id]/page.tsx). The
// data fetch is cached separately so pages stay statically rendered even when they
// read `searchParams`. Unknown ids are cached as null too, so a scan of fake ids
// does not hit the database.
export const getFacilityDetailCached = unstable_cache(
  async (id: string) => getFacilityDetail(id).catch(() => null),
  ["facility-detail-v1"],
  { revalidate: 3600, tags: ["facilities"] },
);

/** Ids of every live facility — used to pre-render the provider pages (ISR). */
export async function listLiveFacilityIds(): Promise<string[]> {
  const { data, error } = await db().from("facilities").select("id").eq("status", "live").limit(500);
  if (error) throw error;
  return ((data ?? []) as { id: string }[]).map((r) => r.id);
}

// ------------------------------------------------------------------ case claim / release (scale wave 1)
// Optimistic claim: the DB only assigns when the case is still unowned, so two
// coordinators cannot both take the same case. Returns { claimed: false, holder }
// when someone else already holds it.
export async function claimCase(caseId: string, staffId: string, staffName: string): Promise<{ claimed: boolean; holder: string | null }> {
  const { data, error } = await db().rpc("claim_case", { p_case_id: caseId, p_staff_id: staffId });
  if (error) {
    if ((error.message ?? "").includes("ALREADY_CLAIMED")) {
      const { data: row } = await db().from("cases").select("assigned_to").eq("id", caseId).maybeSingle();
      const holderId = (row as { assigned_to: string | null } | null)?.assigned_to ?? null;
      let holder: string | null = null;
      if (holderId) {
        const { data: s } = await db().from("staff_users").select("display_name").eq("id", holderId).maybeSingle();
        holder = (s as { display_name: string } | null)?.display_name ?? null;
      }
      return { claimed: false, holder };
    }
    throw error;
  }
  const row = (Array.isArray(data) ? data[0] : data) as { assigned_to: string | null } | null;
  if (row && row.assigned_to && row.assigned_to !== staffId) {
    return { claimed: false, holder: null };
  }
  await addCaseEvent(caseId, "CLAIMED", "staff", { staff: staffName }, staffId);
  return { claimed: true, holder: staffName };
}

export async function releaseCase(caseId: string, staffId: string, staffName: string): Promise<void> {
  const { error } = await db().rpc("release_case", { p_case_id: caseId, p_staff_id: staffId });
  if (error) throw error;
  await addCaseEvent(caseId, "RELEASED", "staff", { staff: staffName }, staffId);
}

// ------------------------------------------------------------------ price band recompute helpers (RPC)
export async function recomputeBand(cityId: string, serviceId: string): Promise<void> {
  await db().rpc("recompute_band", { p_city_id: cityId, p_service_id: serviceId });
}

/** Debounced: mark (city, service) dirty; the pg_cron drain recomputes it after 5 quiet minutes. */
export async function enqueueBandRecompute(cityId: string, serviceId: string): Promise<void> {
  const { error } = await db().rpc("enqueue_band_recompute", { p_city_id: cityId, p_service_id: serviceId });
  if (error) throw error;
}

/** Fixed-window rate limit (scale wave 2). Returns false when the caller is over the limit. */
export async function rateLimitHit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await db().rpc("rate_limit_hit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) return true; // fail open: a broken limiter must not take the hotline flow down
  return data === true;
}
