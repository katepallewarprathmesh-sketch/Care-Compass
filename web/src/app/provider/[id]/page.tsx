import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { EmergencyBar, AppBar, TierBadge } from "@/components/EmergencyBar";
import { getFacilityDetailCached, listLiveFacilityIds, inr, istNow } from "@/lib/queries";
import { LangNowPill, AskCoordinatorLink, AllPricesLink } from "@/components/ProviderClientBits";
import { TIER_MEANING } from "@/lib/types";
import { MapPin, Phone, Globe, Clock, Shield, Chat, Warning, Check, Doc } from "@/components/icons";

import type { Metadata } from "next";

// Statically rendered and revalidated hourly (scale wave 1). The "open now" and
// language-on-duty flags are stamped with the render time and the page tells the
// reader how fresh it is, so an hour-old static page never poses as live info.
export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const detail = await getFacilityDetailCached(id);
  return { title: detail ? `${detail.facility.name_en} · CareCompass` : "Provider · CareCompass" };
}

// Pre-render every live provider at build time (pilot: a few dozen); any facility
// added later is rendered on first request and then cached the same way.
export async function generateStaticParams() {
  const ids = await listLiveFacilityIds().catch(() => [] as string[]);
  return ids.map((id) => ({ id }));
}

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_LABEL: Record<string, string> = { sun: "Sun", mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat" };
const SLOTS: { key: string; label: string; hours: string }[] = [
  { key: "morning", label: "Morning", hours: "06–14" },
  { key: "evening", label: "Evening", hours: "14–22" },
  { key: "night", label: "Night", hours: "22–06" },
];
const EVIDENCE_LABEL: Record<string, string> = {
  registry_check: "Doctor registration checked",
  licence_doc: "Facility licence document checked",
  phone_confirm: "Address & hours confirmed by phone",
  language_test: "Language tested by phone call",
  site_visit: "Site visit completed",
  site_photo: "Geotagged site photo",
  rate_board_photo: "Rate card matched posted rate board",
  insurer_confirm: "Insurer acceptance confirmed by phone",
};
const LANG_NAMES: Record<string, string> = { en: "English", hi: "Hindi", ta: "Tamil", ru: "Russian", mr: "Marathi" };
const LANG_SHORT: Record<string, string> = { en: "ENG", hi: "HIN", ta: "TAM", ru: "RUS", mr: "MAR" };
const PAY_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Cards", foreign_card: "Foreign cards" };

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export default async function ProviderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getFacilityDetailCached(id);
  if (!detail) notFound();
  const { facility: f, prices, evidence, slots, insurers, practitioners } = detail;
  // Static render stamp (revalidate = 3600) — the page shows when this snapshot was built.
  const renderedAt = new Date();
  const now = istNow(renderedAt);
  const renderedLabel = renderedAt.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

  const evidenceByType = new Map<string, string>();
  for (const e of evidence) if (!evidenceByType.has(e.type)) evidenceByType.set(e.type, e.collected_at);

  const hoursToday = f.hours?.[now.dayKey] ?? [];
  const isOpen = f.er_24x7 || hoursToday.some(([a, b]) => now.hhmm >= a && now.hhmm <= b);

  const topPrices = prices.slice(0, 5);

  return (
    <>
      <EmergencyBar />
      <AppBar title={f.name_en} back="/results" />
      <main className="wrap page">
        {/* header */}
        <section className="provhead fade-up">
          <div className="row top between" style={{ gap: 12 }}>
            <div className="grow">
              <h1 className="provname">{f.name_en}</h1>
              {f.name_local && <div className="meta" lang="hi">{f.name_local}</div>}
            </div>
            <TierBadge tier={f.tier} />
          </div>
          <p className="provaddr"><MapPin width={14} height={14} /> {f.address_en}</p>

          <div className="statrow">
            <div className={`statpill ${isOpen ? "ok" : "warn"}`}>
              <Clock width={14} height={14} />
              <span>{isOpen ? "Open now" : "Closed now"}</span>
            </div>
            <Suspense fallback={<div className="statpill warn"><Globe width={14} height={14} /><span>Language on duty: see shift grid below</span></div>}>
              <LangNowPill slots={slots.map((s) => ({ lang: s.lang, dow: s.dow, slot: s.slot }))} />
            </Suspense>
            {f.er_24x7 && <div className="statpill brand"><Shield width={14} height={14} /><span>24×7 Emergency room</span></div>}
            {f.accreditations?.map((a) => <span key={a.body} className="badge neutral">{a.body} accredited</span>)}
          </div>
          <div className="tiny h-muted mt1" title="This page is a cached snapshot, refreshed hourly.">Page snapshot built {renderedLabel} IST — open/closed and language-on-duty are as of then; call ahead to confirm.</div>

          {f.verification_expired && (
            <div className="note danger small" role="alert" style={{ marginTop: 12 }}>
              <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> Verification expired on {fmtDate(f.verified_until)}. We&apos;re re-checking this place.
            </div>
          )}

          <p className="small h-muted" style={{ margin: "12px 0 0" }}>{TIER_MEANING[f.tier]}</p>

          <div className="btn-row" style={{ marginTop: 14 }}>
            <a href={`tel:${f.phone_public}`} className="btn"><Phone width={17} height={17} /> Call</a>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(f.name_en + ", " + f.address_en)}`} target="_blank" rel="noreferrer" className="btn secondary"><MapPin width={17} height={17} /> Directions</a>
          </div>
          <Suspense fallback={<span className="btn ghost" style={{ marginTop: 8, opacity: 0.6 }}><Chat width={17} height={17} /> Ask a coordinator to confirm they&apos;ll see you</span>}>
            <AskCoordinatorLink facilityId={f.id} citySlug={f.city_slug} className="btn ghost" style={{ marginTop: 8 }} />
          </Suspense>
        </section>

        {/* practitioners */}
        {practitioners.length > 0 && (
          <section className="card stack mt2">
            <div className="sechead"><Doc width={16} height={16} /><h3>Doctors here</h3></div>
            {practitioners.map((p, i) => (
              <div key={i} className="kv">
                <span className="k">{p.full_name}<div className="tiny h-muted">{p.specialties.join(", ")}</div></span>
                <span className="v small"><Check width={13} height={13} style={{ verticalAlign: -2, color: "var(--ok)" }} /> Registration verified<div className="tiny h-muted" style={{ fontWeight: 500 }}>{p.registration_body}</div></span>
              </div>
            ))}
            <p className="tiny h-muted mb0">We never show a doctor&apos;s personal phone number.</p>
          </section>
        )}

        {/* hours */}
        <section className="card stack mt2">
          <div className="sechead"><Clock width={16} height={16} /><h3>Hours <span className="tiny h-muted" style={{ fontWeight: 500 }}>(IST)</span></h3></div>
          <div>
            {DAYS.map((d) => {
              const ranges = f.hours?.[d] ?? [];
              const isToday = d === now.dayKey;
              return (
                <div key={d} className={`kv hourrow ${isToday ? "today" : ""}`}>
                  <span className="k">{DAY_LABEL[d]}{isToday ? <span className="todaytag">Today</span> : null}</span>
                  <span className="v small">{ranges.length ? ranges.map(([a, b]) => `${a}–${b}`).join(", ") : "Closed"}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* languages grid */}
        <section className="card stack mt2">
          <div className="sechead"><Globe width={16} height={16} /><h3>Languages, by day and shift</h3></div>
          <p className="small h-muted mb0">Checked by a native-speaker phone call for each shift — not what the sign on the door says.</p>
          <div style={{ overflowX: "auto", margin: "0 -4px" }}>
            <table className="langgrid">
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Shift</th>
                  {DAYS.map((d) => <th key={d}>{DAY_LABEL[d]}</th>)}
                </tr>
              </thead>
              <tbody>
                {SLOTS.map((s) => (
                  <tr key={s.key}>
                    <td className="shift"><strong>{s.label}</strong><div className="tiny h-muted">{s.hours}</div></td>
                    {DAYS.map((d) => {
                      const langs = [...new Set(slots.filter((x) => x.dow === DAYS.indexOf(d) && x.slot === s.key).map((x) => x.lang))];
                      const isNow = d === now.dayKey && s.key === now.slot;
                      return (
                        <td key={d} className={`${isNow ? "now" : ""} ${langs.length === 0 ? "empty" : ""}`}>
                          {langs.length ? langs.map((l) => LANG_SHORT[l] ?? l.slice(0, 3).toUpperCase()).join(" ") : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tiny h-muted mb0">ENG English · HIN Hindi · TAM Tamil · RUS Russian · MAR Marathi · highlighted = this hour</p>
        </section>

        {/* prices */}
        <section className="card stack mt2">
          <div className="sechead"><h3 style={{ margin: 0 }}>Prices</h3><span className="tiny h-muted">declared by the clinic, checked by us</span></div>
          {topPrices.length === 0 && <p className="small h-muted">No price data yet. Ask a coordinator to request an estimate.</p>}
          {topPrices.map((p) => (
            <div key={p.service_code} className="price-row">
              <span>
                <strong style={{ fontSize: 15 }}>{p.service_name}</strong>
                <div className="tiny h-muted">{p.unit}{p.inclusions ? ` · ${p.inclusions}` : ""}</div>
              </span>
              <span className="p" style={{ textAlign: "right" }}>
                {inr(p.price_paise)}
                {p.band && p.band.confidence !== "low" && (
                  <div className="tiny h-muted" style={{ fontWeight: 500 }}>
                    city band {inr(p.band.p25_paise)}–{inr(p.band.p75_paise)} <span className={`conf ${p.band.confidence}`}>{p.band.confidence}</span>
                  </div>
                )}
              </span>
            </div>
          ))}
          {prices.length > 5 && (
            <Suspense fallback={<span className="btn secondary sm" style={{ width: "100%" }}>See all {prices.length} prices</span>}>
              <AllPricesLink facilityId={f.id} count={prices.length} />
            </Suspense>
          )}
          <div className="note small"><Warning width={14} height={14} style={{ verticalAlign: -2 }} /> Estimate, not a quote. Final bill depends on your condition. Ask for an itemised estimate before treatment.</div>
        </section>

        {/* payment + insurance */}
        <section className="card stack mt2">
          <div className="sechead"><h3 style={{ margin: 0 }}>Payment & insurance</h3></div>
          <div className="chips">
            {f.pay_methods.map((m) => <span key={m} className="badge neutral">{PAY_LABEL[m] ?? m}</span>)}
          </div>
          {insurers.length > 0 && (
            <>
              <div className="tiny h-muted" style={{ marginTop: 4 }}>Insurers this clinic works with (some cashless, some reimbursement paperwork)</div>
              <div className="chips">
                {insurers.slice(0, 8).map((i) => (
                  <span key={i.insurer_name} className="badge neutral" title={i.status === "confirmed" ? "Confirmed by phone" : "Declared by clinic"}>
                    {i.insurer_name} {i.status === "confirmed" ? "✓" : "· declared"}
                  </span>
                ))}
              </div>
            </>
          )}
        </section>

        {/* evidence */}
        <section className="card stack mt2">
          <div className="sechead"><Shield width={16} height={16} /><h3>Why we call this place verified</h3></div>
          <p className="small h-muted mb0">Last verified {fmtDate(f.last_verified_at)} · valid until {fmtDate(f.verified_until)}</p>
          <details open>
            <summary className="summary">Evidence list ({evidence.length} items)</summary>
            <div className="stack" style={{ marginTop: 8 }}>
              {[...evidenceByType.entries()].map(([type, when]) => (
                <div key={type} className="evrow">
                  <span className="evcheck"><Check width={13} height={13} /></span>
                  <div className="grow">
                    <div className="small strong">{EVIDENCE_LABEL[type] ?? type}</div>
                    <div className="tiny h-muted">{fmtDate(when)}</div>
                  </div>
                </div>
              ))}
            </div>
          </details>
        </section>

        <div className="center mt2">
          <Link href={`/provider/${f.id}/report`} className="btn ghost sm">Report a problem with this listing</Link>
        </div>
        <p className="tiny h-muted center mt1">
          CareCompass helps you find care. We don&apos;t give medical advice or diagnose.
        </p>
      </main>
    </>
  );
}
