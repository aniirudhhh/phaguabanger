import type { Metadata } from "next";
import { STATION_CONFIG } from "../../../config/station.ts";
import { SongsCatalogClient } from "../../components/SongsCatalogClient.tsx";
import { loadCatalog } from "../../lib/catalog.ts";

export const metadata: Metadata = {
  title: "All songs",
  description: `Every track playing on ${STATION_CONFIG.name}. Each song links to its credits page and external streaming.`,
  alternates: {
    canonical: "/songs",
  },
};

export default function SongsIndexPage() {
  const { songs } = loadCatalog();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-2 border-b border-line pb-6">
        <p className="font-devanagari text-2xl text-ink-secondary">
          सभी गाने
        </p>
        <h1 className="font-display text-3xl text-ink sm:text-4xl">
          All songs
        </h1>
        <p className="text-sm text-ink-secondary">
          {songs.length} {songs.length === 1 ? "track" : "tracks"} in the{" "}
          {STATION_CONFIG.name} playlist. Each track links to its credits page
          and external streaming.
        </p>
      </header>

      <div className="mt-8">
        <SongsCatalogClient songs={songs} />
      </div>
    </div>
  );
}
