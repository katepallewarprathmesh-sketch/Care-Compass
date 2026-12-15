import Link from "next/link";
import { Phone } from "./icons";

/** Persistent red emergency bar (F-01). One tap dials 112; the icon + text carry meaning, not colour alone. */
export function EmergencyBar({ number = "112" }: { number?: string }) {
  return (
    <a href={`tel:${number}`} className="emergency-bar" aria-label={`Emergency. Call ${number} now`}>
      <Phone width={20} height={20} />
      <span>Emergency? Call {number}</span>
      <small className="sr-only">, one tap opens your dialler</small>
    </a>
  );
}

export function AppBar({ title, back, right, brand = false }: { title?: string; back?: string; right?: React.ReactNode; brand?: boolean }) {
  return (
    <header className="appbar">
      {back ? (
        <Link href={back} className="back" aria-label="Back">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
        </Link>
      ) : null}
      {brand ? (
        <span className="brand" style={{ color: "var(--brand)" }}>
          <svg viewBox="0 0 32 32" className="logo" aria-hidden><circle cx="16" cy="16" r="15" fill="currentColor" /><path d="M13.5 8h5v5.5H24v5h-5.5V24h-5v-5.5H8v-5h5.5z" fill="#fff" /></svg>
          <span style={{ color: "var(--ink)" }}>CareCompass</span>
        </span>
      ) : (
        <h1>{title}</h1>
      )}
      {right ? <div className="row" style={{ gap: 6 }}>{right}</div> : null}
    </header>
  );
}

export function TierBadge({ tier }: { tier: number }) {
  const labels: Record<number, string> = { 0: "Not currently verified", 1: "Registry-checked", 2: "Site-verified", 3: "Tourist-ready" };
  const cls = tier >= 3 ? "t3" : tier === 2 ? "t2" : tier === 1 ? "t1" : "t0";
  return (
    <span className={`badge ${cls}`}>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z" /></svg>
      {labels[tier] ?? labels[0]}
    </span>
  );
}
