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
    <form className="card stack" onSubmit={submit}>
      <h2 style={{ margin: 0 }}>Staff sign-in</h2>
      <p className="small h-muted">Pilot demo console. Real staff auth (email OTP + JWT, role-based) replaces this PIN before any live travellers are handled.</p>
      <label className="field">
        <span>Console PIN</span>
        <input className="input" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="4-digit PIN" autoFocus />
      </label>
      {err && <div className="note danger small" role="alert">{err}</div>}
      <button className="btn" disabled={busy || pin.length < 4}>{busy ? "Checking…" : "Sign in"}</button>
      <p className="tiny h-muted mb0">Demo PIN is configured via <code>OPS_DEMO_PIN</code>; default is <code>SET-BEFORE-PILOT</code> in local dev.</p>
    </form>
  );
}
