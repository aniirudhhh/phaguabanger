"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, Play, Search, X } from "lucide-react";
import { formatDuration } from "../lib/format.ts";
import { useRadio } from "./RadioProvider.tsx";
import type { CatalogSong } from "../lib/types.ts";

interface SongsCatalogClientProps {
  songs: CatalogSong[];
}

const SINGER_FILTERS = [
  { label: "All", query: "" },
  { label: "Pawan Singh", query: "pawan singh" },
  { label: "Khesari Lal", query: "khesari" },
  { label: "Neelkamal Singh", query: "neelkamal" },
  { label: "Pramod Premi", query: "pramod premi" },
  { label: "Ritesh Pandey", query: "ritesh pandey" },
  { label: "Shilpi Raj", query: "shilpi raj" },
] as const;

function matchesSearch(song: CatalogSong, needle: string): boolean {
  if (!needle) return true;
  const hay = [song.title, song.artist, song.film, song.year]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

export function SongsCatalogClient({ songs }: SongsCatalogClientProps) {
  const radio = useRadio();
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedSinger, setSelectedSinger] = useState<string>("");

  const availableChips = useMemo(
    () =>
      SINGER_FILTERS.filter(
        (chip) =>
          chip.query === "" ||
          songs.some((song) => matchesSearch(song, chip.query))
      ),
    [songs]
  );

  const filteredSongs = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    return songs
      .map((song, idx) => ({ song, index: idx + 1 }))
      .filter(({ song }) => {
        if (selectedSinger && !matchesSearch(song, selectedSinger)) {
          return false;
        }
        return matchesSearch(song, trimmed);
      });
  }, [songs, searchQuery, selectedSinger]);

  if (songs.length === 0) {
    return (
      <p className="rounded-xl border border-line bg-surface px-4 py-4 text-sm text-ink-secondary">
        No tracks added yet
      </p>
    );
  }

  const hasFilters = Boolean(searchQuery.trim() || selectedSinger);

  return (
    <div className="space-y-5">
      {/* Search + Singer filter chips */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search songs or singers"
              aria-label="Search songs or singers"
              className="w-full rounded-xl border border-line bg-surface py-2.5 pl-10 pr-9 text-sm text-ink placeholder:text-ink-muted focus:border-gulaal focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-[transform,colors,background-color] duration-150 hover:bg-surface-pressed hover:text-ink active:scale-90"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <p className="text-xs text-ink-muted tabular-nums">
            Showing {filteredSongs.length} of {songs.length} tracks
          </p>
        </div>

        {availableChips.length > 1 ? (
          <div
            role="group"
            aria-label="Filter by artist"
            className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {availableChips.map((chip) => {
              const active = selectedSinger === chip.query;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() =>
                    setSelectedSinger((prev) =>
                      prev === chip.query ? "" : chip.query
                    )
                  }
                  aria-pressed={active}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-[transform,colors,background-color,border-color] duration-150 active:scale-95 ${
                    active
                      ? "border-gulaal bg-gulaal text-paper"
                      : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {filteredSongs.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-surface px-4 py-5 text-sm text-ink-secondary">
          <p>No songs match that filter</p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedSinger("");
              }}
              className="rounded-full border border-line-strong px-3 py-1 text-xs font-medium text-ink transition-[transform,colors,background-color] duration-150 hover:bg-surface-pressed active:scale-95"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {filteredSongs.map(({ song, index }) => {
            const isCurrentSong = radio?.currentSongSlug === song.slug;
            const isCurrentPlaying = isCurrentSong && Boolean(radio?.isPlaying);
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
                className={`flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-surface-pressed sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                  isCurrentSong ? "bg-surface-pressed/65" : ""
                }`}
              >
                <div className="flex min-w-0 items-baseline gap-3.5">
                  <span
                    className={`w-6 shrink-0 font-mono text-xs tabular-nums ${
                      isCurrentSong ? "font-semibold text-gulaal" : "text-ink-muted"
                    }`}
                  >
                    {String(index).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/songs/${song.slug}`}
                      className={`block truncate text-[15px] font-medium transition-colors hover:text-gulaal ${
                        isCurrentSong ? "text-gulaal" : "text-ink"
                      }`}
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

                <div className="flex shrink-0 flex-wrap items-center gap-3 pl-9 text-xs sm:gap-4 sm:pl-0">
                  {radio ? (
                    <button
                      type="button"
                      onClick={() => radio.playSongBySlug(song.slug)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition-[transform,colors,background-color] duration-150 active:scale-95 ${
                        isCurrentSong
                          ? "border-gulaal bg-gulaal text-paper"
                          : "border-gulaal/30 bg-gulaal/10 text-gulaal hover:bg-gulaal hover:text-paper"
                      }`}
                    >
                      {isCurrentSong ? (
                        <span
                          className="flex h-3 items-center gap-[2px]"
                          aria-hidden="true"
                        >
                          <span
                            className={`w-[2px] rounded-full bg-current ${
                              isCurrentPlaying ? "animate-eq-1 h-2.5" : "h-1.5 opacity-80"
                            }`}
                          />
                          <span
                            className={`w-[2px] rounded-full bg-current ${
                              isCurrentPlaying ? "animate-eq-2 h-3" : "h-2.5 opacity-90"
                            }`}
                          />
                          <span
                            className={`w-[2px] rounded-full bg-current ${
                              isCurrentPlaying ? "animate-eq-3 h-2.5" : "h-1.5 opacity-80"
                            }`}
                          />
                        </span>
                      ) : (
                        <Play
                          className="h-3 w-3 fill-current"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                      <span>{isCurrentPlaying ? "Playing" : isCurrentSong ? "Selected" : "Play"}</span>
                    </button>
                  ) : (
                    <Link
                      href={`/?song=${song.slug}`}
                      className="inline-flex items-center gap-1 rounded-full border border-gulaal/30 bg-gulaal/10 px-2.5 py-1 font-medium text-gulaal transition-[transform,colors,background-color] duration-150 hover:bg-gulaal hover:text-paper active:scale-95"
                    >
                      <Play
                        className="h-3 w-3 fill-current"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>Play on radio</span>
                    </Link>
                  )}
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
  );
}
