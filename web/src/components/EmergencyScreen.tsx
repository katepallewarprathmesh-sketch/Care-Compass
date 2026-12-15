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
      <div className="inner fade-up">
        <div className="es-top">
          <div className="es-title">
            <span className="es-bub" aria-hidden><Siren width={20} height={20} /></span>
            This looks like an emergency
          </div>
          <button className="es-close" onClick={onClose}>Close</button>
        </div>

        <p className="es-lead">
          <strong>Call now.</strong> Don&apos;t wait for search results. If someone is in danger, call {unified} now.
        </p>

        <a className="dial" href={`tel:${unified}`} aria-label={`Call ${unified} — all emergency services`}>
          <Phone className="ico" />
          <span className="grow">
            All emergencies
            <div className="sub">Police · Fire · Ambulance</div>
          </span>
          <span className="num">{unified}</span>
        </a>

        <a className="dial second" href={`tel:${ambulance}`} aria-label={`Call ${ambulance} — ambulance`}>
          <Ambulance className="ico" />
          <span className="grow">
            Ambulance
            <div className="sub">Free government ambulance</div>
          </span>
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
          <div className="es-section">
            <h3>Nearest 24×7 emergency rooms</h3>
            {ers.map((e) => (
              <div key={e.id} className="es-er">
                <div className="grow">
                  <div className="name">{e.name_en}</div>
                  <div className="addr">{e.address_en}</div>
                  <div className="addr"><MapPin width={11} height={11} style={{ verticalAlign: -1 }} /> ~{Math.max(1, Math.round(e.travel_min))} min away</div>
                </div>
                <a className="es-call" href={`tel:${e.phone_public}`} aria-label={`Call ${e.name_en}`}>
                  <Phone width={15} height={15} /> Call ER
                </a>
              </div>
            ))}
            <p className="es-foot">For a driver: show the address above, or open the offline emergency card.</p>
          </div>
        )}

        <p className="es-foot">
          CareCompass doesn&apos;t dispatch ambulances. Government services (112 / 108) do. We just make them one tap away.
        </p>
      </div>
    </div>
  );
}
