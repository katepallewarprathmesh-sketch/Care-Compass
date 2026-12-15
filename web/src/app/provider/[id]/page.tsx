import Link from "next/link";
import { notFound } from "next/navigation";
import { EmergencyBar, AppBar, TierBadge } from "@/components/EmergencyBar";
import { getFacilityDetail, inr, istNow } from "@/lib/queries";
import { TIER_MEANING } from "@/lib/types";
import { MapPin, Phone, Globe, Clock, Shield, Chat, Warning, Check, Doc } from "@/components/icons";

export const dynamic = "force-dynamic";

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
const PAY_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Cards", foreign_card: "Foreign cards" };

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export default async function ProviderPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ need?: string; lang?: string; partner?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const detail = await getFacilityDetail(id).catch(() => null);
  if (!detail) notFound();
  const { facility: f, prices, evidence, slots, insurers, practitioners } = detail;
  const now = istNow();
  const lang = sp.lang ?? "en";

  const evidenceByType = new Map<string, string>();
  for (const e of evidence) if (!evidenceByType.has(e.type)) evidenceByType.set(e.type, e.collected_at);

  const langNow = slots.some((s) => s.lang === lang && s.dow === now.dow && s.slot === now.slot);
  const hoursToday = f.hours?.[now.dayKey] ?? [];
  const isOpen = f.er_24x7 || hoursToday.some(([a, b]) => now.hhmm >= a && now.hhmm <= b);

  const topPrices = prices.slice(0, 5);

  return (
    <>
      <EmergencyBar />
      <AppBar title={f.name_en} back="/results" />
      <main className="wrap page">
        {/* header */}
        <section className="card stack">
          <div className="row between" style={{ alignItems: "flex-start" }}>
            <div className="grow">
              <div className="strong" style={{ fontSize: 20 }}>{f.name_en}</div>
              {f.name_local && <div className="meta" lang="hi">{f.name_local}</div>}
              <div className="meta small mt1"><MapPin width={14} height={14} style={{ verticalAlign: -2 }} /> {f.address_en}</div>
            </div>
            <TierBadge tier={f.tier} />
          </div>
          {f.verification_expired && (
            <div className="note danger small" role="alert"><Warning width={14} height={14} style={{ verticalAlign: -2 }} /> Verification expired on {fmtDate(f.verified_until)}. We&apos;re re-checking this place.</div>
          )}
          <p className="small h-muted mb0">{TIER_MEANING[f.tier]}</p>
          <div className="chips">
            {f.er_24x7 && <span className="badge ok">24×7 Emergency room</span>}
            {isOpen ? <span className="badge ok">Open now</span> : <span className="badge warn">Closed now</span>}
            {langNow
              ? <span className="badge ok"><Globe width={12} height={12} /> {LANG_NAMES[lang] ?? lang} spoken now</span>
              : <span className="badge warn"><Globe width={12} height={12} /> Language not confirmed for this hour</span>}
            {f.accreditations?.map((a) => <span key={a.body} className="badge neutral">{a.body} accredited</span>)}
          </div>
          <div className="btn-row">
            <a href={`tel:${f.phone_public}`} className="btn"><Phone width={17} height={17} /> Call</a>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(f.name_en + ", " + f.address_en)}`} target="_blank" rel="noreferrer" className="btn secondary"><MapPin width={17} height={17} /> Directions</a>
          </div>
          <Link href={`/connect?city=${f.city_slug}&need=${sp.need ?? "other"}&lang=${lang}&facility=${f.id}${sp.partner ? `&partner=${sp.partner}` : ""}`} className="btn secondary">
            <Chat width={17} height={17} /> Ask a coordinator to confirm they&apos;ll see you
          </Link>
        </section>

        {/* practitioners */}
        {practitioners.length > 0 && (
          <section className="card stack mt1">
            <h3><Doc width={16} height={16} style={{ verticalAlign: -2, color: "var(--brand)" }} /> Doctors here</h3>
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
        <section className="card stack mt1">
          <h3><Clock width={16} height={16} style={{ verticalAlign: -2, color: "var(--brand)" }} /> Hours <span className="tiny h-muted" style={{ fontWeight: 500 }}>(IST)</span></h3>
          <div>
            {DAYS.map((d) => {
              const ranges = f.hours?.[d] ?? [];
              const isToday = d === now.dayKey;
              return (
                <div key={d} className="kv" style={{ padding: "6px 0" }}>
                  <span className="k" style={{ fontWeight: isToday ? 800 : 500, color: isToday ? "var(--ink)" : undefined }}>{DAY_LABEL[d]}{isToday ? " · today" : ""}</span>
                  <span className="v small" style={{ fontWeight: isToday ? 800 : 500 }}>
                    {ranges.length ? ranges.map(([a, b]) => `${a}–${b}`).join(", ") : "Closed"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* languages grid */}
        <section className="card stack mt1">
          <h3><Globe width={16} height={16} style={{ verticalAlign: -2, color: "var(--brand)" }} /> Languages, by day and shift</h3>
          <p className="small h-muted mb0">Checked by a native-speaker phone call for each shift — not what the sign on the door says.</p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "6px 4px", color: "var(--ink-3)", fontWeight: 700 }}>Shift</th>
                  {DAYS.map((d) => <th key={d} style={{ padding: "6px 4px", color: "var(--ink-3)", fontWeight: 700 }}>{DAY_LABEL[d]}</th>)}
                </tr>
              </thead>
              <tbody>
                {SLOTS.map((s) => (
                  <tr key={s.key} style={{ borderTop: "1px solid var(--line)" }}>
                    <td style={{ padding: "7px 4px", fontSize: 12.5 }}><strong>{s.label}</strong><div className="tiny h-muted">{s.hours}</div></td>
                    {DAYS.map((d) => {
                      const langs = [...new Set(slots.filter((x) => x.dow === DAYS.indexOf(d) && x.slot === s.key).map((x) => x.lang))];
                      const isNow = d === now.dayKey && s.key === now.slot;
                      return (
                        <td key={d} style={{ padding: "7px 4px", textAlign: "center", fontSize: 12, fontWeight: isNow ? 800 : 500, background: isNow ? "var(--brand-soft)" : undefined, borderRadius: 8 }}>
                          {langs.length ? langs.map((l) => (LANG_NAMES[l] ?? l).slice(0, 3)).join(" ") : <span className="h-muted">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tiny h-muted mb0">M = Mon, etc. · cell shows languages staffed that shift · highlight = this hour</p>
        </section>

        {/* prices */}
        <section className="card stack mt1">
          <h3>Prices <span className="tiny h-muted" style={{ fontWeight: 500 }}>· declared by the clinic, checked by us</span></h3>
          {topPrices.length === 0 && <p className="small h-muted">No price data yet. Ask a coordinator to request an estimate.</p>}
          {topPrices.map((p) => (
            <div key={p.service_code} className="price-row">
              <span>
                <strong style={{ fontSize: 15 }}>{p.service_name}</strong>
                <div className="tiny h-muted">{p.unit}{p.inclusions ? ` · ${p.inclusions}` : ""}</div>
              </span>
              <span className="p">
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
            <Link href={`/provider/${f.id}/prices?lang=${lang}`} className="btn secondary sm" style={{ width: "100%" }}>
              See all {prices.length} prices
            </Link>
          )}
          <div className="note small mt1"><Warning width={14} height={14} style={{ verticalAlign: -2 }} /> Estimate, not a quote. Final bill depends on your condition. Ask for an itemised estimate before treatment.</div>
        </section>

        {/* payment + insurance */}
        <section className="card stack mt1">
          <h3>Payment & insurance</h3>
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
        <section className="card stack mt1">
          <h3><Shield width={16} height={16} style={{ verticalAlign: -2, color: "var(--brand)" }} /> Why we call this place verified</h3>
          <p className="small h-muted mb0">Last verified {fmtDate(f.last_verified_at)} · valid until {fmtDate(f.verified_until)}</p>
          <details open>
            <summary className="strong small" style={{ cursor: "pointer", padding: "6px 0" }}>Evidence list ({evidence.length} items)</summary>
            <div className="stack" style={{ marginTop: 6 }}>
              {[...evidenceByType.entries()].map(([type, when]) => (
                <div key={type} className="row" style={{ gap: 10 }}>
                  <Check width={16} height={16} style={{ color: "var(--ok)", flex: "none" }} />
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
