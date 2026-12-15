"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Doc, Check, Chat } from "./icons";

const AGE_BANDS = ["Under 1", "1–4", "5–12", "13–17", "18–30", "31–50", "51–70", "70+"];
const SYMPTOM_CHIPS = ["Fever", "Cough", "Vomiting", "Diarrhoea", "Stomach pain", "Headache", "Rash", "Injury / wound", "Breathing trouble", "Dizziness", "Tooth pain", "Urinary pain"];

export default function HandoffBuilder({
  caseId, facilityId, defaultLang,
}: {
  caseId: string;
  facilityId: string | null;
  defaultLang: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [chips, setChips] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<Record<string, string>>({});

  if (!facilityId && !open) {
    return null;
  }

  async function submit(formData: FormData) {
    setSaving(true); setErr(null);
    const combined = [...chips, formData.get("symptoms_text")].filter(Boolean).join(", ");
    formData.set("symptoms", combined);
    formData.set("preferred_language", defaultLang);
    try {
      const { createHandoffAction } = await import("@/app/actions");
      const res = await createHandoffAction(caseId, formData);
      if (!res.ok) { setErr(res.error); setSaving(false); return; }
      setLink(`${window.location.origin}${res.url}`);
      setPreview(Object.fromEntries(formData.entries()) as Record<string, string>);
    } catch {
      setErr("Couldn't create the pack. Try again.");
    }
    setSaving(false);
    router.refresh();
  }

  if (link) {
    return (
      <section className="card stack mt2">
        <h3><Check width={16} height={16} style={{ verticalAlign: -2, color: "var(--ok)" }} /> Handoff pack ready</h3>
        <p className="small h-muted">Show this to the clinic, or send it by WhatsApp. It expires in 24 hours and you&apos;ll see when they open it.</p>
        <div className="muted-box tiny" style={{ wordBreak: "break-all" }}>{link}</div>
        <div className="btn-row">
          <button className="btn secondary sm" onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button>
          <a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent("CareCompass handoff: " + link)}`} target="_blank" rel="noreferrer"><Chat width={15} height={15} /> WhatsApp</a>
        </div>
        <details className="muted-box">
          <summary className="small strong" style={{ cursor: "pointer" }}>Preview</summary>
          <div className="tiny" style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>
            {Object.entries(preview).filter(([k]) => k !== "preferred_language").map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join("\n")}
          </div>
        </details>
      </section>
    );
  }

  if (!open) {
    return (
      <button className="btn secondary mt2" onClick={() => setOpen(true)} style={{ width: "100%" }}>
        <Doc width={17} height={17} /> Prepare a handoff pack for the clinic
      </button>
    );
  }

  return (
    <section className="card stack mt2">
      <h3><Doc width={16} height={16} style={{ verticalAlign: -2, color: "var(--brand)" }} /> Handoff pack</h3>
      <p className="small h-muted mb0">One page the clinic can read in 20 seconds — so you don&apos;t have to explain everything across a language barrier. Nothing here is required except what you choose to share.</p>
      <form action={submit as unknown as (fd: FormData) => void}>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow">
            <span>Name (optional)</span>
            <input className="input" name="name" maxLength={80} autoComplete="name" />
          </label>
          <label className="field" style={{ width: 130 }}>
            <span>Age band</span>
            <select className="input" name="age_band" defaultValue="31–50">
              {AGE_BANDS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: "0 0 10px" }}>
          <legend className="tiny strong" style={{ color: "var(--ink-2)", marginBottom: 6 }}>Symptoms — tap any that apply</legend>
          <div className="chips">
            {SYMPTOM_CHIPS.map((s) => (
              <button type="button" key={s} className={`chip ${chips.has(s) ? "on" : ""}`} onClick={() => {
                const next = new Set(chips); if (next.has(s)) next.delete(s); else next.add(s); setChips(next);
              }} aria-pressed={chips.has(s)}>{s}</button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>In your own words (optional, 280 characters)</span>
          <input className="input" name="symptoms_text" maxLength={220} placeholder="e.g. started last night after dinner…" />
        </label>

        <div className="row" style={{ gap: 10 }}>
          <label className="field grow">
            <span>How long?</span>
            <input className="input" name="duration" maxLength={60} placeholder="e.g. since 11 pm" />
          </label>
          <label className="field" style={{ width: 140 }}>
            <span>Pregnant?</span>
            <select className="input" name="pregnant" defaultValue="No">
              <option>No</option><option>Yes</option><option>Prefer not to say</option>
            </select>
          </label>
        </div>

        <label className="field">
          <span>Allergies (medicines, food, latex…)</span>
          <input className="input" name="allergies" maxLength={200} placeholder="e.g. penicillin; none" />
        </label>
        <label className="field">
          <span>Current medicines</span>
          <input className="input" name="medications" maxLength={200} placeholder="e.g. thyroxine 50mcg daily" />
        </label>

        <div className="row" style={{ gap: 10 }}>
          <label className="field grow">
            <span>Insurer (optional)</span>
            <input className="input" name="insurer" maxLength={80} placeholder="e.g. Allianz travel" />
          </label>
          <label className="field grow">
            <span>Policy number (optional)</span>
            <input className="input" name="policy_no" maxLength={60} />
          </label>
        </div>

        {err && <div className="note danger small">{err}</div>}
        <div className="btn-row">
          <button type="button" className="btn secondary" onClick={() => setOpen(false)}>Cancel</button>
          <button type="submit" className="btn" disabled={saving}>{saving ? "Creating…" : "Create handoff pack"}</button>
        </div>
        <p className="tiny h-muted mb0">Link is random, expires in 24 h, and each time the clinic opens it we log a view (you&apos;ll see &quot;Viewed&quot;).</p>
      </form>
    </section>
  );
}
