import Link from "next/link";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import { getCities, searchFacilities } from "@/lib/queries";
import { Phone, Ambulance, MapPin, Warning, Chevron } from "@/components/icons";
import OfflineNotes from "@/components/OfflineNotes";

export const dynamic = "force-dynamic";

export default async function OfflineCardPage() {
  const cities = await getCities().catch(() => []);
  // top ER-capable providers per city — cached by the service worker in the real PWA (F-10)
  const erByCity = await Promise.all(
    cities.map(async (c) => {
      try {
        const r = await searchFacilities({ lat: c.lat, lng: c.lng, need: "er", lang: "en", openNow: true, maxMinutes: 60, limit: 3 });
        return { city: c, ers: r };
      } catch {
        return { city: c, ers: [] };
      }
    }),
  );

  return (
    <>
      <EmergencyBar />
      <AppBar title="Offline emergency card" back="/" />
      <main className="wrap page">
        <div className="offline-banner">
          <span className="off-ico" aria-hidden><Phone width={18} height={18} /></span>
          <div>
            <div className="strong" style={{ fontSize: 14.5 }}>Works with no signal</div>
            <div className="tiny" style={{ opacity: 0.85 }}>Keep this page open or add it to your home screen. It never contains your data until you type it in below.</div>
          </div>
        </div>

        <OfflineNotes />

        {erByCity.map(({ city, ers }) => (
          <section key={city.id} className="card stack mt2">
            <div className="row between">
              <h3 style={{ margin: 0 }}>{city.name}</h3>
              <span className="tiny h-muted">Emergency numbers</span>
            </div>
            <div className="btn-row">
              <a className="btn danger sm" href={`tel:${city.emergency_numbers.unified ?? "112"}`}><Phone width={15} height={15} /> {city.emergency_numbers.unified ?? "112"}</a>
              <a className="btn secondary sm" href={`tel:${city.emergency_numbers.ambulance ?? "108"}`}><Ambulance width={15} height={15} /> {city.emergency_numbers.ambulance ?? "108"}</a>
            </div>
            {ers.map((e) => (
              <div key={e.id} className="kv">
                <span className="k">
                  <strong>{e.name_en}</strong>
                  <div className="tiny h-muted">{e.address_en}</div>
                </span>
                <a className="btn xs secondary" href={`tel:${e.phone_public}`}><Phone width={14} height={14} /> Call</a>
              </div>
            ))}
            {ers.length === 0 && <p className="tiny h-muted mb0">No 24×7 ER listed for this city yet.</p>}
          </section>
        ))}

        <div className="note small mt2">
          <Warning width={14} height={14} style={{ verticalAlign: -2 }} /> In a real emergency call 112 first — the numbers above are shortcuts, not a substitute.
        </div>
        <p className="tiny h-muted center mt2"><Link href="/" style={{ textDecoration: "underline" }}>Back to CareCompass</Link></p>
      </main>
    </>
  );
}
