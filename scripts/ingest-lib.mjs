/**
 * Pure helper utilities for YouTube playlist ingestion, validation,
 * deduplication, slug generation, and non-destructive enrich merging.
 */

/**
 * Parse an ISO 8601 duration string (e.g. "PT4M13S", "PT1H2M", "PT45S") into whole seconds.
 * Returns null if missing or malformed.
 */
export function parseIsoDuration(iso) {
  if (typeof iso !== "string" || !iso.trim()) {
    return null;
  }
  const match = iso.trim().match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) {
    return null;
  }
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = match[2] ? Number(match[2]) : 0;
  const seconds = match[3] ? Number(match[3]) : 0;
  if (!match[1] && !match[2] && !match[3]) {
    return 0;
  }
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Turn a song title into a URL-safe kebab-case slug.
 * Falls back to `track-<youtubeId>` when the title has no ASCII letters/digits.
 */
export function slugifyTitle(title, youtubeId, usedSlugs) {
  const base = String(title || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72)
    .replace(/-+$/g, "");

  let candidate = base || `track-${youtubeId.toLowerCase()}`;
  if (usedSlugs.has(candidate)) {
    const suffix = youtubeId.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 6) || "dup";
    candidate = `${candidate}-${suffix}`;
  }
  let counter = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${base || "track"}-${counter}`;
    counter += 1;
  }
  usedSlugs.add(candidate);
  return candidate;
}

/**
 * Merge newly discovered tracks into an existing enrich dictionary without
 * ever overwriting existing entries or user-edited fields.
 */
export function mergeEnrichStubs(existingEnrich, tracks) {
  const next = structuredClone(existingEnrich && typeof existingEnrich === "object" ? existingEnrich : {});
  let addedCount = 0;

  for (const track of tracks) {
    if (!Object.prototype.hasOwnProperty.call(next, track.youtubeId)) {
      next[track.youtubeId] = {
        title: "",
        film: "",
        year: null,
        artist: "",
        spotifyUrl: "",
        youtubeMusicUrl: "",
      };
      addedCount += 1;
    }
  }

  return { enrich: next, addedCount };
}

/**
 * Validate raw playlist video items, drop non-embeddable videos, warn on
 * zero/missing durations, and fail loudly on bad data or cross-rotation duplicates.
 */
export function processFetchedTracks({ rotationOrder, rawVideos, existingEnrich = {} }) {
  const droppedNonEmbeddable = [];
  const zeroDurationWarnings = [];
  const invalidErrors = [];
  const seenWithinRotation = new Set();
  const seenAcrossRotations = new Map();
  const duplicateErrors = [];
  const accepted = [];

  const orderIndex = new Map(rotationOrder.map((slug, idx) => [slug, idx]));
  const sorted = [...rawVideos].sort((a, b) => {
    const idxA = orderIndex.has(a.rotation) ? orderIndex.get(a.rotation) : 999;
    const idxB = orderIndex.has(b.rotation) ? orderIndex.get(b.rotation) : 999;
    if (idxA !== idxB) return idxA - idxB;
    return (a.position ?? 0) - (b.position ?? 0);
  });

  for (const item of sorted) {
    if (!item || typeof item.youtubeId !== "string" || !item.youtubeId.trim()) {
      invalidErrors.push(`Missing youtubeId in rotation "${item?.rotation ?? "unknown"}"`);
      continue;
    }

    const id = item.youtubeId.trim();
    const rot = item.rotation;
    const title = typeof item.title === "string" ? item.title.trim() : "";

    if (!title) {
      invalidErrors.push(`Missing title for video ${id} in rotation "${rot}"`);
      continue;
    }

    const withinKey = `${rot}::${id}`;
    if (seenWithinRotation.has(withinKey)) {
      console.warn(`[WARN duplicate-in-playlist] Skipping duplicate ${id} ("${title}") in ${rot}`);
      continue;
    }
    seenWithinRotation.add(withinKey);

    if (seenAcrossRotations.has(id)) {
      const firstRot = seenAcrossRotations.get(id);
      duplicateErrors.push(
        `Video ${id} ("${title}") appears in multiple rotations: "${firstRot}" and "${rot}"`
      );
      continue;
    }
    seenAcrossRotations.set(id, rot);

    if (item.embeddable === false) {
      droppedNonEmbeddable.push({ youtubeId: id, title, rotation: rot });
      continue;
    }

    if (item.embeddable !== true) {
      invalidErrors.push(`Missing embeddable status for ${id} ("${title}") in "${rot}"`);
      continue;
    }

    const durationSec =
      typeof item.durationSec === "number"
        ? item.durationSec
        : parseIsoDuration(item.durationIso);

    if (durationSec === null || !Number.isFinite(durationSec) || durationSec <= 0) {
      zeroDurationWarnings.push({
        youtubeId: id,
        title,
        rotation: rot,
        durationIso: item.durationIso ?? null,
      });
      continue;
    }

    accepted.push({
      youtubeId: id,
      title,
      durationSec: Math.round(durationSec),
      rotation: rot,
    });
  }

  const usedSlugs = new Set();
  const songs = accepted.map((track) => {
    const enrichTitle = existingEnrich?.[track.youtubeId]?.title;
    const slugSource =
      typeof enrichTitle === "string" && enrichTitle.trim() ? enrichTitle.trim() : track.title;
    return {
      youtubeId: track.youtubeId,
      title: track.title,
      durationSec: track.durationSec,
      rotation: track.rotation,
      slug: slugifyTitle(slugSource, track.youtubeId, usedSlugs),
    };
  });

  return {
    songs,
    droppedNonEmbeddable,
    zeroDurationWarnings,
    duplicateErrors,
    invalidErrors,
  };
}
