"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function OpsLogin() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const { opsLoginAction } = await import("@/app/actions");
      const res = await opsLoginAction(pin);
      if (!res.ok) { setErr(res.error); setBusy(false); return; }
      router.refresh();
    } catch {
      setErr("Could not sign in"); setBusy(false);
    }
  }

  return (
    <form className="card stack center" onSubmit={submit} style={{ padding: 26 }}>
      <span className="empty-ico" aria-hidden>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
      </span>
      <h2 style={{ margin: 0 }}>Staff sign-in</h2>
      <p className="small h-muted">Pilot demo console. Real staff auth (email OTP + JWT, role-based) replaces this PIN before any live travellers are handled.</p>
      <label className="field" style={{ textAlign: "left", width: "100%" }}>
        <span>Console PIN</span>
        <input className="input" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="4-digit PIN" autoFocus />
      </label>
      {err && <div className="note danger small" role="alert">{err}</div>}
      <button className="btn" disabled={busy || pin.length < 4}>{busy ? "Checking…" : "Sign in"}</button>
      <p className="tiny h-muted mb0">Demo PIN is configured via <code>OPS_DEMO_PIN</code>; default is <code>SET-BEFORE-PILOT</code> in local dev.</p>
    </form>
  );
}
