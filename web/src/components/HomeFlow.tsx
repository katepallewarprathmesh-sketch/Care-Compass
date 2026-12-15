"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LANGUAGES, NEEDS, RED_FLAGS, type City, type Need } from "@/lib/types";
import { NEED_ICONS, Phone, Siren, Ambulance, MapPin, Globe, Nurse, Chevron, Warning, Shield, Clock, Chat } from "./icons";
import { EmergencyScreen } from "./EmergencyScreen";

type Step = "home" | "flags" | "choose";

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
            setCitySlug(res.city.slug);
            setLocLabel(`${res.city.name} · ${res.km} km from city centre`);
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

  const effectiveCity = activeCity ?? (cities.length === 1 ? cities[0] : cities.find((c) => c.slug === "goa") ?? null);

  if (emergency) {
    return <EmergencyScreen numbers={emergencyNumbers} onClose={() => { setEmergency(false); setFlags(new Set()); }} cityId={effectiveCity?.id ?? null} />;
  }

  return (
    <div>
      {step === "home" && (
        <>
          <section aria-label="Where are you" className="card stack">
            <div className="row between">
              <div className="row">
                <MapPin width={20} height={20} style={{ color: "var(--brand)" }} />
                <div>
                  <div className="strong">{effectiveCity ? effectiveCity.name : "Choose your city"}</div>
                  <div className="meta small">{locLabel || (geoState === "ok" ? "Using your location" : "GPS or pick a city")}</div>
                </div>
              </div>
              {geoState !== "ok" && (
                <button className="btn sm secondary" onClick={useMyLocation} disabled={geoState === "asking"}>
                  {geoState === "asking" ? "Locating…" : "Use my location"}
                </button>
              )}
            </div>
            <div className="chips" role="group" aria-label="City">
              {cities.map((c) => (
                <button key={c.slug} className={`chip ${citySlug === c.slug ? "on" : ""}`} onClick={() => { setCitySlug(c.slug); setErr(null); if (geoState !== "ok") setLocLabel(""); }} aria-pressed={citySlug === c.slug}>
                  {c.name}
                </button>
              ))}
            </div>
            {err && <div className="note danger small" role="alert">{err}</div>}
          </section>

          <div className="row mt2" style={{ gap: 10 }}>
            <Globe width={18} height={18} style={{ color: "var(--ink-3)" }} />
            <label htmlFor="lang" className="small strong" style={{ color: "var(--ink-2)" }}>I speak</label>
            <select id="lang" className="input" style={{ minHeight: 42, padding: "8px 10px" }} value={lang} onChange={(e) => setLang(e.target.value)}>
              {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </div>

          <h2>I need a doctor</h2>
          <p className="h-muted small" style={{ marginTop: -4 }}>CareCompass helps you find care. We don&apos;t give medical advice or diagnose.</p>

          <div className="tiles" role="group" aria-label="What kind of help">
            {NEEDS.map((n) => {
              const Ico = NEED_ICONS[n.icon];
              return (
                <button key={n.code} className={`tile ${need === n.code ? "selected" : ""}`} onClick={() => { setNeed(n.code); setStep("flags"); setFlags(new Set()); }} aria-pressed={need === n.code}>
                  <Ico width={28} height={28} className="ico" />
                  <span>{n.label}<small>{n.blurb}</small></span>
                </button>
              );
            })}
          </div>

          <div className="divider" />

          <Link href="/connect" className="btn secondary" style={{ width: "100%" }}>
            <Chat width={19} height={19} /> Talk to a person
          </Link>
          <p className="tiny h-muted center mt1">Free for travellers. A 24×7 coordinator can call the clinic for you.</p>

          <div className="divider" />
          <section className="card stack" aria-label="Why trust CareCompass">
            <h3><Shield width={16} height={16} style={{ verticalAlign: -2, color: "var(--brand)" }} /> Verified, not just listed</h3>
            <p className="small h-muted mb0">Every place is checked against doctor registries, phoned for hours and languages, and sited with evidence you can see. No one can pay to rank higher.</p>
            <div className="chips">
              <span className="badge t3">Tourist-ready</span>
              <span className="badge t2">Site-verified</span>
              <span className="badge t1">Registry-checked</span>
            </div>
          </section>

          <p className="tiny h-muted center mt2">
            <Link href="/card" style={{ textDecoration: "underline" }}>Offline emergency card</Link>
            {" · "}
            <Link href="/ops" style={{ textDecoration: "underline" }}>Coordinator console</Link>
            {" · "}
            <Link href="/partners/pilot-hotel-goa" style={{ textDecoration: "underline" }}>Hotel partner</Link>
          </p>
        </>
      )}

      {step === "flags" && (
        <>
          <button className="btn ghost" style={{ width: "auto" }} onClick={() => setStep("home")}>← Back</button>
          <h2 style={{ marginTop: 6 }}>Before we search: is this an emergency?</h2>
          <p className="small h-muted">Tick anything that&apos;s true right now. This is a fixed safety list checked by a clinician — it doesn&apos;t diagnose.</p>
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
            <div className="note danger" role="alert">
              <strong>If any of these is true, call for an ambulance now.</strong> Don&apos;t wait for search results.
            </div>
          )}
          <div className="btn-row mt2">
            {flags.size > 0
              ? <button className="btn danger" onClick={() => setEmergency(true)}><Siren width={20} height={20} /> Show emergency numbers</button>
              : <button className="btn" onClick={continueFromFlags}>None of these — continue <Chevron width={18} height={18} /></button>}
          </div>
          <button className="btn ghost mt1" onClick={() => { setFlags(new Set()); setEmergency(true); }} style={{ fontSize: 14.5 }}>
            <Phone width={17} height={17} /> Call {emergencyNumbers.unified ?? "112"} directly
          </button>
        </>
      )}

      {step === "choose" && (
        <>
          <button className="btn ghost" style={{ width: "auto" }} onClick={() => setStep("home")}>← Back</button>
          <h2 style={{ marginTop: 6 }}>Who needs care?</h2>
          <div className="tiles" role="group" aria-label="What kind of help">
            {NEEDS.map((n) => {
              const Ico = NEED_ICONS[n.icon];
              return (
                <button key={n.code} className={`tile ${need === n.code ? "selected" : ""}`} onClick={() => setNeed(n.code)} aria-pressed={need === n.code}>
                  <Ico width={28} height={28} className="ico" />
                  <span>{n.label}<small>{n.blurb}</small></span>
                </button>
              );
            })}
          </div>
          <div className="card mt2 stack">
            <div className="row">
              <Globe width={18} height={18} style={{ color: "var(--brand)" }} />
              <div className="grow">
                <div className="strong small">Language at the clinic</div>
                <div className="meta tiny">{LANGUAGES.find((l) => l.code === lang)?.label} — we check who speaks it at this hour</div>
              </div>
            </div>
            <div className="row">
              <MapPin width={18} height={18} style={{ color: "var(--brand)" }} />
              <div className="grow">
                <div className="strong small">Where</div>
                <div className="meta tiny">{effectiveCity ? effectiveCity.name : "Pick a city"} {geo ? "· your GPS" : ""}</div>
              </div>
            </div>
          </div>
          {err && <div className="note danger small mt1" role="alert">{err}</div>}
          <button className="btn mt2" onClick={goResults}>
            <Nurse width={19} height={19} /> Show verified places nearby
          </button>
          <p className="tiny h-muted center mt1"><Clock width={12} height={12} style={{ verticalAlign: -1 }} /> Open now and language-staffed now, ranked by verification then travel time. Never pay-to-rank.</p>
          <div className="note info small mt2">
            <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> If you chose &quot;None of these&quot; and you feel worse, go back and check again — or just call {emergencyNumbers.unified ?? "112"}.
          </div>
        </>
      )}
    </div>
  );
}
