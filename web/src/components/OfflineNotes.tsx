"use client";

import { useEffect, useState } from "react";
import { Siren } from "./icons";

/** User-entered, stored ONLY in this browser (localStorage). Never sent to a server. */
export default function OfflineNotes() {
  const [allergies, setAllergies] = useState("");
  const [conditions, setConditions] = useState("");
  const [meds, setMeds] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("cc_offline_card");
      if (raw) { const d = JSON.parse(raw); setAllergies(d.allergies ?? ""); setConditions(d.conditions ?? ""); setMeds(d.meds ?? ""); setSaved(true); }
    } catch { /* ignore */ }
  }, []);

  function save() {
    try {
      localStorage.setItem("cc_offline_card", JSON.stringify({ allergies, conditions, meds }));
      setSaved(true);
    } catch { /* ignore */ }
  }

  return (
    <section className="card stack mt2" aria-label="Show this to a doctor card">
      <h3><Siren width={16} height={16} style={{ verticalAlign: -2, color: "var(--danger)" }} /> Show this to a doctor or driver</h3>
      <p className="small h-muted mb0">Saved only on this device. It&apos;s never uploaded, and it&apos;s the fastest way to tell a stranger your allergies in an emergency.</p>
      <label className="field">
        <span>Allergies</span>
        <input className="input" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="e.g. penicillin, peanuts" />
      </label>
      <label className="field">
        <span>Long-term conditions</span>
        <input className="input" value={conditions} onChange={(e) => setConditions(e.target.value)} placeholder="e.g. asthma, diabetes" />
      </label>
      <label className="field">
        <span>Medicines you take</span>
        <input className="input" value={meds} onChange={(e) => setMeds(e.target.value)} placeholder="e.g. salbutamol inhaler" />
      </label>
      <button className="btn secondary" onClick={save}>{saved ? "Saved on this device ✓" : "Save on this device"}</button>
      {saved && (
        <div className="muted-box tiny">
          <strong>Emergency note:</strong> Allergic to {allergies || "—"}. Conditions: {conditions || "—"}. Medicines: {meds || "—"}.
        </div>
      )}
      <button className="btn ghost sm" onClick={() => { localStorage.removeItem("cc_offline_card"); setAllergies(""); setConditions(""); setMeds(""); setSaved(false); }} style={{ width: "auto" }}>Erase card from this device</button>
    </section>
  );
}
