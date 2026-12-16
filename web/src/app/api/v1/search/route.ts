import { searchFacilities, getCityBySlug } from "@/lib/queries";
import { json, badRequest, num, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const NEEDS = new Set(["gp", "er", "pediatric", "dental", "womens", "injury", "other"]);
const LANGS = new Set(["en", "hi", "ta", "ru", "mr"]);

/**
 * GET /api/v1/search?lat&lng&need&lang&open=1&min=20&city=slug
 * Same ranking as the website: verification tier → language staffed now → travel time.
 * Never pay-to-rank; only live, verified facilities come back (search_facilities RPC).
 */
export async function GET(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const lat = num(sp.get("lat"), NaN), lng = num(sp.get("lng"), NaN);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return badRequest("lat and lng are required numbers");
    }
    const need = NEEDS.has(sp.get("need") ?? "") ? (sp.get("need") as string) : "other";
    const lang = LANGS.has(sp.get("lang") ?? "") ? (sp.get("lang") as string) : "en";
    const openNow = sp.get("open") !== "0";
    const maxMinutes = Math.min(Math.max(num(sp.get("min"), 20), 5), 60);
    const citySlug = sp.get("city") ?? "";
    const city = citySlug ? await getCityBySlug(citySlug) : null;

    const results = await searchFacilities({
      lat, lng, need, lang, openNow, maxMinutes,
      limit: Math.min(Math.max(num(sp.get("limit"), 20), 1), 50),
      cityId: city?.id ?? null,
    });
    return json({ ok: true, city: city ? { slug: city.slug, name: city.name } : null, results });
  } catch (e) {
    return publicError("search", e);
  }
}
