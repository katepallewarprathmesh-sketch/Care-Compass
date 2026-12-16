import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import { isOpsAuthed } from "@/lib/ops-auth";
import OpsLogin from "@/components/OpsLogin";
import OpsTabs from "@/components/OpsTabs";
import { db } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Flags · Coordinator console" };

const TYPE_LABEL: Record<string, string> = {
  overcharge: "Overcharge", misrepresentation: "Listing wrong", refused_care: "Refused care",
  wrong_info: "Wrong info", other: "Other",
};

export default async function FlagsPage() {
  if (!(await isOpsAuthed())) {
    return (<><EmergencyBar /><AppBar title="Flags" back="/" /><main className="wrap page"><OpsLogin /></main></>);
  }
  const { data } = await db().from("provider_flags").select("id,facility_id,source,type,severity,status,note,created_at").order("created_at", { ascending: false }).limit(100);
  const flags = (data ?? []) as { id: string; facility_id: string; source: string; type: string; severity: number; status: string; note: string | null; created_at: string }[];
  const fids = [...new Set(flags.map((f) => f.facility_id))];
  const { data: facs } = fids.length ? await db().from("facilities").select("id,name_en,tier").in("id", fids) : { data: [] };
  const fm = new Map(((facs ?? []) as { id: string; name_en: string }[]).map((f) => [f.id, f.name_en]));

  return (
    <>
      <EmergencyBar />
      <AppBar title="Flags" back="/ops" />
      <main className="wide page">
        <OpsTabs />
        {flags.length === 0 ? (
          <div className="card stack">
            <h3>No flags yet</h3>
            <p className="small h-muted mb0">When a traveller taps &ldquo;Report a problem&rdquo; on a listing, it lands here. Two confirmed serious flags suspend a listing pending review.</p>
          </div>
        ) : (
          <div className="card stack">
            {flags.map((f) => (
              <div key={f.id} className="row between wrap" style={{ gap: 10, padding: "8px 0", borderTop: "1px solid var(--line)" }}>
                <div className="grow">
                  <div className="strong small">{fm.get(f.facility_id) ?? "Unknown facility"} — {TYPE_LABEL[f.type] ?? f.type}</div>
                  <div className="tiny h-muted">{new Date(f.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST · by {f.source} · severity {f.severity}/5</div>
                  {f.note && <div className="small mt1">&ldquo;{f.note}&rdquo;</div>}
                </div>
                <span className={`badge ${f.status === "open" ? "warn" : f.status === "confirmed" ? "t0" : "neutral"}`}>{f.status}</span>
              </div>
            ))}
          </div>
        )}
        <p className="tiny h-muted mt2">Flag review decisions (confirm / dismiss) and the suspension workflow are on the roadmap; the data model and audit fields are ready.</p>
      </main>
    </>
  );
}
