"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LANGUAGES, type City } from "@/lib/types";
import { Phone, Chat, Check, Warning } from "./icons";

export default function ConnectForm({
  cities, cityId, cityName, citySlug, need, lang, facilityId, partnerSlug,
}: {
  cities: City[];
  cityId: string;
  cityName: string;
  citySlug: string;
  need: string;
  lang: string;
  facilityId: string | null;
  partnerSlug: string | null;
}) {
  const router = useRouter();
  const [channel, setChannel] = useState<"call" | "whatsapp" | "callback">("callback");
  const [phone, setPhone] = useState("");
  const [language, setLanguage] = useState(lang);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [city, setCity] = useState(cityId);

  const phoneOk = /^\+?[0-9][0-9\s\-]{7,17}$/.test(phone.trim());

  async function submit() {
    if (!city) { setErr("Choose your city."); return; }
    if (!consent) { setErr("Please tick the consent box so we can arrange care."); return; }
    if (channel === "callback" && !phoneOk) { setErr("Enter a valid phone number with country code (e.g. +44… or +91…)."); return; }
    setBusy(true); setErr(null);
    try {
      const { createCaseAction } = await import("@/app/actions");
      const res = await createCaseAction({
        cityId: city, need: need as "gp", language,
        channel: channel === "call" ? "voice" : channel === "whatsapp" ? "whatsapp" : "web",
        facilityId: facilityId || null,
        phone: phone.trim() || null,
      });
      if (!res.ok) { setErr("Something went wrong. Try again or call the helpline directly."); setBusy(false); return; }
      router.push(`/case/${res.caseId}?via=${channel}`);
    } catch {
      setErr("Something went wrong. Try again or call the helpline directly.");
      setBusy(false);
    }
  }

  if (busy) {
    return (
      <div className="card stack center" style={{ padding: 30 }} role="status">
        <div className="spinner" style={{ margin: "0 auto" }} />
        <h3>Connecting you to a coordinator…</h3>
        <p className="small h-muted mb0">Keep this page open. A coordinator will see your case and this screen will update.</p>
      </div>
    );
  }

  return (
    <>
      <div className="hero" style={{ paddingBottom: 2 }}>
        <span className="kicker" style={{ color: "var(--brand)" }}>Free · 24×7 · a human answers</span>
        <h1 style={{ fontSize: 27, margin: "8px 0 8px" }}>Talk to a real person.</h1>
        <p>A CareCompass coordinator works for you, not the clinic. They can call ahead, confirm a doctor will see you, and stay with you until you arrive.</p>
      </div>

      <div className="card stack mt2">
        <label className="field" style={{ marginBottom: 0 }}>
          <span>City you&apos;re in</span>
          <select className="input" value={city} onChange={(e) => setCity(e.target.value)}>
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {!cityId && <div className="note small">Pick a city above.</div>}
      </div>

      <h2 className="kicker" style={{ marginTop: 20, marginBottom: 8 }}>How do you want to reach us?</h2>
      <div className="tiles" style={{ gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
        <button className={`tile chan ${channel === "callback" ? "selected" : ""}`} onClick={() => setChannel("callback")} aria-pressed={channel === "callback"}>
          <span className="ico"><Phone width={20} height={20} /></span>
          <span style={{ fontSize: 13.5 }}>Call me back</span>
        </button>
        <button className={`tile chan ${channel === "call" ? "selected" : ""}`} onClick={() => setChannel("call")} aria-pressed={channel === "call"}>
          <span className="ico"><Phone width={20} height={20} /></span>
          <span style={{ fontSize: 13.5 }}>Call now</span>
        </button>
        <button className={`tile chan ${channel === "whatsapp" ? "selected" : ""}`} onClick={() => setChannel("whatsapp")} aria-pressed={channel === "whatsapp"}>
          <span className="ico"><Chat width={20} height={20} /></span>
          <span style={{ fontSize: 13.5 }}>WhatsApp</span>
        </button>
      </div>

      {channel === "callback" && (
        <label className="field mt2">
          <span>Your phone or WhatsApp number (with country code)</span>
          <input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="+44 7700 900123" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={phone.length > 0 && !phoneOk} />
          <span className="tiny h-muted">We&apos;ll call within 2 minutes during pilot hours. We never share your number with a clinic.</span>
        </label>
      )}

      {channel === "call" && (
        <div className="note info small mt2">
          Tapping <strong>Start</strong> opens your dialler to our masked helpline number. Your real number is never shown to the clinic.
        </div>
      )}
      {channel === "whatsapp" && (
        <div className="note info small mt2">
          Tapping <strong>Start</strong> opens WhatsApp to our helpline with a pre-filled message: <em>&quot;I need a doctor in {cityName || "…"}.&quot;</em>
        </div>
      )}

      <label className="field mt2">
        <span>Language you prefer</span>
        <select className="input" value={language} onChange={(e) => setLanguage(e.target.value)}>
          {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
      </label>

      <label className={`check brand ${consent ? "checked" : ""}`}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span style={{ fontSize: 14 }}>I agree CareCompass may store the details I enter to arrange care. <a href="/privacy" style={{ textDecoration: "underline" }}>Privacy</a>. Health details are deleted 90 days after the case closes.</span>
      </label>

      {err && <div className="note danger small" role="alert"><Warning width={14} height={14} style={{ verticalAlign: -2 }} /> {err}</div>}

      <button className="btn mt2" onClick={submit} disabled={channel === "callback" && !phoneOk}>
        {channel === "call" ? "Start call" : channel === "whatsapp" ? "Open WhatsApp" : "Call me back"}
      </button>
      <p className="tiny h-muted center mt1">
        <Check width={12} height={12} style={{ verticalAlign: -1 }} /> Free for travellers · a human answers · if no coordinator accepts in 2 minutes we escalate automatically
      </p>
    </>
  );
}
