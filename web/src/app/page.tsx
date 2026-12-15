import { getCities } from "@/lib/queries";
import { EmergencyBar, AppBar } from "@/components/EmergencyBar";
import HomeFlow from "@/components/HomeFlow";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; partner?: string }>;
}) {
  const sp = await searchParams;
  const cities = await getCities().catch(() => []);
  return (
    <>
      <EmergencyBar number="112" />
      <AppBar brand />
      <main className="wrap page">
        <HomeFlow cities={cities} partnerSlug={sp.p ?? null} />
      </main>
    </>
  );
}
