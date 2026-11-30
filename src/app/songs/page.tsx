import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { STATION_CONFIG } from "../../../config/station.ts";
import { formatDuration, loadCatalog } from "../../lib/catalog.ts";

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
        {songs.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface px-4 py-4 text-sm text-ink-secondary">
            No tracks ingested yet.
          </p>
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {songs.map((song, idx) => {
              const metaLine = [
                song.artist,
                song.film,
                song.year ? String(song.year) : null,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li
                  key={song.youtubeId}
                  className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-surface-pressed sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-baseline gap-3.5">
                    <span className="w-6 shrink-0 font-mono text-xs text-ink-muted tabular-nums">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/songs/${song.slug}`}
                        className="block truncate text-[15px] font-medium text-ink hover:text-gulaal"
                      >
                        {song.title}
                      </Link>
                      {metaLine ? (
                        <p className="mt-0.5 truncate text-xs text-ink-secondary">
                          {metaLine}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-4 pl-9 text-xs sm:pl-0">
                    {song.spotifyUrl ? (
                      <a
                        href={song.spotifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-ink-secondary hover:text-gulaal"
                      >
                        <span>Spotify</span>
                        <ExternalLink
                          className="h-3.5 w-3.5"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </a>
                    ) : null}
                    <a
                      href={song.youtubeMusicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-ink-secondary hover:text-gulaal"
                    >
                      <span>YouTube Music</span>
                      <ExternalLink
                        className="h-3.5 w-3.5"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </a>
                    <span className="w-11 text-right font-mono text-ink-muted tabular-nums">
                      {formatDuration(song.durationSec)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
