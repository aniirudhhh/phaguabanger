import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Radio } from "lucide-react";
import { ROTATIONS, STATION_CONFIG } from "../../../../config/station.ts";
import {
  formatDuration,
  getRotationBySlug,
  getSongsByRotation,
  loadCatalog,
} from "../../../lib/catalog.ts";

interface PlaylistPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return ROTATIONS.map((rotation) => ({ slug: rotation.slug }));
}

export async function generateMetadata({
  params,
}: PlaylistPageProps): Promise<Metadata> {
  const { slug } = await params;
  const rotation = getRotationBySlug(slug);
  if (!rotation) {
    return { title: "Rotation not found" };
  }

  return {
    title: `${rotation.title} (${rotation.hindiTitle})`,
    description: `${rotation.description} ${rotation.windowLabel} on ${STATION_CONFIG.name}.`,
    alternates: {
      canonical: `/playlists/${rotation.slug}`,
    },
  };
}

function formatTotalRuntime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export default async function PlaylistPage({ params }: PlaylistPageProps) {
  const { slug } = await params;
  const rotation = getRotationBySlug(slug);
  if (!rotation) {
    notFound();
  }

  const { songs, usingFixtures } = loadCatalog();
  const tracks = getSongsByRotation(songs, rotation.slug);
  const totalSec = tracks.reduce((sum, song) => sum + song.durationSec, 0);
  const baseUrl = STATION_CONFIG.siteUrl.replace(/\/$/, "");

  const playlistJsonLd = {
    "@context": "https://schema.org",
    "@type": "MusicPlaylist",
    name: `${rotation.title} (${rotation.hindiTitle})`,
    description: rotation.description,
    url: `${baseUrl}/playlists/${rotation.slug}`,
    numTracks: tracks.length,
    track: tracks.map((song) => ({
      "@type": "MusicRecording",
      name: song.title,
      url: `${baseUrl}/songs/${song.slug}`,
      duration: `PT${song.durationSec}S`,
      ...(song.artist
        ? { byArtist: { "@type": "MusicGroup", name: song.artist } }
        : {}),
    })),
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(playlistJsonLd) }}
      />
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors hover:text-gulaal"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span>Back to radio</span>
      </Link>

      <header className="mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <p className="font-devanagari text-2xl text-ink sm:text-3xl">
          {rotation.hindiTitle}
        </p>
        <h1 className="mt-1 font-display text-3xl text-gulaal sm:text-4xl">
          {rotation.title}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-secondary">
          {rotation.description}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4 font-mono text-xs text-ink-muted tabular-nums">
          <span>{rotation.windowLabel}</span>
          <span>
            {tracks.length} {tracks.length === 1 ? "track" : "tracks"}
          </span>
          <span>Total loop: {formatTotalRuntime(totalSec)}</span>
        </div>

        <div className="mt-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-gulaal px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-gulaal-hover"
          >
            <Radio className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Open live tuner</span>
          </Link>
        </div>
      </header>

      {usingFixtures ? (
        <p className="mt-4 text-xs text-ink-muted">
          Showing development fixture tracks from{" "}
          <code className="font-mono">data/songs.fixtures.json</code>.
        </p>
      ) : null}

      <section aria-label="Tracklist" className="mt-8">
        {tracks.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-secondary">
            No tracks ingested for this rotation yet.
          </div>
        ) : (
          <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {tracks.map((song, idx) => {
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
                  className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-surface-pressed sm:flex-row sm:items-center sm:justify-between sm:px-5"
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
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      </a>
                    ) : null}
                    <a
                      href={song.youtubeMusicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-ink-secondary hover:text-gulaal"
                    >
                      <span>YouTube Music</span>
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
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
      </section>

      <nav
        aria-label="Other rotations"
        className="mt-12 border-t border-line pt-8"
      >
        <h2 className="font-display text-xl text-ink">Other rotations</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {ROTATIONS.filter((r) => r.slug !== rotation.slug).map((other) => (
            <Link
              key={other.slug}
              href={`/playlists/${other.slug}`}
              className="rounded-lg border border-line bg-surface px-3.5 py-2 text-sm text-ink-secondary transition-colors hover:border-gulaal hover:text-ink"
            >
              {other.title}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
