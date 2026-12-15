"use client";

import { useEffect, useState } from "react";
import { Ambulance, Phone, Siren, MapPin } from "./icons";

type ER = { id: string; name_en: string; address_en: string; phone_public: string; travel_min: number };

export function EmergencyScreen({
  numbers, onClose, cityId,
}: {
  numbers: Record<string, string>;
  onClose: () => void;
  cityId: string | null;
}) {
  const [ers, setErs] = useState<ER[]>([]);
  const unified = numbers.unified ?? "112";
  const ambulance = numbers.ambulance ?? "108";

  useEffect(() => {
    if (!cityId) return;
    let live = true;
    import("@/app/actions").then(async ({ emergencyErListAction }) => {
      try {
        const res = await emergencyErListAction(cityId);
        if (live && res.ok) setErs(res.ers);
      } catch { /* best-effort: dial buttons still work */ }
    });
    return () => { live = false; };
  }, [cityId]);

  return (
    <div className="emergency-screen" role="alertdialog" aria-label="Emergency" aria-modal="true">
      <div className="inner">
        <div className="row between" style={{ marginBottom: 14 }}>
          <div className="row" style={{ color: "var(--danger)" }}>
            <Siren width={26} height={26} />
            <strong style={{ fontSize: 20 }}>This looks like an emergency</strong>
          </div>
          <button className="btn sm secondary" onClick={onClose}>Close</button>
        </div>

        <p className="strong" style={{ fontSize: 16.5 }}>
          Call now. Don&apos;t wait for search results. If someone is in danger, call {unified} now.
        </p>

        <a className="dial" href={`tel:${unified}`} aria-label={`Call ${unified} — all emergency services`}>
          <Phone className="ico" />
          <span className="grow">All emergencies<div className="tiny" style={{ fontWeight: 600, opacity: .9 }}>Police · Fire · Ambulance</div></span>
          <span className="num">{unified}</span>
        </a>

        <a className="dial second" href={`tel:${ambulance}`} aria-label={`Call ${ambulance} — ambulance`}>
          <Ambulance className="ico" />
          <span className="grow">Ambulance<div className="tiny" style={{ fontWeight: 600, color: "var(--ink-3)" }}>Free government ambulance</div></span>
          <span className="num">{ambulance}</span>
        </a>

        {numbers.women && (
          <a className="dial second" href={`tel:${numbers.women}`} aria-label={`Call ${numbers.women} — women's helpline`}>
            <Phone className="ico" />
            <span className="grow">Women&apos;s helpline</span>
            <span className="num">{numbers.women}</span>
          </a>
        )}

        {ers.length > 0 && (
          <>
            <h3 style={{ marginTop: 18 }}>Nearest 24×7 emergency rooms</h3>
            <div className="stack">
              {ers.map((e) => (
                <div key={e.id} className="card" style={{ borderColor: "var(--danger)" }}>
                  <div className="strong">{e.name_en}</div>
                  <div className="meta small">{e.address_en}</div>
                  <div className="row between mt1">
                    <span className="meta small"><MapPin width={13} height={13} style={{ verticalAlign: -2 }} /> ~{Math.round(e.travel_min)} min</span>
                    <a className="btn sm danger" href={`tel:${e.phone_public}`} style={{ width: "auto" }}>
                      <Phone width={15} height={15} /> Call ER
                    </a>
                  </div>
                </div>
              ))}
            </div>
            <p className="tiny h-muted mt1">For a driver: show the address above, or open the <a href="/card" style={{ textDecoration: "underline" }}>offline emergency card</a>.</p>
          </>
        )}
        <p className="tiny h-muted mt2">CareCompass doesn&apos;t dispatch ambulances. Government services (112 / 108) do. We just make them one tap away.</p>
      </div>
    </div>
  );
}
