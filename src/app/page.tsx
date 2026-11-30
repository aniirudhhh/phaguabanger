import { STATION_CONFIG } from "../../config/station.ts";
import { RadioRouteSync } from "../components/RadioProvider.tsx";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams?: Promise<{ live?: string; song?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const forceLive =
    STATION_CONFIG.forceLive || resolvedSearchParams.live === "1";

  const stationJsonLd = {
    "@context": "https://schema.org",
    "@type": "RadioStation",
    name: STATION_CONFIG.name,
    alternateName: STATION_CONFIG.hindiName,
    url: STATION_CONFIG.siteUrl,
    description:
      "A live synchronized Holi radio station on Indian Standard Time.",
    areaServed: {
      "@type": "Country",
      name: "India",
    },
    genre: ["Holi", "Bhojpuri Phagua", "Folk", "Hindi film music"],
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(stationJsonLd) }}
      />

      <RadioRouteSync
        forceLive={forceLive}
        songSlug={resolvedSearchParams.song}
      />
    </div>
  );
}
