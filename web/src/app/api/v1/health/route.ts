import { json } from "@/lib/api-helpers";
import { db } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

/** GET /api/v1/health — liveness + DB reachability for the mobile client's retry UX. */
export async function GET() {
  try {
    const { error } = await db().from("cities").select("id", { count: "exact", head: true }).limit(1);
    return json({ ok: !error, db: !error, ts: new Date().toISOString() });
  } catch {
    return json({ ok: false, db: false, ts: new Date().toISOString() }, { status: 503 });
  }
}
