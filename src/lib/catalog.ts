import fs from "node:fs";
import path from "node:path";
import { ROTATIONS, type RotationConfig, type RotationSlug } from "../../config/station.ts";
import { formatDuration } from "./format.ts";
import type { CatalogSong, RawSongRecord, SongEnrichEntry } from "./types.ts";

export { formatDuration };

const DATA_DIR = path.join(process.cwd(), "data");
const REAL_SONGS_PATH = path.join(DATA_DIR, "songs.json");
const FIXTURE_SONGS_PATH = path.join(DATA_DIR, "songs.fixtures.json");
const ENRICH_PATH = path.join(DATA_DIR, "songs-enrich.json");

export interface LoadCatalogOptions {
  nodeEnv?: string;
  useFixtureSongs?: string;
  realSongs?: RawSongRecord[];
  fixtureSongs?: RawSongRecord[];
  enrichMap?: Record<string, SongEnrichEntry>;
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) {
    return fallback;
  }
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as T;
}

/**
 * Load songs from data/songs.json (or dev-only data/songs.fixtures.json)
 * and merge manual metadata from data/songs-enrich.json without inventing fields.
 */
export function loadCatalog(options?: LoadCatalogOptions): {
  songs: CatalogSong[];
  usingFixtures: boolean;
} {
  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? "development";
  const allowFixtureFlag =
    (options?.useFixtureSongs ?? process.env.USE_FIXTURE_SONGS) === "true";

  const realSongs =
    options?.realSongs ?? readJsonFile<RawSongRecord[]>(REAL_SONGS_PATH, []);

  if (!Array.isArray(realSongs)) {
    throw new Error("data/songs.json must contain a JSON array.");
  }

  for (const song of realSongs) {
    if (song.isFixture) {
      throw new Error(
        `Fixture track "${song.youtubeId}" found inside data/songs.json. Keep fixtures strictly in data/songs.fixtures.json.`
      );
    }
  }

  let activeRawSongs = realSongs;
  let usingFixtures = false;

  if (realSongs.length === 0) {
    if (nodeEnv === "production" && !allowFixtureFlag) {
      throw new Error(
        "Production build blocked: data/songs.json is empty. Fill playlist IDs in config/station.ts and run `npm run ingest` (or set USE_FIXTURE_SONGS=true strictly for non-production preview)."
      );
    }

    const fixtureSongs =
      options?.fixtureSongs ??
      readJsonFile<RawSongRecord[]>(FIXTURE_SONGS_PATH, []);
    activeRawSongs = fixtureSongs;
    usingFixtures = true;
  }

  const enrichMap =
    options?.enrichMap ??
    readJsonFile<Record<string, SongEnrichEntry>>(ENRICH_PATH, {});

  const songs: CatalogSong[] = activeRawSongs.map((raw) => {
    const enrich = enrichMap[raw.youtubeId] ?? {};
    const cleanTitle =
      typeof enrich.title === "string" && enrich.title.trim()
        ? enrich.title.trim()
        : raw.title;
    const film =
      typeof enrich.film === "string" && enrich.film.trim()
        ? enrich.film.trim()
        : null;
    const year =
      typeof enrich.year === "number" && Number.isFinite(enrich.year)
        ? enrich.year
        : null;
    const artist =
      typeof enrich.artist === "string" && enrich.artist.trim()
        ? enrich.artist.trim()
        : null;
    const spotifyUrl =
      typeof enrich.spotifyUrl === "string" && enrich.spotifyUrl.trim()
        ? enrich.spotifyUrl.trim()
        : null;
    const youtubeMusicUrl =
      typeof enrich.youtubeMusicUrl === "string" &&
      enrich.youtubeMusicUrl.trim()
        ? enrich.youtubeMusicUrl.trim()
        : `https://music.youtube.com/watch?v=${raw.youtubeId}`;

    return {
      youtubeId: raw.youtubeId,
      title: cleanTitle,
      rawTitle: raw.title,
      durationSec: raw.durationSec,
      rotation: raw.rotation,
      slug: raw.slug,
      film,
      year,
      artist,
      spotifyUrl,
      youtubeMusicUrl,
      isFixture: Boolean(raw.isFixture || usingFixtures),
    };
  });

  return { songs, usingFixtures };
}

export function getSongsByRotation(
  songs: readonly CatalogSong[],
  rotationSlug: RotationSlug
): CatalogSong[] {
  return songs.filter((song) => song.rotation === rotationSlug);
}

export function getSongBySlug(
  songs: readonly CatalogSong[],
  slug: string
): CatalogSong | undefined {
  return songs.find((song) => song.slug === slug);
}

export function getRotationBySlug(slug: string): RotationConfig | undefined {
  return ROTATIONS.find((rotation) => rotation.slug === slug);
}
