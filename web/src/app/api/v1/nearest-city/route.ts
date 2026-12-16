import { nearestCity, CITY_COVERAGE_KM } from "@/lib/queries";
import { json, badRequest, num, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

/** GET /api/v1/nearest-city?lat=..&lng=.. — nearest active city + whether it's within coverage. */
export async function GET(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const lat = num(sp.get("lat"), NaN), lng = num(sp.get("lng"), NaN);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return badRequest("lat and lng are required numbers");
    }
    const n = await nearestCity(lat, lng);
    if (!n) return json({ ok: true, city: null, km: null, covered: false, coverageKm: CITY_COVERAGE_KM });
    return json({ ok: true, city: n.city, km: Math.round(n.km), covered: n.covered, coverageKm: CITY_COVERAGE_KM });
  } catch (e) {
    return publicError("nearest-city", e);
  }
}
