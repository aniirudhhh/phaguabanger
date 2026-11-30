import { ROTATIONS, STATION_CONFIG } from "../../config/station.ts";
import { RadioPlayer } from "../components/RadioPlayer.tsx";
import { loadCatalog } from "../lib/catalog.ts";
import { getServerNowMs } from "../lib/ist.ts";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams?: Promise<{ live?: string; song?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const forceLive =
    STATION_CONFIG.forceLive || resolvedSearchParams.live === "1";

  const { songs } = loadCatalog();
  const initialServerNowMs = getServerNowMs();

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

      <RadioPlayer
        songs={songs}
        rotations={ROTATIONS}
        holiWindows={STATION_CONFIG.holiWindows}
        forceLive={forceLive}
        initialServerNowMs={initialServerNowMs}
        initialSongSlug={resolvedSearchParams.song}
      />
    </div>
  );
}
