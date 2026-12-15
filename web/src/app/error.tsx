"use client";

import Link from "next/link";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "24px 16px" }}>
      <div className="emergency-bar" style={{ borderRadius: 12, position: "static", marginBottom: 16 }}>
        <span>Emergency? Call 112</span>
      </div>
      <div className="card stack">
        <h2 style={{ margin: 0 }}>Something went wrong</h2>
        <p className="small h-muted">Try again — or if you need help right now, call us and a coordinator will take it from here.</p>
        <button className="btn" onClick={reset}>Try again</button>
        <Link href="/" className="btn secondary">Back to home</Link>
        <a href="tel:112" className="btn danger">Call 112</a>
      </div>
    </div>
  );
}
