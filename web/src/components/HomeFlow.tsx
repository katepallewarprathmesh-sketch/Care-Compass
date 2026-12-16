"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LANGUAGES, NEEDS, RED_FLAGS, type City, type Need } from "@/lib/types";
import { NEED_ICONS, Phone, Siren, Ambulance, MapPin, Globe, Nurse, Chevron, Warning, Shield, Clock, Chat, Check } from "./icons";
import { EmergencyScreen } from "./EmergencyScreen";

type Step = "home" | "flags" | "choose";

/** Compact coverage line for the hero: groups multi-city states, keeps rollout order.
 *  e.g. "Maharashtra (6 cities) · Goa · Jaipur · Delhi NCR" */
function coverSummary(cities: City[]): string {
  const groups: { key: string; label: string; n: number }[] = [];
  for (const c of cities) {
    const key = c.state ?? c.name;
    const g = groups.find((x) => x.key === key);
    if (g) g.n += 1;
    else groups.push({ key, label: c.state ? c.state : c.name, n: 1 });
  }
  return groups.map((g) => (g.n > 1 ? `${g.label} (${g.n} cities)` : g.label)).join(" · ");
}

function Stepper({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Your need", "Emergency check", "Confirm"];
  return (
    <ol className="stepper" aria-label={`Step ${current} of 3`}>
      {steps.map((label, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const state = n < current ? "done" : n === current ? "now" : "todo";
        return (
          <li key={label} className={state} aria-current={state === "now" ? "step" : undefined}>
            <span className="dot">{state === "done" ? <Check width={11} height={11} /> : n}</span>
            <span className="lbl">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function HomeFlow({ cities, partnerSlug }: { cities: City[]; partnerSlug: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("home");
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [emergency, setEmergency] = useState(false);
  const [need, setNeed] = useState<Need | null>(null);
  const [lang, setLang] = useState("en");
  const [citySlug, setCitySlug] = useState<string>("");
  const [locLabel, setLocLabel] = useState<string>("");
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoState, setGeoState] = useState<"idle" | "asking" | "ok" | "denied">("idle");
  // null = unknown; false = we located the traveller but they are far from every covered city.
  const [geoCovered, setGeoCovered] = useState<boolean | null>(null);
  const [nearestName, setNearestName] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const partnerRef = useRef<string | null>(partnerSlug);

  // browser default language → preselect if we support it
  useEffect(() => {
    const nav = (navigator.language || "en").slice(0, 2).toLowerCase();
    if (LANGUAGES.some((l) => l.code === nav)) setLang(nav);
    if (nav === "hi") setLang("hi");
  }, []);

  // partner deep link: /?p=<slug> preloads the property's city & pin (F-11)
  useEffect(() => {
    if (!partnerSlug) return;
    setLocLabel("Hotel location (from partner link)");
    const c = cities.find((x) => x.slug === partnerSlug);
    if (c) setCitySlug(c.slug);
  }, [partnerSlug, cities]);

  const activeCity = useMemo(() => cities.find((c) => c.slug === citySlug) ?? null, [cities, citySlug]);
  const emergencyNumbers = activeCity?.emergency_numbers ?? { unified: "112", ambulance: "108" };

  function useMyLocation() {
    if (!("geolocation" in navigator)) { setGeoState("denied"); setErr("Location is off — type where you are."); return; }
    setGeoState("asking");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setGeo({ lat: latitude, lng: longitude });
        setGeoState("ok");
        try {
          const { matchCityAction } = await import("@/app/actions");
          const res = await matchCityAction(latitude, longitude);
          if (res.ok) {
            setNearestName(res.city.name);
            setGeoCovered(res.covered);
            if (res.covered) {
              setCitySlug(res.city.slug);
              setLocLabel(`${res.city.name} · ${res.km} km from city centre`);
            } else {
              // Honest: don't pretend the nearest covered city is local.
              setCitySlug("");
              setLocLabel(`Nearest covered city is ${res.city.name}, ${res.km} km away`);
            }
          }
        } catch {
          setLocLabel("Location found");
        }
      },
      () => {
        setGeoState("denied");
        setErr("Location is off — type where you are.");
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 },
    );
  }

  function continueFromFlags() {
    if (flags.size > 0) { setEmergency(true); return; }
    setStep("choose");
  }

  const outsideCoverage = geoCovered === false && !citySlug;

  function goResults() {
    if (!effectiveCity) { setErr("Choose the city you're in first."); return; }
    const params = new URLSearchParams({
      city: effectiveCity.slug,
      need: need ?? "other",
      lang,
    });
    if (geo) { params.set("lat", String(geo.lat)); params.set("lng", String(geo.lng)); }
    else { params.set("lat", String(effectiveCity.lat)); params.set("lng", String(effectiveCity.lng)); }
    if (partnerRef.current) params.set("partner", partnerRef.current);
    router.push(`/results?${params.toString()}`);
  }

  // No silent default: a traveller must pick a city (or be located inside one).
  // (Previously this fell back to Goa whenever nothing was chosen.)
  const effectiveCity = activeCity ?? (cities.length === 1 ? cities[0] : null);
  const needMeta = NEEDS.find((n) => n.code === need) ?? null;

  if (emergency) {
    return <EmergencyScreen numbers={emergencyNumbers} onClose={() => { setEmergency(false); setFlags(new Set()); }} cityId={effectiveCity?.id ?? null} />;
  }

  return (
    <div className="fade-up">
      {/* ============ STEP 1 ============ */}
      {step === "home" && (
        <>
          <section className="hero">
            <div className="row" style={{ gap: 8 }}>
              <span className="live-dot" aria-hidden />
              <span className="kicker" style={{ color: "var(--brand)" }}>24×7 coordinator · {coverSummary(cities) || "no city live yet"}</span>
            </div>
            <h1>See a doctor tonight, without the guesswork.</h1>
            <p>Verified clinics, prices before you go, and a real person on the phone until you&apos;re with a doctor.</p>
          </section>

          <section className="loccard" aria-label="Where are you">
            <div className="loc-ico" aria-hidden><MapPin width={19} height={19} /></div>
            <div className="grow">
              <div className="loc-name">
                {outsideCoverage ? "Outside a CareCompass city" : effectiveCity ? effectiveCity.name : "Choose your city"}
              </div>
              <div className="loc-sub">
                {outsideCoverage
                  ? `You're not near ${cities.length === 1 ? "our covered city" : "our covered cities"}. We can still show the nearest one — or call a coordinator.`
                  : locLabel || (geoState === "ok" ? "Using your location" : "GPS or pick a city below")}
              </div>
            </div>
            {geoState !== "ok" ? (
              <button className="btn xs secondary" onClick={useMyLocation} disabled={geoState === "asking"}>
                {geoState === "asking" ? "Locating…" : "Use my location"}
              </button>
            ) : (
              <span className="badge ok"><Check width={12} height={12} /> Located</span>
            )}
          </section>
          <div className="chipbar" role="group" aria-label="City" style={{ marginTop: 10 }}>
            {cities.map((c) => (
              <button key={c.slug} className={`chip ${citySlug === c.slug || (!citySlug && effectiveCity?.slug === c.slug) ? "on" : ""}`}
                onClick={() => {
                  setCitySlug(c.slug); setErr(null);
                  if (geoState !== "ok") setLocLabel("");
                  // Picking a city by hand overrides an out-of-coverage GPS fix: search from the city itself.
                  if (outsideCoverage) { setGeoCovered(null); setGeo(null); setLocLabel(""); }
                }}
                aria-pressed={citySlug === c.slug}>
                {c.name}
              </button>
            ))}
          </div>
          {err && <div className="note danger small mt1" role="alert">{err}</div>}

          <div className="row between" style={{ marginTop: 20 }}>
            <h2 className="kicker">Who needs care?</h2>
            <label htmlFor="lang" className="langpick">
              <Globe width={15} height={15} />
              <span className="sr-only">I speak</span>
              <select id="lang" value={lang} onChange={(e) => setLang(e.target.value)}>
                {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </label>
          </div>

          <div className="tiles" role="group" aria-label="What kind of help" style={{ marginTop: 10 }}>
            {NEEDS.map((n) => {
              const Ico = NEED_ICONS[n.icon];
              return (
                <button key={n.code} className={`tile ${need === n.code ? "selected" : ""}`} onClick={() => { setNeed(n.code); setStep("flags"); setFlags(new Set()); }} aria-pressed={need === n.code}>
                  <Ico className="ico" />
                  <span>{n.label}<small>{n.blurb}</small></span>
                </button>
              );
            })}
          </div>

          <Link href="/connect" className="personcard mt2">
            <span className="person-ico" aria-hidden><Chat width={20} height={20} /></span>
            <span className="grow">
              <span className="pc-t">Not sure? Talk to a person.</span>
              <span className="pc-s">A coordinator can call the clinic for you — free, 24×7.</span>
            </span>
            <Chevron width={18} height={18} style={{ color: "var(--ink-3)", flex: "none" }} />
          </Link>

          <section className="trustcard mt2" aria-label="Why trust CareCompass">
            <div className="row" style={{ gap: 10 }}>
              <span className="trust-ico" aria-hidden><Shield width={18} height={18} /></span>
              <h3 style={{ margin: 0 }}>Verified, not just listed</h3>
            </div>
            <p className="small h-muted" style={{ margin: "6px 0 12px" }}>
              Every place is checked against doctor registries, phoned for hours and languages, and sited with evidence you can see. No one can pay to rank higher.
            </p>
            <div className="chips">
              <span className="badge t3">Tourist-ready</span>
              <span className="badge t2">Site-verified</span>
              <span className="badge t1">Registry-checked</span>
            </div>
          </section>

          <p className="tiny h-muted center" style={{ marginTop: 18 }}>
            CareCompass helps you find care. We don&apos;t give medical advice or diagnose.
          </p>
          <nav className="footlinks" aria-label="More">
            <Link href="/card">Offline emergency card</Link>
            <Link href="/ops">Coordinator console</Link>
            <Link href="/partners/pilot-hotel-goa">Hotel partner</Link>
          </nav>
        </>
      )}

      {/* ============ STEP 2 — red flags ============ */}
      {step === "flags" && (
        <>
          <Stepper current={2} />
          <div className="row" style={{ marginTop: 14 }}>
            <button className="backlink" onClick={() => setStep("home")}><Chevron width={15} height={15} style={{ transform: "rotate(180deg)" }} /> Back</button>
          </div>
          <h2 style={{ marginTop: 10 }}>Before we search: is this an emergency?</h2>
          <p className="small h-muted" style={{ marginBottom: 14 }}>Tick anything that&apos;s true right now. This is a fixed safety list checked by a clinician — it doesn&apos;t diagnose.</p>
          <div role="group" aria-label="Red-flag checklist">
            {RED_FLAGS.map((f) => {
              const checked = flags.has(f.id);
              return (
                <label key={f.id} className={`check ${checked ? "checked" : ""}`}>
                  <input type="checkbox" checked={checked} onChange={() => {
                    const next = new Set(flags);
                    if (next.has(f.id)) next.delete(f.id); else next.add(f.id);
                    setFlags(next);
                  }} />
                  <span>{f.text}</span>
                </label>
              );
            })}
          </div>
          {flags.size > 0 && (
            <div className="note danger" role="alert" style={{ marginTop: 12 }}>
              <strong>If any of these is true, call for an ambulance now.</strong> Don&apos;t wait for search results.
            </div>
          )}
          <div className="stickycta">
            {flags.size > 0
              ? <button className="btn danger" onClick={() => setEmergency(true)}><Siren width={20} height={20} /> Show emergency numbers</button>
              : <button className="btn" onClick={continueFromFlags}>None of these — continue <Chevron width={18} height={18} /></button>}
            <button className="btn ghost" onClick={() => { setFlags(new Set()); setEmergency(true); }} style={{ fontSize: 14.5, minHeight: 44 }}>
              <Phone width={16} height={16} /> Call {emergencyNumbers.unified ?? "112"} directly
            </button>
          </div>
        </>
      )}

      {/* ============ STEP 3 — confirm ============ */}
      {step === "choose" && (
        <>
          <Stepper current={3} />
          <div className="row" style={{ marginTop: 14 }}>
            <button className="backlink" onClick={() => setStep("home")}><Chevron width={15} height={15} style={{ transform: "rotate(180deg)" }} /> Back</button>
          </div>
          <h2 style={{ marginTop: 10 }}>One last look — then we search.</h2>

          <section className="card stack" style={{ marginTop: 12 }}>
            <div className="sumrow">
              <span className="sum-ico" aria-hidden><Nurse width={18} height={18} /></span>
              <div className="grow">
                <div className="tiny h-muted">Who needs care</div>
                <div className="strong">{needMeta?.label ?? "Care"} <span className="h-muted" style={{ fontWeight: 500 }}>· {needMeta?.blurb}</span></div>
              </div>
            </div>
            <div className="sumrow">
              <span className="sum-ico" aria-hidden><MapPin width={18} height={18} /></span>
              <div className="grow">
                <div className="tiny h-muted">Where</div>
                <div className="strong">{effectiveCity ? effectiveCity.name : "Pick a city"} {geo ? "· your GPS" : ""}</div>
              </div>
            </div>
            <div className="sumrow">
              <span className="sum-ico" aria-hidden><Globe width={18} height={18} /></span>
              <div className="grow">
                <div className="tiny h-muted">Language at the clinic</div>
                <div className="strong">{LANGUAGES.find((l) => l.code === lang)?.label} <span className="h-muted" style={{ fontWeight: 500 }}>— checked for this hour</span></div>
              </div>
            </div>
          </section>

          {err && <div className="note danger small mt1" role="alert">{err}</div>}

          <button className="btn" style={{ marginTop: 16 }} onClick={goResults}>
            <Nurse width={19} height={19} /> Show verified places nearby
          </button>
          <p className="tiny h-muted center" style={{ marginTop: 10 }}>
            <Clock width={12} height={12} style={{ verticalAlign: -1 }} /> Open now and language-staffed now · ranked by verification, then travel time · never pay-to-rank
          </p>
          <div className="note info small mt2">
            <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> If you feel worse, go back and check again — or just call {emergencyNumbers.unified ?? "112"}.
          </div>
        </>
      )}
    </div>
  );
}
