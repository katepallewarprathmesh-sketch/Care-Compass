import Link from "next/link";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";

export default function NotFound() {
  return (
    <>
      <EmergencyBar />
      <AppBar title="Not found" back="/" />
      <main className="wrap page">
        <div className="card stack center" style={{ padding: 28 }}>
          <h3>We couldn&apos;t find that page</h3>
          <p className="small h-muted">The link may have expired or been mistyped.</p>
          <Link href="/" className="btn">Go to CareCompass home</Link>
          <p className="tiny h-muted mb0">If you need help now, call <a href="tel:112" style={{ textDecoration: "underline" }}>112</a>.</p>
        </div>
      </main>
    </>
  );
}
