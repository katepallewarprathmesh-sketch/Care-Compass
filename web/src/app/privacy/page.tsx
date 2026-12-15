import Link from "next/link";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <>
      <EmergencyBar />
      <AppBar title="Privacy" back="/" />
      <main className="wrap page">
        <div className="card stack">
          <h2 style={{ marginTop: 0 }}>What we store, and for how long</h2>
          <p className="small h-muted">Plain-language summary. CareCompass handles health-related information, so we keep the minimum and delete it fast.</p>
          <div className="kv"><span className="k">What you type about your health (handoff pack, notes)</span><span className="v small">Deleted 90 days after your case closes</span></div>
          <div className="kv"><span className="k">Your phone / WhatsApp number</span><span className="v small">Encrypted at rest, hidden from clinics, deleted with the case</span></div>
          <div className="kv"><span className="k">Your location</span><span className="v small">Used to search; rounded to ~110 m and kept only while the case is open</span></div>
          <div className="kv"><span className="k">Bill amounts you share</span><span className="v small">Anonymous — no link back to you — used only to improve price bands</span></div>
          <div className="kv"><span className="k">Offline card (allergies, meds)</span><span className="v small">Stored only on your device, never uploaded</span></div>
          <div className="kv"><span className="k">Location of your data</span><span className="v small">Mumbai, India (ap-south-1)</span></div>
        </div>

        <div className="card stack mt2">
          <h3>Your choices</h3>
          <p className="small h-muted">You can ask us to export or delete everything we hold about you. Email <strong>privacy@carecompass.app</strong> or use <em>Delete my data</em> on your case page. We reply within 7 days.</p>
          <p className="tiny h-muted mb0">This is a pilot build. The full DPDP Act 2023 compliance pack (notice, consent manager, grievance officer) is being finalised before public launch.</p>
        </div>

        <p className="tiny h-muted center mt2"><Link href="/" style={{ textDecoration: "underline" }}>← Back</Link></p>
      </main>
    </>
  );
}
