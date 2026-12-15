"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "./icons";

function Stars({ name, label, value, onChange }: { name: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="row between" style={{ padding: "6px 0" }}>
      <span className="small strong">{label}</span>
      <div className="row" role="radiogroup" aria-label={label} style={{ gap: 4 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`${n} out of 5`}
            onClick={() => onChange(n)}
            style={{ width: 40, height: 40, borderRadius: 10, border: `1.5px solid ${value >= n ? "var(--brand)" : "var(--line)"}`, background: value >= n ? "var(--brand-soft)" : "transparent", color: value >= n ? "var(--brand)" : "var(--ink-3)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill={value >= n ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21l1.2-6.9-5-4.9 6.9-1z" /></svg>
          </button>
        ))}
      </div>
    </div>
  );
}

const ITEM_OPTIONS = [
  { code: "CONSULT_GP", label: "Doctor consultation (GP)" },
  { code: "ER_VISIT_BASIC", label: "Emergency room visit" },
  { code: "LAB_CBC", label: "Blood count (CBC)" },
  { code: "LAB_MALARIA_DENGUE_PANEL", label: "Malaria / dengue test" },
  { code: "XRAY_CHEST", label: "Chest X-ray" },
  { code: "XRAY_LIMB", label: "Limb X-ray" },
  { code: "IV_FLUIDS_SESSION", label: "IV fluids" },
  { code: "MINOR_SUTURE", label: "Stitches / wound" },
];

export default function PostVisitForm({ caseId, facilityId }: { caseId: string; facilityId: string | null }) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [care, setCare] = useState(0);
  const [priceClarity, setPriceClarity] = useState(0);
  const [language, setLanguage] = useState(0);
  const [total, setTotal] = useState("");
  const [share, setShare] = useState(true);
  const [items, setItems] = useState<{ code: string; rupees: string }[]>([{ code: "CONSULT_GP", rupees: "" }]);

  async function submit(formData: FormData) {
    setBusy(true); setErr(null);
    if (care) formData.set("care", String(care));
    if (priceClarity) formData.set("priceClarity", String(priceClarity));
    if (language) formData.set("language", String(language));
    formData.set("shareConsent", share ? "true" : "false");
    formData.set("items", JSON.stringify(items.filter((i) => Number(i.rupees) > 0).map((i) => ({ serviceCode: i.code, rupees: Number(i.rupees) }))));
    try {
      const { submitBillAction } = await import("@/app/actions");
      const res = await submitBillAction(caseId, formData);
      if (!res.ok) { setErr(res.error); setBusy(false); return; }
      setDone(true);
      router.refresh();
    } catch {
      setErr("Couldn't save. Please try again.");
    }
    setBusy(false);
  }

  if (done) {
    return (
      <section className="card stack mt3 center" style={{ padding: 22 }}>
        <Check width={30} height={30} style={{ color: "var(--ok)", margin: "0 auto" }} />
        <h3>Thank you — this makes the next traveller&apos;s estimate better.</h3>
        <p className="small h-muted mb0">Your ratings are stored. {share ? "Amounts you shared are now part of the city price band." : "You opted out of sharing amounts."}</p>
      </section>
    );
  }

  return (
    <section className="card stack mt3">
      <h3>After your visit</h3>
      <p className="small h-muted mb0">Two quick things: how it went, and what you actually paid (if you&apos;re happy to share the amount — anonymously).</p>
      <form action={submit as unknown as (fd: FormData) => void}>
        <Stars name="care" label="Care quality" value={care} onChange={setCare} />
        <Stars name="price" label="Clarity of pricing" value={priceClarity} onChange={setPriceClarity} />
        <Stars name="lang" label="Language — did someone speak yours?" value={language} onChange={setLanguage} />

        <hr className="divider" />

        <label className="field">
          <span>What did you pay in total? (₹, optional)</span>
          <input className="input" name="total" inputMode="decimal" placeholder="e.g. 1250" value={total} onChange={(e) => setTotal(e.target.value)} required />
        </label>

        <label className="field">
          <span>Who was the bill for?</span>
          <select className="input" name="patientType" defaultValue="all">
            <option value="all">Prefer not to say</option>
            <option value="foreign">Foreign passport holder</option>
            <option value="domestic">Indian resident</option>
          </select>
        </label>

        <fieldset style={{ border: 0, padding: 0, margin: "0 0 10px" }}>
          <legend className="tiny strong" style={{ color: "var(--ink-2)", marginBottom: 6 }}>Amounts for any of these you were charged (optional)</legend>
          {items.map((it, idx) => (
            <div key={idx} className="row" style={{ gap: 8, marginBottom: 8 }}>
              <select className="input grow" value={it.code} onChange={(e) => { const n = [...items]; n[idx] = { ...n[idx], code: e.target.value }; setItems(n); }}>
                {ITEM_OPTIONS.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
              </select>
              <input className="input" style={{ width: 110 }} inputMode="decimal" placeholder="₹" value={it.rupees} onChange={(e) => { const n = [...items]; n[idx] = { ...n[idx], rupees: e.target.value }; setItems(n); }} />
              {items.length > 1 && <button type="button" className="btn sm ghost" style={{ minWidth: 40 }} onClick={() => setItems(items.filter((_, i) => i !== idx))} aria-label="Remove item">×</button>}
            </div>
          ))}
          <button type="button" className="btn sm secondary" onClick={() => setItems([...items, { code: "LAB_CBC", rupees: "" }])}>+ Add another item</button>
        </fieldset>

        <label className="field">
          <span>Anything for our team? (private, 140 characters)</span>
          <input className="input" name="note" maxLength={140} placeholder="e.g. they added a charge I wasn't expecting…" />
        </label>

        <label className="check" style={{ borderColor: share ? "var(--brand)" : undefined, background: share ? "var(--brand-soft)" : undefined }}>
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
          <span style={{ fontSize: 14 }}>Share my bill amounts (anonymously) to help other travellers. No name, no contact, no link back to you.</span>
        </label>

        {err && <div className="note danger small">{err}</div>}
        <button className="btn" type="submit" disabled={busy || !total}>
          {busy ? "Saving…" : "Send"}
        </button>
        <p className="tiny h-muted center mb0">Uploading a photo of the bill is coming next; amounts you enter go into the city band after a check.</p>
      </form>
    </section>
  );
}
