import { getCities } from "@/lib/queries";
import { json, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

/** GET /api/v1/cities — active cities in rollout order (Maharashtra first), with emergency numbers. */
export async function GET() {
  try {
    const cities = await getCities();
    return json({ ok: true, cities }, { cache: "public, max-age=60, stale-while-revalidate=300" });
  } catch (e) {
    return publicError("cities", e);
  }
}
