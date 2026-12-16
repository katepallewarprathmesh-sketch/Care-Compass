import { listCasesPage, listStaff } from "@/lib/queries";
import { isOpsAuthed } from "@/lib/ops-auth";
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

  const [page, staff] = await Promise.all([listCasesPage(null, 100), listStaff()]);
  const cases = page.cases;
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
        <div className="row wrapy" style={{ gap: 10, marginBottom: 16 }}>
          <div className="stat"><div className="kicker">Open cases</div><div className="n">{cases.filter((c) => !["CLOSED", "ABANDONED"].includes(c.status)).length}</div></div>
          <div className="stat"><div className="kicker">Live facilities</div><div className="n">{facilitiesCount ?? 0}</div></div>
          <div className="stat"><div className="kicker">Open flags</div><div className="n" style={{ color: (flagsCount ?? 0) > 0 ? "var(--danger)" : undefined }}>{flagsCount ?? 0}</div></div>
          <div className="stat"><div className="kicker">Price bands</div><div className="n">{bandsCount ?? 0}</div></div>
          <div className="stat"><div className="kicker">Evidence items</div><div className="n">{evidenceCount ?? 0}</div></div>
        </div>
        <OpsTabs />
        <OpsConsole initialCases={cases} initialCursor={page.nextCursor} staff={staff} />
      </main>
    </>
  );
}
