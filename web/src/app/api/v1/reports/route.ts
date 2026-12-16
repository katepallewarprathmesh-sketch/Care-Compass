import { z } from "zod";
import { json, badRequest, apiOverLimit, publicError } from "@/lib/api-helpers";
import { db } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

const Body = z.object({
  facilityId: z.string().uuid(),
  type: z.enum(["overcharge", "misrepresentation", "refused_care", "wrong_info", "other"]),
  note: z.string().max(280).optional(),
});

/** POST /api/v1/reports — traveler flags a listing (F-03). */
export async function POST(req: Request) {
  try {
    if (await apiOverLimit("report_provider", 5, 3600)) {
      return json({ ok: false, error: "Too many reports from this connection — try again later." }, { status: 429 });
    }
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return badRequest("Check the report.");
    const { error } = await db().from("provider_flags").insert({
      facility_id: parsed.data.facilityId, source: "traveler", type: parsed.data.type,
      severity: parsed.data.type === "refused_care" || parsed.data.type === "overcharge" ? 3 : 2,
      note: parsed.data.note?.slice(0, 280) ?? null,
    });
    if (error) return publicError("report", error);
    return json({ ok: true }, { status: 201 });
  } catch (e) {
    return publicError("report", e);
  }
}
