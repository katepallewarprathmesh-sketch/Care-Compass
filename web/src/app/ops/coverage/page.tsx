import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import { isOpsAuthed } from "@/lib/ops-auth";
import OpsLogin from "@/components/OpsLogin";
import OpsTabs from "@/components/OpsTabs";
import { db } from "@/lib/supabase-admin";
import { inr } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coverage · Coordinator console" };

export default async function CoveragePage() {
  if (!(await isOpsAuthed())) {
    return (<><EmergencyBar /><AppBar title="Coverage" back="/" /><main className="wrap page"><OpsLogin /></main></>);
  }
  const [{ data: facs }, { data: cities }, { data: bands }, { data: svcs }, { data: prices }] = await Promise.all([
    db().from("facilities").select("id,city_id,tier,type,er_24x7,status").eq("status", "live"),
    db().from("cities").select("id,name,slug"),
    db().from("price_bands").select("city_id,service_id,p25_paise,p75_paise,n,confidence").eq("patient_type", "all"),
    db().from("services").select("id,code,name_en"),
    db().from("public_live_prices").select("facility_id,service_code"),
  ]);
  const F = (facs ?? []) as { id: string; city_id: string; tier: number; er_24x7: boolean }[];
  const C = (cities ?? []) as { id: string; name: string; slug: string }[];
  const B = (bands ?? []) as { city_id: string; service_id: string; p25_paise: number; p75_paise: number; n: number; confidence: string }[];
  const S = (svcs ?? []) as { id: string; name_en: string }[];
  const smap = new Map(S.map((s) => [s.id, s.name_en]));
  const facCity = new Map(F.map((f) => [f.id, f.city_id]));
  const priceCoverageByFacility = new Map<string, number>();
  for (const p of (prices ?? []) as { facility_id: string }[]) priceCoverageByFacility.set(p.facility_id, (priceCoverageByFacility.get(p.facility_id) ?? 0) + 1);

  return (
    <>
      <EmergencyBar />
      <AppBar title="Coverage report" back="/ops" />
      <main className="wide page">
        <OpsTabs />
        <div className="card stack">
          <h3 style={{ margin: 0 }}>Supply & price coverage by city</h3>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "var(--ink-3)" }}>
                  <th style={{ padding: "8px 6px" }}>City</th>
                  <th style={{ padding: "8px 6px" }}>Live providers</th>
                  <th style={{ padding: "8px 6px" }}>Tier 3</th>
                  <th style={{ padding: "8px 6px" }}>24×7 ER</th>
                  <th style={{ padding: "8px 6px" }}>Services with a band</th>
                  <th style={{ padding: "8px 6px" }}>Avg declared prices / facility</th>
                </tr>
              </thead>
              <tbody>
                {C.map((c) => {
                  const cityF = F.filter((f) => f.city_id === c.id);
                  const cityB = B.filter((b) => b.city_id === c.id);
                  const avgPrices = cityF.length ? Math.round(cityF.reduce((s, f) => s + (priceCoverageByFacility.get(f.id) ?? 0), 0) / cityF.length) : 0;
                  return (
                    <tr key={c.id} style={{ borderTop: "1px solid var(--line)" }}>
                      <td style={{ padding: "10px 6px" }}><strong>{c.name}</strong></td>
                      <td style={{ padding: "10px 6px" }}>{cityF.length}</td>
                      <td style={{ padding: "10px 6px" }}>{cityF.filter((f) => f.tier >= 3).length}</td>
                      <td style={{ padding: "10px 6px" }}>{cityF.filter((f) => f.er_24x7).length}</td>
                      <td style={{ padding: "10px 6px" }}>{cityB.length} / 13</td>
                      <td style={{ padding: "10px 6px" }}>{avgPrices}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="tiny h-muted mb0">Targets (§3.4): ≥ 90% of pilot hotspots with ≥2 Tourist-ready providers within 20 min; ≥ 80% of listed providers with bands for ≥ 8 of 13 services.</p>
        </div>

        <div className="card stack mt2">
          <h3 style={{ margin: 0 }}>Price bands — all cities</h3>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
              <thead>
                <tr style={{ textAlign: "left", color: "var(--ink-3)" }}>
                  <th style={{ padding: "8px 6px" }}>Service</th>
                  {C.map((c) => <th key={c.id} style={{ padding: "8px 6px" }}>{c.name.split(" ")[0]}</th>)}
                </tr>
              </thead>
              <tbody>
                {S.map((s) => {
                  return (
                    <tr key={s.id} style={{ borderTop: "1px solid var(--line)" }}>
                      <td style={{ padding: "8px 6px" }}>{smap.get(s.id)}</td>
                      {C.map((c) => {
                        const b = B.find((x) => x.city_id === c.id && x.service_id === s.id);
                        return (
                          <td key={c.id} style={{ padding: "8px 6px", whiteSpace: "nowrap" }}>
                            {b ? <>{inr(b.p25_paise)}–{inr(b.p75_paise)} <span className={`conf ${b.confidence}`}>{b.confidence} · n={b.n}</span></> : <span className="h-muted">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}
