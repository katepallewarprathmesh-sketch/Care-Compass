import { getFacilityDetailCached } from "@/lib/queries";
import { json, notFound, isUuid, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

/** GET /api/v1/facilities/:id — public profile: verified place, price bands, evidence, language slots. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Facility not found");
    const detail = await getFacilityDetailCached(id);
    if (!detail) return notFound("Facility not found");
    return json({ ok: true, ...detail }, { cache: "public, max-age=60, stale-while-revalidate=300" });
  } catch (e) {
    return publicError("facility", e);
  }
}
