import { getHandoffPackByToken } from "@/lib/queries";
import { Warning, Globe, Clock } from "@/components/icons";

export const dynamic = "force-dynamic";

const FIELD_LABEL: [string, string][] = [
  ["name", "Name"], ["age_band", "Age band"], ["symptoms", "Symptoms"], ["duration", "Duration"],
  ["allergies", "Allergies"], ["medications", "Current medicines"], ["pregnant", "Pregnant"],
  ["insurer", "Insurer"], ["policy_no", "Policy number"],
];

export default async function PackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let state: Awaited<ReturnType<typeof getHandoffPackByToken>>;
  try {
    state = await getHandoffPackByToken(token);
  } catch {
    state = { status: "missing" };
  }

  if (state.status === "missing") {
    return (
      <main className="wrap page" style={{ maxWidth: 640, paddingTop: 28 }}>
        <div className="card stack">
          <h2>This handoff pack doesn&apos;t exist</h2>
          <p className="h-muted">The link may be mistyped or already deleted. Ask the patient to send a new one.</p>
        </div>
      </main>
    );
  }
  if (state.status === "expired") {
    return (
      <main className="wrap page" style={{ maxWidth: 640, paddingTop: 28 }}>
        <div className="card stack">
          <h2><Clock width={18} height={18} style={{ verticalAlign: -3 }} /> This link has expired</h2>
          <p className="h-muted">Handoff links last 24 hours for privacy. Ask the patient to send a new one.</p>
        </div>
      </main>
    );
  }

  const p = state.payload;
  const rows = FIELD_LABEL.filter(([k]) => (p as Record<string, unknown>)[k]);

  return (
    <main className="wrap page" style={{ maxWidth: 640, paddingTop: 22 }}>
      <div className="row" style={{ marginBottom: 10 }}>
        <svg viewBox="0 0 32 32" width="26" height="26" style={{ color: "var(--brand)" }} aria-hidden><circle cx="16" cy="16" r="15" fill="currentColor" /><path d="M13.5 8h5v5.5H24v5h-5.5V24h-5v-5.5H8v-5h5.5z" fill="#fff" /></svg>
        <div>
          <div className="strong" style={{ fontSize: 18 }}>CareCompass handoff summary</div>
          <div className="tiny h-muted">Shared by the patient to help you prepare. Expires {new Date(state.expiresAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST</div>
        </div>
      </div>

      <div className="card stack">
        {rows.map(([k, label]) => (
          <div key={k} className="kv">
            <span className="k">{label}</span>
            <span className="v">{String((p as Record<string, unknown>)[k])}</span>
          </div>
        ))}
        <div className="kv">
          <span className="k"><Globe width={13} height={13} style={{ verticalAlign: -2 }} /> Preferred language</span>
          <span className="v">{({ en: "English", hi: "Hindi", ta: "Tamil", ru: "Russian", mr: "Marathi" } as Record<string, string>)[p.preferred_language] ?? p.preferred_language}</span>
        </div>
      </div>

      <div className="note small mt2">
        <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> This is patient-reported information, not a medical record or diagnosis. Please confirm with your own assessment. CareCompass does not give medical advice.
      </div>

      <p className="tiny h-muted center mt3">Viewed {state.views} {state.views === 1 ? "time" : "times"} · This view was logged · Link expires automatically and cannot be reopened after expiry.</p>
    </main>
  );
}
