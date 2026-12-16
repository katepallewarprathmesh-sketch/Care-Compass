import Link from "next/link";
import { EmergencyBar, AppBar, TierBadge } from "@/components/EmergencyBar";
import { isOpsAuthed } from "@/lib/ops-auth";
import OpsLogin from "@/components/OpsLogin";
import OpsTabs from "@/components/OpsTabs";
import { db } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verification queue · Coordinator console" };

const DAY = 86400000;
function daysUntil(iso: string | null) {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - Date.now()) / DAY);
}

export default async function VerificationQueuePage() {
  if (!(await isOpsAuthed())) {
    return (<><EmergencyBar /><AppBar title="Verification queue" back="/" /><main className="wrap page"><OpsLogin /></main></>);
  }
  const { data: facs } = await db()
    .from("facilities")
    .select("id,name_en,city_id,tier,status,verified_until,last_verified_at")
    .in("status", ["live", "submitted"])
    .order("verified_until", { ascending: true, nullsFirst: true })
    .limit(100);
  const rows = (facs ?? []) as { id: string; name_en: string; city_id: string; tier: number; status: string; verified_until: string | null; last_verified_at: string | null }[];
  const cityIds = [...new Set(rows.map((r) => r.city_id))];
  const { data: cities } = cityIds.length ? await db().from("cities").select("id,name").in("id", cityIds) : { data: [] };
  const cm = new Map(((cities ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));

  const expired = rows.filter((r) => r.verified_until && new Date(r.verified_until) < new Date());
  const dueSoon = rows.filter((r) => { const d = daysUntil(r.verified_until); return d !== null && d >= 0 && d <= 30; });
  const submitted = rows.filter((r) => r.status === "submitted");

  const Section = ({ title, list, tone }: { title: string; list: typeof rows; tone?: "danger" | "warn" }) => (
    <section className="card stack mt2">
      <div className="row between">
        <h3 style={{ margin: 0 }}>{title}</h3>
        <span className={`badge ${tone === "danger" ? "t0" : tone === "warn" ? "warn" : "neutral"}`}>{list.length}</span>
      </div>
      {list.length === 0 && <p className="small h-muted mb0">Nothing here.</p>}
      {list.map((r) => {
        const d = daysUntil(r.verified_until);
        return (
          <div key={r.id} className="row between wrap" style={{ gap: 10, padding: "8px 0", borderTop: "1px solid var(--line)" }}>
            <div className="grow">
              <div className="strong small">{r.name_en}</div>
              <div className="tiny h-muted">{cm.get(r.city_id)} · tier {r.tier} · {d === null ? "no expiry set" : d < 0 ? `expired ${Math.abs(d)} days ago` : `expires in ${d} days`}</div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <TierBadge tier={r.tier} />
              <Link href={`/provider/${r.id}`} className="btn sm secondary">Open profile</Link>
            </div>
          </div>
        );
      })}
    </section>
  );

  return (
    <>
      <EmergencyBar />
      <AppBar title="Verification queue" back="/ops" />
      <main className="wide page">
        <OpsTabs />
        <div className="note info small">
          Per §F-09: 180-day expiry auto-downgrades a tier; 2 confirmed serious flags suspend the listing pending review. Evidence types required — Tier 1: registry check + licence doc · Tier 2: phone confirm, day+night language test, site visit/photo, rate-board photo.
        </div>
        <Section title="Expired — should already be downgraded & hidden from default search" list={expired} tone="danger" />
        <Section title="Due for re-verification within 30 days" list={dueSoon} tone="warn" />
        <Section title="Submitted — awaiting review" list={submitted} />
      </main>
    </>
  );
}
