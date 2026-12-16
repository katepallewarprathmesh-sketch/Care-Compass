import { z } from "zod";
import { createCase, getCityBySlug } from "@/lib/queries";
import { json, badRequest, apiOverLimit, publicError, notFound } from "@/lib/api-helpers";
import { db } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

const Body = z.object({
  citySlug: z.string().min(2).max(40),
  need: z.enum(["gp", "er", "pediatric", "dental", "womens", "injury", "other"]),
  language: z.string().min(2).max(2),
  channel: z.enum(["web", "voice", "whatsapp", "partner"]).optional(),
  facilityId: z.string().uuid().optional().nullable(),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
});

/** POST /api/v1/cases — open a case with a coordinator (same rules as the website). */
export async function POST(req: Request) {
  try {
    if (await apiOverLimit("create_case", 6, 600)) {
      return json({ ok: false, error: "Too many requests — please wait a few minutes and try again." }, { status: 429 });
    }
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return badRequest("Please check the details and try again.");
    const d = parsed.data;

    const city = await getCityBySlug(d.citySlug);
    if (!city || !city.active) return notFound("That city is not covered yet.");

    // A facility (when supplied) must exist and be live in that city.
    if (d.facilityId) {
      const { data: f } = await db().from("facilities").select("id,city_id,status").eq("id", d.facilityId).maybeSingle();
      const row = f as { city_id: string; status: string } | null;
      if (!row || row.status !== "live" || row.city_id !== city.id) return badRequest("That place is not available.");
    }

    const row = await createCase({
      cityId: city.id, need: d.need, language: d.language,
      channel: d.channel ?? "web", facilityId: d.facilityId ?? null,
      partnerId: null, lat: d.lat ?? null, lng: d.lng ?? null,
      phone: d.phone || null,
    });
    return json({ ok: true, caseId: row.id }, { status: 201 });
  } catch (e) {
    return publicError("create-case", e);
  }
}
