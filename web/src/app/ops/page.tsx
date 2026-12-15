import { listActiveCases, listStaff } from "@/lib/queries";
import { isOpsAuthed } from "@/app/actions";
import { db } from "@/lib/supabase-admin";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import OpsLogin from "@/components/OpsLogin";
import OpsConsole from "@/components/OpsConsole";
import OpsTabs from "@/components/OpsTabs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coordinator console" };

export default async function OpsPage() {
  const authed = await isOpsAuthed();
  if (!authed) {
    return (
      <>
        <EmergencyBar />
        <AppBar title="Coordinator console" back="/" />
        <main className="wrap page"><OpsLogin /></main>
      </>
    );
  }

  const [cases, staff] = await Promise.all([listActiveCases(), listStaff()]);
  const [{ count: facilitiesCount }, { count: flagsCount }, { count: bandsCount }, { count: evidenceCount }] = await Promise.all([
    db().from("facilities").select("id", { count: "exact", head: true }).eq("status", "live"),
    db().from("provider_flags").select("id", { count: "exact", head: true }).eq("status", "open"),
    db().from("price_bands").select("id", { count: "exact", head: true }),
    db().from("verification_evidence").select("id", { count: "exact", head: true }),
  ]);

  return (
    <>
      <EmergencyBar />
      <AppBar title="Coordinator console" back="/" />
      <main className="wide page">
        <div className="row wrap" style={{ gap: 10, marginBottom: 14 }}>
          <div className="card grow" style={{ minWidth: 150 }}>
            <div className="tiny h-muted strong" style={{ textTransform: "uppercase", letterSpacing: ".05em" }}>Open cases</div>
            <div className="strong" style={{ fontSize: 28 }}>{cases.filter((c) => !["CLOSED", "ABANDONED"].includes(c.status)).length}</div>
          </div>
          <div className="card grow" style={{ minWidth: 150 }}>
            <div className="tiny h-muted strong" style={{ textTransform: "uppercase", letterSpacing: ".05em" }}>Live facilities</div>
            <div className="strong" style={{ fontSize: 28 }}>{facilitiesCount ?? 0}</div>
          </div>
          <div className="card grow" style={{ minWidth: 150 }}>
            <div className="tiny h-muted strong" style={{ textTransform: "uppercase", letterSpacing: ".05em" }}>Open flags</div>
            <div className="strong" style={{ fontSize: 28, color: (flagsCount ?? 0) > 0 ? "var(--danger)" : undefined }}>{flagsCount ?? 0}</div>
          </div>
          <div className="card grow" style={{ minWidth: 150 }}>
            <div className="tiny h-muted strong" style={{ textTransform: "uppercase", letterSpacing: ".05em" }}>Price bands</div>
            <div className="strong" style={{ fontSize: 28 }}>{bandsCount ?? 0}</div>
          </div>
          <div className="card grow" style={{ minWidth: 150 }}>
            <div className="tiny h-muted strong" style={{ textTransform: "uppercase", letterSpacing: ".05em" }}>Evidence items</div>
            <div className="strong" style={{ fontSize: 28 }}>{evidenceCount ?? 0}</div>
          </div>
        </div>
        <OpsTabs />
        <OpsConsole initialCases={cases} staff={staff} />
      </main>
    </>
  );
}
