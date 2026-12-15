"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";

const TYPES = [
  { v: "overcharge", l: "They charged much more than shown" },
  { v: "misrepresentation", l: "Something on this page is wrong (hours, languages, services)" },
  { v: "refused_care", l: "They refused to see me" },
  { v: "wrong_info", l: "Address / phone is wrong" },
  { v: "other", l: "Something else" },
];

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const [type, setType] = useState<"overcharge" | "misrepresentation" | "refused_care" | "wrong_info" | "other">("misrepresentation");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "err">("idle");

  async function submit() {
    setState("sending");
    try {
      const { reportProviderAction } = await import("@/app/actions");
      const res = await reportProviderAction({ facilityId: params.id, type, note });
      setState(res.ok ? "done" : "err");
    } catch {
      setState("err");
    }
  }

  return (
    <>
      <EmergencyBar />
      <AppBar title="Report a problem" back={`/provider/${params.id}`} />
      <main className="wrap page">
        {state === "done" ? (
          <div className="card stack center" style={{ padding: 24 }}>
            <h3>Thanks — our ops team will look at this.</h3>
            <p className="small h-muted">If this is a safety issue, please call 112 or talk to a coordinator now.</p>
            <Link href={`/provider/${params.id}`} className="btn">Back to the listing</Link>
          </div>
        ) : (
          <>
            <p className="small h-muted">Tell us what went wrong. This goes privately to our verification team and can affect a listing&apos;s status.</p>
            <fieldset style={{ border: 0, padding: 0, margin: "12px 0" }}>
              <legend className="strong small" style={{ marginBottom: 8 }}>What kind of problem?</legend>
              {TYPES.map((t) => (
                <label key={t.v} className={`check brand ${type === t.v ? "checked" : ""}`}>
                  <input type="radio" name="type" checked={type === t.v} onChange={() => setType(t.v as typeof type)} />
                  <span>{t.l}</span>
                </label>
              ))}
            </fieldset>
            <label className="field">
              <span>Anything else? (optional, 280 characters)</span>
              <textarea className="input" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened, when, how much you were asked to pay…" />
            </label>
            {state === "err" && <div className="note danger small">Couldn&apos;t send. Try again, or call the helpline.</div>}
            <button className="btn" onClick={submit} disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Send report"}
            </button>
          </>
        )}
      </main>
    </>
  );
}
