"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createCase, createHandoffPack, staffTransition, travelerTransition, submitBill,
  nearestCity, addCaseEvent, listStaff, getCase, searchFacilities, claimCase, releaseCase,
  rateLimitHit, listCasesPage,
} from "@/lib/queries";
import { db } from "@/lib/supabase-admin";
import { serverEnv } from "@/lib/env";

// ---------------------------------------------------------------- rate limits (scale wave 2)
// Fixed-window counters in Postgres keyed by client IP + action. Fails open:
// a broken limiter must never take the emergency/coordinator flow down.
async function overLimit(action: string, limit: number, windowSeconds: number): Promise<boolean> {
  const ip = (await getReqIpHash()) ?? "noip";
  const ok = await rateLimitHit(`${action}:${ip}`, limit, windowSeconds);
  return !ok;
}

// ---------------------------------------------------------------- city match
export async function matchCityAction(lat: number, lng: number) {
  const res = await nearestCity(lat, lng);
  if (!res) return { ok: false as const };
  return { ok: true as const, city: res.city, km: Math.round(res.km), covered: res.covered };
}

// ---------------------------------------------------------------- emergency ER shortlist (F-01)
export async function emergencyErListAction(cityId: string) {
  const { data: city } = await db().from("public_cities").select("lat,lng").eq("id", cityId).maybeSingle();
  const lat = city?.lat ?? 0, lng = city?.lng ?? 0;
  const rows = await searchFacilities({ lat, lng, need: "er", lang: "en", openNow: true, maxMinutes: 60, limit: 3 });
  return {
    ok: true as const,
    ers: rows.map((r) => ({ id: r.id, name_en: r.name_en, address_en: r.address_en, phone_public: r.phone_public, travel_min: r.travel_min })),
  };
}

// ---------------------------------------------------------------- create case (F-05)
const CreateCaseSchema = z.object({
  cityId: z.string().uuid(),
  need: z.enum(["gp", "er", "pediatric", "dental", "womens", "injury", "other"]),
  language: z.string().min(2).max(2),
  channel: z.enum(["web", "voice", "whatsapp", "partner"]).optional(),
  facilityId: z.string().uuid().optional().nullable(),
  partnerId: z.string().uuid().optional().nullable(),
  lat: z.coerce.number().optional().nullable(),
  lng: z.coerce.number().optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
});

export async function createCaseAction(input: z.input<typeof CreateCaseSchema>) {
  if (await overLimit("create_case", 6, 600)) return { ok: false as const, error: "Too many requests — please wait a few minutes and try again." };
  const parsed = CreateCaseSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Please check the form and try again." };
  const d = parsed.data;
  const row = await createCase({
    cityId: d.cityId, need: d.need, language: d.language as string,
    channel: d.channel ?? "web", facilityId: d.facilityId ?? null,
    partnerId: d.partnerId ?? null, lat: d.lat ?? null, lng: d.lng ?? null,
    phone: d.phone || null,
  });
  return { ok: true as const, caseId: row.id };
}

// ---------------------------------------------------------------- traveler transitions
export async function travelerTransitionAction(caseId: string, to: "EN_ROUTE" | "ARRIVED") {
  try {
    await travelerTransition(caseId, to);
    revalidatePath(`/case/${caseId}`);
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Could not update" };
  }
}

// ---------------------------------------------------------------- handoff pack (F-06)
const HandoffSchema = z.object({
  name: z.string().max(80).optional(),
  age_band: z.string().max(20).optional(),
  symptoms: z.string().max(280).optional(),
  duration: z.string().max(60).optional(),
  allergies: z.string().max(200).optional(),
  medications: z.string().max(200).optional(),
  pregnant: z.string().max(20).optional(),
  insurer: z.string().max(80).optional(),
  policy_no: z.string().max(60).optional(),
  preferred_language: z.string().max(2).default("en"),
});

export async function createHandoffAction(caseId: string, formData: FormData) {
  if (await overLimit("create_handoff", 10, 600)) return { ok: false as const, error: "Too many requests — please wait a few minutes." };
  const raw = Object.fromEntries(formData.entries());
  const parsed = HandoffSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, error: "Some fields are too long. Shorten and try again." };
  const { token, expiresAt } = await createHandoffPack(caseId, parsed.data);
  revalidatePath(`/case/${caseId}`);
  return { ok: true as const, token, expiresAt, url: `/pack/${token}` };
}

// ---------------------------------------------------------------- bill capture (F-07)
const BillSchema = z.object({
  total: z.coerce.number().min(1).max(10_000_000),
  patientType: z.enum(["all", "foreign", "domestic"]),
  shareConsent: z.boolean(),
  care: z.coerce.number().min(1).max(5).optional(),
  priceClarity: z.coerce.number().min(1).max(5).optional(),
  language: z.coerce.number().min(1).max(5).optional(),
  note: z.string().max(140).optional(),
  items: z.string(), // JSON string [{serviceCode, rupees}]
});

export async function submitBillAction(caseId: string, formData: FormData) {
  if (await overLimit("submit_bill", 10, 600)) return { ok: false as const, error: "Too many requests — please wait a few minutes." };
  const raw = Object.fromEntries(formData.entries()) as Record<string, string>;
  const itemsRaw = (() => { try { return JSON.parse(raw.items || "[]"); } catch { return []; } })() as unknown as { serviceCode: string; rupees: number }[];
  const parsed = BillSchema.safeParse({
    total: raw.total, patientType: raw.patientType || "all",
    shareConsent: raw.shareConsent === "on" || raw.shareConsent === "true",
    care: raw.care || undefined, priceClarity: raw.priceClarity || undefined,
    language: raw.language || undefined, note: raw.note || undefined,
    items: raw.items || "[]",
  });
  if (!parsed.success) return { ok: false as const, error: "Please enter a valid total amount." };
  const d = parsed.data;
  try {
    const res = await submitBill({
      caseId, totalPaise: Math.round(d.total * 100), patientType: d.patientType,
      lineItems: itemsRaw.filter((i) => i.serviceCode && i.rupees > 0).map((i) => ({ serviceCode: i.serviceCode, pricePaise: Math.round(i.rupees * 100) })),
      ratings: d.care || d.priceClarity || d.language ? { care: d.care, priceClarity: d.priceClarity, language: d.language } : undefined,
      shareConsent: d.shareConsent, note: d.note,
    });
    revalidatePath(`/case/${caseId}`);
    return { ok: true as const, observations: res.observations };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Could not save" };
  }
}

// ---------------------------------------------------------------- ops auth (demo PIN — replace with real staff auth at pilot)
function pinHash(pin: string): string {
  // simple deterministic digest for the demo cookie; real auth is OTP+JWT per spec §7.2
  let h = 0;
  for (const ch of pin + "|carecompass-ops-demo") h = (Math.imul(31, h) + ch.charCodeAt(0)) | 0;
  return String(h);
}

export async function opsLoginAction(pin: string) {
  if (await overLimit("ops_login", 10, 600)) return { ok: false as const, error: "Too many attempts — wait a few minutes." };
  if (pin !== serverEnv.opsPin()) return { ok: false as const, error: "Wrong PIN" };
  const c = await cookies();
  c.set("cc_ops", pinHash(pin), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
  return { ok: true as const };
}

export async function opsLogoutAction() {
  const c = await cookies();
  c.delete("cc_ops");
  return { ok: true as const };
}

export async function isOpsAuthed(): Promise<boolean> {
  const c = await cookies();
  return c.get("cc_ops")?.value === pinHash(serverEnv.opsPin());
}

// ---------------------------------------------------------------- staff transitions (F-05 / F-09)
const StaffTransitionSchema = z.object({
  caseId: z.string().uuid(),
  to: z.enum(["TRIAGED", "PROVIDER_MATCHED", "PROVIDER_CONFIRMED", "EN_ROUTE", "ARRIVED", "ESCALATED_EMERGENCY", "CLOSED", "ABANDONED"]),
  staffId: z.string().uuid().optional(),
  facilityId: z.string().uuid().optional().nullable(),
  outcomeCode: z.enum(["seen", "referred_er", "emergency", "no_show", "self_resolved", "unreachable"]).optional().nullable(),
  note: z.string().max(280).optional(),
});

export async function staffTransitionAction(input: z.input<typeof StaffTransitionSchema>) {
  if (!(await isOpsAuthed())) return { ok: false as const, error: "Not signed in" };
  const parsed = StaffTransitionSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Check the form." };
  const d = parsed.data;
  try {
    const staff = await listStaff();
    const me = d.staffId ? staff.find((s) => s.id === d.staffId) : staff.find((s) => s.role === "coordinator");
    if (!me) return { ok: false as const, error: "No staff user found" };
    await staffTransition({
      caseId: d.caseId, to: d.to, staffId: me.id, staffName: me.display_name,
      facilityId: d.facilityId ?? undefined, outcomeCode: d.outcomeCode ?? undefined, note: d.note,
    });
    revalidatePath("/ops");
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Failed" };
  }
}

// ---------------------------------------------------------------- claim / release (scale wave 1)
// Prevents two coordinators from working the same case: the claim is an atomic
// conditional update in the database, not a read-then-write in the app.
export async function claimCaseAction(caseId: string, staffId?: string) {
  if (!(await isOpsAuthed())) return { ok: false as const, error: "Not signed in" };
  try {
    const staff = await listStaff();
    const me = staffId ? staff.find((s) => s.id === staffId) : staff.find((s) => s.role === "coordinator");
    if (!me) return { ok: false as const, error: "No staff user found" };
    const res = await claimCase(caseId, me.id, me.display_name);
    if (!res.claimed) {
      return { ok: false as const, error: res.holder ? `Already claimed by ${res.holder}` : "Already claimed by another coordinator", alreadyClaimed: true as const };
    }
    revalidatePath("/ops");
    return { ok: true as const, staffName: me.display_name };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Could not claim case" };
  }
}

export async function releaseCaseAction(caseId: string, staffId?: string) {
  if (!(await isOpsAuthed())) return { ok: false as const, error: "Not signed in" };
  try {
    const staff = await listStaff();
    const me = staffId ? staff.find((s) => s.id === staffId) : staff.find((s) => s.role === "coordinator");
    if (!me) return { ok: false as const, error: "No staff user found" };
    await releaseCase(caseId, me.id, me.display_name);
    revalidatePath("/ops");
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Could not release case" };
  }
}

// ---------------------------------------------------------------- ops board: keyset "load more" (scale wave 2)
export async function loadMoreCasesAction(cursor: string | null) {
  if (!(await isOpsAuthed())) return { ok: false as const, error: "Not signed in" };
  try {
    const page = await listCasesPage(cursor, 100);
    return { ok: true as const, cases: page.cases, nextCursor: page.nextCursor };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Could not load older cases" };
  }
}

// ---------------------------------------------------------------- ops helpers
export async function opsCaseDetailAction(caseId: string) {
  if (!(await isOpsAuthed())) return { ok: false as const, error: "Not signed in" };
  const c = await getCase(caseId);
  if (!c) return { ok: false as const, error: "Not found" };
  return { ok: true as const, case: c };
}

export async function opsAddNoteAction(caseId: string, note: string) {
  if (!(await isOpsAuthed())) return { ok: false as const, error: "Not signed in" };
  const c = await getCase(caseId);
  if (!c) return { ok: false as const, error: "Not found" };
  await addCaseEvent(caseId, "NOTE_ADDED", "staff", { note: note.slice(0, 280) });
  revalidatePath("/ops");
  return { ok: true as const };
}

export async function opsSearchFacilitiesAction(q: string) {
  const like = q.replace(/[%_]/g, "");
  const { data } = await db().from("facilities").select("id,name_en").eq("status", "live").ilike("name_en", `%${like}%`).order("tier", { ascending: false }).limit(8);
  return { ok: true as const, facilities: (data ?? []) as { id: string; name_en: string }[] };
}

// request headers helper for IP hashing (handoff views etc.)
export async function getReqIpHash(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
  if (!ip) return null;
  let x = 0;
  for (const ch of ip) x = (Math.imul(31, x) + ch.charCodeAt(0)) | 0;
  return String(x);
}

export async function redirectToCase(caseId: string, followup?: string) {
  redirect(followup ?? `/case/${caseId}`);
}

// ---------------------------------------------------------------- provider flags (F-03)
const ReportSchema = z.object({
  facilityId: z.string().uuid(),
  type: z.enum(["overcharge", "misrepresentation", "refused_care", "wrong_info", "other"]),
  note: z.string().max(280).optional(),
});
export async function reportProviderAction(input: z.input<typeof ReportSchema>) {
  if (await overLimit("report_provider", 5, 3600)) return { ok: false as const, error: "Too many reports from this connection — try again later." };
  const parsed = ReportSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Check the form" };
  const { error } = await db().from("provider_flags").insert({
    facility_id: parsed.data.facilityId, source: "traveler", type: parsed.data.type,
    severity: parsed.data.type === "refused_care" || parsed.data.type === "overcharge" ? 3 : 2,
    note: parsed.data.note?.slice(0, 280) ?? null,
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}
