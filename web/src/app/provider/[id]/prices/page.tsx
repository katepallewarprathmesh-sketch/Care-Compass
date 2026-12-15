import Link from "next/link";
import { notFound } from "next/navigation";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import { getFacilityDetail, inr } from "@/lib/queries";
import { Warning, ChevronLeft } from "@/components/icons";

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
          <section key={cat} className="card stack mt1">
            <h3>{cat}</h3>
            {items.map((p) => (
              <div key={p.service_code} className="price-row">
                <span>
                  <strong style={{ fontSize: 15 }}>{p.service_name}</strong>
                  <div className="tiny h-muted">{p.unit}{p.inclusions ? ` · ${p.inclusions}` : ""}</div>
                </span>
                <span className="p" style={{ textAlign: "right" }}>
                  {inr(p.price_paise)}
                  {p.band && (
                    <div className="tiny h-muted" style={{ fontWeight: 500 }}>
                      City band {inr(p.band.p25_paise)}–{inr(p.band.p75_paise)} · n={p.band.n} <span className={`conf ${p.band.confidence}`}>{p.band.confidence}</span>
                    </div>
                  )}
                </span>
              </div>
            ))}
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
