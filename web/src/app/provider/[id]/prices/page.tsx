import Link from "next/link";
import { notFound } from "next/navigation";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import { getFacilityDetail, inr } from "@/lib/queries";
import { Warning } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function PriceSheetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getFacilityDetail(id).catch(() => null);
  if (!detail) notFound();
  const { facility: f, prices } = detail;

  const byCategory = new Map<string, typeof prices>();
  for (const p of prices) {
    const arr = byCategory.get(p.category) ?? [];
    arr.push(p);
    byCategory.set(p.category, arr);
  }

  return (
    <>
      <EmergencyBar />
      <AppBar title={`Prices · ${f.name_en}`} back={`/provider/${f.id}`} />
      <main className="wrap page">
        <div className="note small">
          <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> <strong>Estimate, not a quote.</strong> Final bill depends on your condition. Ask for an itemised estimate before treatment.
        </div>

        {[...byCategory.entries()].map(([cat, items]) => (
          <section key={cat} className="card mt2">
            <h3 className="kicker" style={{ marginBottom: 4 }}>{cat}</h3>
            <div className="stack" style={{ gap: 0 }}>
              {items.map((p) => (
                <div key={p.service_code} className="prow">
                  <div className="row between top" style={{ gap: 12 }}>
                    <span className="grow">
                      <strong className="prow-name">{p.service_name}</strong>
                      <div className="tiny h-muted">{p.unit}{p.inclusions ? ` · ${p.inclusions}` : ""}</div>
                    </span>
                    <span className="prow-price">{inr(p.price_paise)}</span>
                  </div>
                  {p.band && (
                    <div className="prow-band">
                      <span>City band <strong>{inr(p.band.p25_paise)}–{inr(p.band.p75_paise)}</strong></span>
                      <span className="prow-band-r">
                        <span className="tiny h-muted">n={p.band.n}</span>
                        <span className={`conf ${p.band.confidence}`}>{p.band.confidence}</span>
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}

        <p className="tiny h-muted mt2">
          Prices shown are in INR and include declared inclusions. Bands are 25th–75th percentile of recently observed bills in {f.city_name}; confidence rises with more observations. Prices for foreign nationals may differ — ask for an itemised estimate.
        </p>
        <Link href={`/connect?city=${f.city_slug}&facility=${f.id}`} className="btn secondary mt1">Ask a coordinator to get an itemised estimate</Link>
      </main>
    </>
  );
}
