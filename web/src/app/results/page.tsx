import Link from "next/link";
import { EmergencyBar, AppBar, TierBadge } from "@/components/EmergencyBar";
import { getCities, getCityBySlug, searchFacilities, nearestCity, inr, istNow } from "@/lib/queries";
import type { SearchResult } from "@/lib/types";
import { MapPin, Phone, Clock, Globe, Nurse, Chevron, Warning, Chat, Shield } from "@/components/icons";

export const dynamic = "force-dynamic";

type SP = { city?: string; need?: string; lang?: string; lat?: string; lng?: string; open?: string; min?: string; partner?: string };

const NEED_TITLES: Record<string, string> = {
  gp: "GP / fever / stomach", er: "Emergency room", pediatric: "Child (paediatric)",
  dental: "Dental", womens: "Women's health", injury: "Injury", other: "Care",
};

export default async function ResultsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const city = (sp.city && (await getCityBySlug(sp.city))) || (await getCities())[0];
  if (!city) {
    return (
      <>
        <EmergencyBar />
        <AppBar title="Results" back="/" />
        <main className="wrap page"><div className="card">No cities are live yet.</div></main>
      </>
    );
  }
  const need = sp.need ?? "other";
  const lang = sp.lang ?? "en";
  const openNow = sp.open !== "0";
  const maxMinutes = Number(sp.min ?? 20) || 20;
  const lat = Number(sp.lat ?? city.lat);
  const lng = Number(sp.lng ?? city.lng);

  let results: SearchResult[] = [];
  let error: string | null = null;
  let widened = false;
  try {
    results = await searchFacilities({ lat, lng, need, lang, openNow, maxMinutes, cityId: city.id });
    if (results.length < 3 && maxMinutes < 40) {
      // Widen the radius first; drop the city scope only if that still finds nothing.
      results = await searchFacilities({ lat, lng, need, lang, openNow, maxMinutes: 40, cityId: city.id });
      if (results.length === 0) {
        results = await searchFacilities({ lat, lng, need, lang, openNow, maxMinutes: 40, cityId: null });
      }
      widened = results.length >= 3;
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "Search failed";
  }

  // Honest coverage state (fix for "Pune → Goa · 335 km"): when the traveller gave GPS
  // coords and nothing matched nearby, find where they really are relative to covered cities.
  const hasGps = sp.lat != null && sp.lng != null;
  let outside: { cityName: string; citySlug: string; km: number } | null = null;
  if (hasGps && results.length === 0 && !error) {
    const n = await nearestCity(lat, lng).catch(() => null);
    if (n && !n.covered) outside = { cityName: n.city.name, citySlug: n.city.slug, km: Math.round(n.km) };
  }

  const now = istNow();
  const qs = (over: Partial<SP>) => {
    const p = new URLSearchParams();
    const merged = { city: city.slug, need, lang, lat: String(lat), lng: String(lng), open: openNow ? "1" : "0", min: String(maxMinutes), partner: sp.partner, ...over };
    for (const [k, v] of Object.entries(merged)) if (v != null) p.set(k, String(v));
    return `/results?${p.toString()}`;
  };

  const langLabel = ({ en: "English", hi: "Hindi", ta: "Tamil", ru: "Russian", mr: "Marathi" } as Record<string, string>)[lang] ?? lang;

  return (
    <>
      <EmergencyBar />
      <AppBar title={`${NEED_TITLES[need] ?? "Care"} · ${outside ? `nearest city ${outside.cityName}` : city.name}`} back="/" />
      <main className="wrap page">
        <div className="chipbar" aria-label="Filters">
          <Link href={qs({ open: openNow ? "0" : "1" })} className={`chip ${openNow ? "on" : "toggle-off"}`} aria-pressed={openNow}>
            <Clock width={14} height={14} /> Open now
          </Link>
          <span className={`chip ${lang ? "on" : ""}`} title="Change language on the home page">
            <Globe width={14} height={14} /> {langLabel} now
          </span>
          <Link href={qs({ min: maxMinutes === 20 ? "40" : "20" })} className={`chip ${maxMinutes >= 40 ? "on" : ""}`}>
            <MapPin width={14} height={14} /> Up to {maxMinutes} min
          </Link>
          <Link href={`/?lang=${lang}`} className="chip toggle-off">Change</Link>
        </div>

        <p className="tiny h-muted" style={{ margin: "12px 2px 6px" }}>
          {now.hhmm.slice(0, 5)} IST · ranked by verification, then language staffed at this hour, then travel time
        </p>

        {error && (
          <div className="note danger mt1" role="alert">
            Something went wrong. Try again, or <Link href="/connect" style={{ textDecoration: "underline" }}>call us</Link>.
          </div>
        )}

        {!error && results.length === 0 && outside && (
          <div className="card stack center" style={{ padding: 28 }}>
            <span className="empty-ico" aria-hidden><MapPin width={26} height={26} /></span>
            <h3 style={{ margin: 0 }}>You&apos;re {outside.km} km from the nearest CareCompass city.</h3>
            <p className="small h-muted">
              CareCompass only lists places a person has actually verified. Right now that covers{" "}
              {outside.citySlug === city.slug ? city.name : `${outside.cityName} and the other cities shown on the home page`}.
              {" "}We won&apos;t show you an unverified clinic and call it safe.
            </p>
            <div className="btn-row">
              <Link href={`/results?city=${outside.citySlug}&need=${need}&lang=${lang}&min=40`} className="btn sm">
                See verified places in {outside.cityName}
              </Link>
              <Link href={`/connect?city=${outside.citySlug}&need=${need}&lang=${lang}`} className="btn secondary sm">
                <Chat width={16} height={16} /> Talk to a person
              </Link>
            </div>
            <p className="tiny h-muted" style={{ margin: 0 }}>In an emergency, call 112 — anywhere in India, regardless of coverage.</p>
          </div>
        )}

        {!error && results.length === 0 && !outside && (
          <div className="card stack center" style={{ padding: 28 }}>
            <span className="empty-ico" aria-hidden><Nurse width={26} height={26} /></span>
            <h3 style={{ margin: 0 }}>We couldn&apos;t find a verified place that matches.</h3>
            <p className="small h-muted">Try a wider travel time, or let a coordinator search for you — they can call the clinic.</p>
            <div className="btn-row">
              <Link href={qs({ min: "40", open: "0" })} className="btn secondary sm">Widen to 40 min</Link>
              <Link href={`/connect?city=${city.slug}&need=${need}&lang=${lang}`} className="btn sm"><Chat width={16} height={16} /> Talk to a person</Link>
            </div>
          </div>
        )}

        {widened && !outside && <div className="note info small mt1">Showing farther options — fewer than 3 matches within {maxMinutes} min, so we widened to 40 min.</div>}

        <div className="list" style={{ marginTop: 12 }}>
          {results.map((r, i) => (
            <article key={r.id} className="item result-card fade-up" style={{ animationDelay: `${i * 40}ms` }}>
              <div className="row top between" style={{ gap: 12 }}>
                <div className="grow">
                  <h2 className="r-title">{r.name_en}</h2>
                  {r.name_local && <div className="meta small" lang="hi">{r.name_local}</div>}
                  <div className="r-meta">
                    <span><MapPin width={13} height={13} /> {Math.max(1, Math.round(r.travel_min))} min · {r.distance_km.toFixed(1)} km</span>
                    {r.er_24x7 && <span className="r-flags"><span className="badge ok">24×7 ER</span></span>}
                    {!r.open_now && <span className="badge warn">Closed now</span>}
                  </div>
                </div>
                <TierBadge tier={r.tier} />
              </div>

              <div className="sigrows">
                {r.lang_confirmed_now
                  ? <span className="sig ok"><Globe width={13} height={13} /> {langLabel} spoken now</span>
                  : <span className="sig warn"><Globe width={13} height={13} /> Language not confirmed for this hour</span>}
              </div>

              {r.price_hint ? (
                <div className="pricebox">
                  <div className="row between" style={{ alignItems: "baseline" }}>
                    <span className="pb-label">{r.price_hint.service}</span>
                    <span className="pb-amount">
                      {r.price_hint.low === r.price_hint.high ? inr(r.price_hint.low) : `${inr(r.price_hint.low)}–${inr(r.price_hint.high)}`}
                    </span>
                  </div>
                  <div className="pb-track" aria-hidden><span className="pb-fill" /></div>
                  <div className="row between">
                    <span className="pb-note">Typical price band · estimate, not a quote</span>
                    <span className={`conf ${r.price_hint.confidence}`}>{r.price_hint.confidence} confidence</span>
                  </div>
                </div>
              ) : (
                <div className="pricebox none">
                  <span className="pb-note">No price data yet. Ask a coordinator to request an estimate.</span>
                </div>
              )}

              <div className="btn-row" style={{ marginTop: 13 }}>
                <a href={`tel:${r.phone_public}`} className="btn sm secondary"><Phone width={15} height={15} /> Call</a>
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(r.name_en + ", " + r.address_en)}`} target="_blank" rel="noreferrer" className="btn sm secondary"><MapPin width={15} height={15} /> Directions</a>
                <Link href={`/provider/${r.id}?need=${need}&lang=${lang}&lat=${lat}&lng=${lng}${sp.partner ? `&partner=${sp.partner}` : ""}`} className="btn sm">Details <Chevron width={15} height={15} /></Link>
              </div>
            </article>
          ))}
        </div>

        {results.length > 0 && (
          <>
            <div className="note small mt2">
              <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> Estimates, not quotes. Final bill depends on your condition — ask for an itemised estimate before treatment.
            </div>
            <div className="center mt1">
              <Link href={`/connect?city=${city.slug}&need=${need}&lang=${lang}`} className="btn secondary" style={{ width: "100%" }}>
                <Chat width={17} height={17} /> Ask a coordinator to confirm they&apos;ll see you
              </Link>
            </div>
            <p className="tiny h-muted center" style={{ marginTop: 14 }}>
              <Shield width={12} height={12} style={{ verticalAlign: -1 }} /> No one can pay to rank higher.
            </p>
          </>
        )}
      </main>
    </>
  );
}
