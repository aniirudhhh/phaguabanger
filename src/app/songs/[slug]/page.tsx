import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Radio } from "lucide-react";
import { STATION_CONFIG } from "../../../../config/station.ts";
import {
  formatDuration,
  getRotationBySlug,
  getSongBySlug,
  loadCatalog,
} from "../../../lib/catalog.ts";

interface SongPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  const { songs } = loadCatalog();
  return songs.map((song) => ({ slug: song.slug }));
}

export async function generateMetadata({
  params,
}: SongPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { songs } = loadCatalog();
  const song = getSongBySlug(songs, slug);
  if (!song) {
    return { title: "Song not found" };
  }

  const rotation = getRotationBySlug(song.rotation);
  const credits = [song.artist, song.film, song.year ? String(song.year) : null]
    .filter(Boolean)
    .join(" · ");

  return {
    title: song.title,
    description: credits
      ? `${song.title} (${credits}) in ${rotation?.title ?? song.rotation} on ${STATION_CONFIG.name}.`
      : `${song.title} in ${rotation?.title ?? song.rotation} on ${STATION_CONFIG.name}.`,
    alternates: {
      canonical: `/songs/${song.slug}`,
    },
  };
}

export default async function SongDetailPage({ params }: SongPageProps) {
  const { slug } = await params;
  const { songs } = loadCatalog();
  const song = getSongBySlug(songs, slug);
  if (!song) {
    notFound();
  }

  const rotation = getRotationBySlug(song.rotation);
  const youtubeUrl = `https://www.youtube.com/watch?v=${song.youtubeId}`;
  const baseUrl = STATION_CONFIG.siteUrl.replace(/\/$/, "");

  const recordingJsonLd = {
    "@context": "https://schema.org",
    "@type": "MusicRecording",
    name: song.title,
    url: `${baseUrl}/songs/${song.slug}`,
    duration: `PT${song.durationSec}S`,
    ...(song.artist
      ? { byArtist: { "@type": "MusicGroup", name: song.artist } }
      : {}),
    ...(song.film
      ? { inAlbum: { "@type": "MusicAlbum", name: song.film } }
      : {}),
    ...(song.year ? { datePublished: String(song.year) } : {}),
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(recordingJsonLd) }}
      />
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link
          href="/songs"
          className="inline-flex items-center gap-1.5 font-medium text-ink-secondary transition-colors hover:text-gulaal"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>All songs</span>
        </Link>
        {rotation ? (
          <Link
            href={`/playlists/${rotation.slug}`}
            className="text-ink-muted hover:text-ink"
          >
            {rotation.title}
          </Link>
        ) : null}
      </div>

      <article className="mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        {rotation ? (
          <p className="font-devanagari text-lg text-ink-secondary">
            {rotation.hindiTitle} ·{" "}
            <span className="font-sans text-sm">{rotation.title}</span>
          </p>
        ) : null}

        <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-4xl">
          {song.title}
        </h1>

        {/* Credits come strictly from data/songs-enrich.json; empty fields remain blank */}
        <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-line py-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-ink-muted">Artist</dt>
            <dd className="mt-1 text-sm font-medium text-ink">
              {song.artist ?? ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Film</dt>
            <dd className="mt-1 text-sm font-medium text-ink">
              {song.film ?? ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Year</dt>
            <dd className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
              {song.year ? String(song.year) : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Duration</dt>
            <dd className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
              {formatDuration(song.durationSec)}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          {song.spotifyUrl ? (
            <a
              href={song.spotifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-gulaal px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-gulaal-hover"
            >
              <span>Listen on Spotify</span>
              <ExternalLink className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </a>
          ) : null}

          <a
            href={song.youtubeMusicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-gulaal hover:text-gulaal"
          >
            <span>YouTube Music</span>
            <ExternalLink className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </a>

          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:border-gulaal hover:text-ink"
          >
            <span>YouTube</span>
            <ExternalLink className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </a>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:border-gulaal hover:text-ink"
          >
            <Radio className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Back to live radio</span>
          </Link>
        </div>
      </article>
    </div>
  );
}
