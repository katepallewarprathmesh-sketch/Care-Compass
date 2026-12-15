"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Check, Phone, Warning, Chat } from "./icons";

export default function CaseActions({ caseId, status }: { caseId: string; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  function act(to: "EN_ROUTE" | "ARRIVED") {
    setErr(null);
    startTransition(async () => {
      const { travelerTransitionAction } = await import("@/app/actions");
      const res = await travelerTransitionAction(caseId, to);
      if (!res.ok) setErr(res.error);
      router.refresh();
    });
  }

  const canEnRoute = ["PROVIDER_CONFIRMED", "PROVIDER_MATCHED", "TRIAGED"].includes(status);
  const canArrive = ["EN_ROUTE", "PROVIDER_CONFIRMED", "PROVIDER_MATCHED", "TRIAGED"].includes(status);

  return (
    <section className="card stack mt1" aria-label="Your next step">
      {err && <div className="note danger small" role="alert">{err}</div>}
      {canArrive && status !== "EN_ROUTE" && (
        <button className="btn" onClick={() => act("ARRIVED")} disabled={pending}>
          <Check width={18} height={18} /> I&apos;ve arrived at the clinic
        </button>
      )}
      {canEnRoute && (
        <button className="btn secondary" onClick={() => act("EN_ROUTE")} disabled={pending}>
          <MapPin width={18} height={18} /> I&apos;m on my way
        </button>
      )}
      <a className="btn ghost sm" href="tel:112" style={{ width: "100%" }}>
        <Phone width={16} height={16} /> Feeling worse? Call 112
      </a>
      <p className="tiny h-muted center mb0">
        <Chat width={12} height={12} style={{ verticalAlign: -1 }} /> A coordinator is watching this case. Keep this page open — it updates as they act.
      </p>
    </section>
  );
}
