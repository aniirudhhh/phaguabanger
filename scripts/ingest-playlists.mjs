#!/usr/bin/env node
/**
 * Ingest YouTube playlists configured in config/station.ts into data/songs.json
 * and scaffold new entries in data/songs-enrich.json without overwriting manual edits.
 *
 * Usage:
 *   npm run ingest
 *   npm run ingest:dry
 *   node scripts/ingest-playlists.mjs --dry-run --playlist phagua=<PLAYLIST_ID>
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROTATIONS } from "../config/station.ts";
import {
  mergeEnrichStubs,
  parseIsoDuration,
  processFetchedTracks,
} from "./ingest-lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const SONGS_PATH = path.join(ROOT_DIR, "data", "songs.json");
const ENRICH_PATH = path.join(ROOT_DIR, "data", "songs-enrich.json");
const ENV_PATH = path.join(ROOT_DIR, ".env");

const YT_API_BASE = "https://www.googleapis.com/youtube/v3";

function loadEnvIfPresent() {
  if (fs.existsSync(ENV_PATH) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(ENV_PATH);
  }
}

function extractPlaylistId(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed || trimmed.startsWith("REPLACE_WITH_")) {
    return null;
  }
  if (trimmed.includes("list=")) {
    try {
      const url = new URL(trimmed);
      const listParam = url.searchParams.get("list");
      return listParam ? listParam.trim() : null;
    } catch {
      const match = trimmed.match(/[?&]list=([^&]+)/);
      return match ? match[1].trim() : null;
    }
  }
  return trimmed;
}

function parseCliArgs(argv) {
  const dryRun = argv.includes("--dry-run");
  const overrides = new Map();

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--playlist" && argv[i + 1]) {
      const [slug, id] = argv[i + 1].split("=");
      if (slug && id) {
        const key = slug.trim();
        overrides.set(key, [...(overrides.get(key) ?? []), id.trim()]);
      }
      i += 1;
    } else if (arg.startsWith("--playlist=")) {
      const val = arg.slice("--playlist=".length);
      const [slug, id] = val.split("=");
      if (slug && id) {
        const key = slug.trim();
        overrides.set(key, [...(overrides.get(key) ?? []), id.trim()]);
      }
    }
  }

  return { dryRun, overrides };
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`YouTube API HTTP ${response.status} for ${url.split("?")[0]}: ${body}`);
  }
  return response.json();
}

async function fetchPlaylistVideoEntries(playlistId, rotationSlug, apiKey) {
  const entries = [];
  const droppedUnavailable = [];
  let pageToken = "";
  let position = 0;

  do {
    const params = new URLSearchParams({
      part: "contentDetails,snippet",
      playlistId,
      maxResults: "50",
      key: apiKey,
    });
    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const data = await fetchJson(`${YT_API_BASE}/playlistItems?${params.toString()}`);
    if (!Array.isArray(data.items)) {
      throw new Error(`Unexpected playlistItems payload for ${rotationSlug} (${playlistId})`);
    }

    for (const item of data.items) {
      const videoId = item?.contentDetails?.videoId || item?.snippet?.resourceId?.videoId;
      const snippetTitle = item?.snippet?.title || "";

      if (!videoId) {
        throw new Error(
          `Playlist "${rotationSlug}" (${playlistId}) contains an item without a videoId at position ${position}`
        );
      }
      if (snippetTitle === "Deleted video" || snippetTitle === "Private video") {
        droppedUnavailable.push({
          youtubeId: videoId,
          title: snippetTitle,
          rotation: rotationSlug,
        });
        position += 1;
        continue;
      }

      entries.push({
        youtubeId: videoId,
        rotation: rotationSlug,
        position,
        fallbackTitle: snippetTitle,
      });
      position += 1;
    }

    pageToken = data.nextPageToken || "";
  } while (pageToken);

  return { entries, droppedUnavailable };
}

async function fetchVideoDetails(entries, apiKey) {
  const uniqueIds = [...new Set(entries.map((entry) => entry.youtubeId))];
  const detailsById = new Map();

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const batch = uniqueIds.slice(i, i + 50);
    const params = new URLSearchParams({
      part: "snippet,contentDetails,status",
      id: batch.join(","),
      key: apiKey,
    });

    const data = await fetchJson(`${YT_API_BASE}/videos?${params.toString()}`);
    if (!Array.isArray(data.items)) {
      throw new Error("Unexpected videos.list payload from YouTube API");
    }

    for (const video of data.items) {
      detailsById.set(video.id, video);
    }
  }

  const rawVideos = [];
  const droppedUnavailable = [];

  for (const entry of entries) {
    const video = detailsById.get(entry.youtubeId);
    if (!video) {
      droppedUnavailable.push({
        youtubeId: entry.youtubeId,
        title: entry.fallbackTitle || "Unavailable video",
        rotation: entry.rotation,
      });
      continue;
    }

    const durationIso = video?.contentDetails?.duration ?? null;
    rawVideos.push({
      youtubeId: entry.youtubeId,
      rotation: entry.rotation,
      position: entry.position,
      title: video?.snippet?.title || entry.fallbackTitle,
      durationIso,
      durationSec: parseIsoDuration(durationIso),
      embeddable: video?.status?.embeddable,
    });
  }

  return { rawVideos, droppedUnavailable };
}

async function main() {
  const { dryRun, overrides } = parseCliArgs(process.argv.slice(2));
  loadEnvIfPresent();

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    console.error("ERROR: YOUTUBE_API_KEY is missing. Copy .env.example to .env and add your YouTube Data API v3 key.");
    process.exit(1);
  }

  // If --playlist overrides are given, process only those rotations (for targeted dry-run testing).
  // Otherwise, process all rotations that have one or more real playlist IDs or video IDs configured.
  const targetRotations =
    overrides.size > 0
      ? ROTATIONS.filter((r) => overrides.has(r.slug)).map((r) => ({
          ...r,
          resolvedPlaylistIds: (overrides.get(r.slug) ?? [])
            .map(extractPlaylistId)
            .filter(Boolean),
          resolvedVideoIds: [],
        }))
      : ROTATIONS.map((r) => ({
          ...r,
          resolvedPlaylistIds: (r.playlistIds ?? [])
            .map(extractPlaylistId)
            .filter(Boolean),
          resolvedVideoIds: (r.videoIds ?? []).map((id) => id.trim()).filter(Boolean),
        })).filter(
          (r) => r.resolvedPlaylistIds.length > 0 || r.resolvedVideoIds.length > 0
        );

  if (overrides.size > 0 && targetRotations.length !== overrides.size) {
    const valid = ROTATIONS.map((r) => r.slug).join(", ");
    throw new Error(`Unknown rotation slug in --playlist. Valid slugs: ${valid}`);
  }

  if (overrides.size > 0 && !dryRun) {
    throw new Error("--playlist overrides may only be used with --dry-run so partial catalogs are not written to data/songs.json.");
  }

  if (targetRotations.length === 0) {
    console.error(
      "ERROR: Add at least one YouTube playlist ID or URL in config/station.ts before running ingest."
    );
    process.exit(1);
  }

  if (overrides.size === 0) {
    for (const r of ROTATIONS) {
      const resolved = (r.playlistIds ?? []).map(extractPlaylistId).filter(Boolean);
      const extra = (r.videoIds ?? []).filter(Boolean);
      if (resolved.length === 0 && extra.length === 0) {
        console.log(`[SKIP unconfigured] ${r.slug} (placeholder playlistIds)`);
      }
    }
  }

  let existingEnrich = {};
  if (fs.existsSync(ENRICH_PATH)) {
    const rawEnrich = fs.readFileSync(ENRICH_PATH, "utf8");
    existingEnrich = JSON.parse(rawEnrich);
    if (!existingEnrich || typeof existingEnrich !== "object" || Array.isArray(existingEnrich)) {
      throw new Error("data/songs-enrich.json must be a JSON object keyed by youtubeId.");
    }
  }

  const allEntries = [];
  const allUnavailable = [];

  for (const rotation of targetRotations) {
    const sourceBuckets = [];

    for (const playlistId of rotation.resolvedPlaylistIds) {
      console.log(`Fetching playlist for ${rotation.slug} (${playlistId})...`);
      const { entries, droppedUnavailable } = await fetchPlaylistVideoEntries(
        playlistId,
        rotation.slug,
        apiKey
      );
      console.log(
        `  Found ${entries.length} playable candidate(s), ${droppedUnavailable.length} private/deleted.`
      );
      sourceBuckets.push(entries);
      allUnavailable.push(...droppedUnavailable);
    }

    if (rotation.resolvedVideoIds.length > 0) {
      console.log(
        `Adding ${rotation.resolvedVideoIds.length} direct video(s) for ${rotation.slug}...`
      );
      sourceBuckets.push(
        rotation.resolvedVideoIds.map((videoId, idx) => ({
          youtubeId: videoId,
          rotation: rotation.slug,
          position: idx,
          fallbackTitle: "",
        }))
      );
    }

    // Round-robin interleave across playlists/artists so tracks mix naturally
    const maxLen = Math.max(0, ...sourceBuckets.map((b) => b.length));
    let interleavedPos = 0;
    for (let i = 0; i < maxLen; i += 1) {
      for (const bucket of sourceBuckets) {
        if (i < bucket.length) {
          allEntries.push({
            ...bucket[i],
            position: interleavedPos,
          });
          interleavedPos += 1;
        }
      }
    }
  }

  if (allEntries.length === 0) {
    throw new Error("No videos found across the target playlist(s).");
  }

  const { rawVideos, droppedUnavailable: missingDetails } = await fetchVideoDetails(allEntries, apiKey);
  allUnavailable.push(...missingDetails);

  const rotationOrder = targetRotations.map((r) => r.slug);
  const result = processFetchedTracks({
    rotationOrder,
    rawVideos,
    existingEnrich,
  });

  if (allUnavailable.length > 0) {
    console.log(`\nDropped ${allUnavailable.length} unavailable/private/deleted video(s):`);
    for (const item of allUnavailable) {
      console.log(`  [DROP unavailable] ${item.rotation} | ${item.youtubeId} | ${item.title}`);
    }
  }

  if (result.droppedNonEmbeddable.length > 0) {
    console.log(`\nDropped ${result.droppedNonEmbeddable.length} non-embeddable video(s):`);
    for (const item of result.droppedNonEmbeddable) {
      console.log(`  [DROP non-embeddable] ${item.rotation} | ${item.youtubeId} | ${item.title}`);
    }
  }

  if (result.zeroDurationWarnings.length > 0) {
    console.warn(`\nWARN: Found ${result.zeroDurationWarnings.length} video(s) with missing or zero duration:`);
    for (const item of result.zeroDurationWarnings) {
      console.warn(
        `  [WARN duration=${item.durationIso ?? "missing"}] ${item.rotation} | ${item.youtubeId} | ${item.title}`
      );
    }
  }

  const fatalErrors = [
    ...result.duplicateErrors,
    ...result.invalidErrors,
    ...(result.zeroDurationWarnings.length > 0
      ? [
          "One or more embeddable videos had missing or zero duration (e.g., livestreams). Remove or replace them in the playlist.",
        ]
      : []),
  ];

  if (fatalErrors.length > 0) {
    console.error("\nIngest failed due to bad or duplicate data:");
    for (const err of fatalErrors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  for (const rotation of targetRotations) {
    const count = result.songs.filter((s) => s.rotation === rotation.slug).length;
    if (count === 0) {
      throw new Error(
        `Rotation "${rotation.slug}" ended up with 0 embeddable songs after filtering. Add playable tracks to its playlist.`
      );
    }
  }

  const { enrich: updatedEnrich, addedCount } = mergeEnrichStubs(existingEnrich, result.songs);

  if (dryRun) {
    console.log(
      `\nDry run complete: ${result.songs.length} songs ready, ${addedCount} new enrich stub(s) would be added. No files written.`
    );
    return;
  }

  fs.writeFileSync(SONGS_PATH, `${JSON.stringify(result.songs, null, 2)}\n`, "utf8");
  fs.writeFileSync(ENRICH_PATH, `${JSON.stringify(updatedEnrich, null, 2)}\n`, "utf8");

  console.log(
    `\nSuccess: wrote ${result.songs.length} song(s) to data/songs.json and added ${addedCount} new stub(s) to data/songs-enrich.json.`
  );
}

main().catch((err) => {
  console.error(`\nERROR: ${err.message}`);
  process.exit(1);
});
