import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import ConnectForm from "@/components/ConnectForm";
import { getCities, getCityBySlug } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ city?: string; need?: string; lang?: string; facility?: string; partner?: string }>;
}) {
  const sp = await searchParams;
  const cities = await getCities().catch(() => []);
  const city = (sp.city && (await getCityBySlug(sp.city))) || cities[0] || null;
  return (
    <>
      <EmergencyBar />
      <AppBar title="Talk to a coordinator" back="/" />
      <main className="wrap page">
        <ConnectForm
          cities={cities}
          cityId={city?.id ?? ""}
          cityName={city?.name ?? ""}
          citySlug={city?.slug ?? ""}
          need={sp.need ?? "other"}
          lang={sp.lang ?? "en"}
          facilityId={sp.facility ?? null}
          partnerSlug={sp.partner ?? null}
        />
      </main>
    </>
  );
}
