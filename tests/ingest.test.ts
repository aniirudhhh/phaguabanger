import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeEnrichStubs,
  parseIsoDuration,
  processFetchedTracks,
  slugifyTitle,
} from "../scripts/ingest-lib.mjs";

test("parseIsoDuration converts ISO 8601 durations to seconds", () => {
  assert.equal(parseIsoDuration("PT4M13S"), 253);
  assert.equal(parseIsoDuration("PT1H2M5S"), 3725);
  assert.equal(parseIsoDuration("PT45S"), 45);
  assert.equal(parseIsoDuration("PT3M"), 180);
  assert.equal(parseIsoDuration("P0D"), null);
  assert.equal(parseIsoDuration(""), null);
});

test("processFetchedTracks drops non-embeddable videos and logs them", () => {
  const result = processFetchedTracks({
    rotationOrder: ["holika-dahan-raat", "subah-ka-dhamaal"],
    rawVideos: [
      {
        youtubeId: "vid1",
        rotation: "holika-dahan-raat",
        position: 0,
        title: "Playable Track",
        durationIso: "PT3M20S",
        embeddable: true,
      },
      {
        youtubeId: "vid2",
        rotation: "subah-ka-dhamaal",
        position: 0,
        title: "Blocked Track",
        durationIso: "PT4M00S",
        embeddable: false,
      },
    ],
  });

  assert.equal(result.songs.length, 1);
  assert.equal(result.songs[0].youtubeId, "vid1");
  assert.equal(result.droppedNonEmbeddable.length, 1);
  assert.equal(result.droppedNonEmbeddable[0].youtubeId, "vid2");
  assert.equal(result.duplicateErrors.length, 0);
  assert.equal(result.invalidErrors.length, 0);
});

test("processFetchedTracks warns on zero/missing duration and fails on cross-rotation duplicates", () => {
  const result = processFetchedTracks({
    rotationOrder: ["subah-ka-dhamaal", "dopahar-ki-masti"],
    rawVideos: [
      {
        youtubeId: "dup1",
        rotation: "subah-ka-dhamaal",
        position: 0,
        title: "Rang Barse",
        durationIso: "PT5M10S",
        embeddable: true,
      },
      {
        youtubeId: "dup1",
        rotation: "dopahar-ki-masti",
        position: 0,
        title: "Rang Barse",
        durationIso: "PT5M10S",
        embeddable: true,
      },
      {
        youtubeId: "live0",
        rotation: "dopahar-ki-masti",
        position: 1,
        title: "Live Stream",
        durationIso: "PT0S",
        embeddable: true,
      },
    ],
  });

  assert.equal(result.duplicateErrors.length, 1);
  assert.match(result.duplicateErrors[0], /dup1/);
  assert.equal(result.zeroDurationWarnings.length, 1);
  assert.equal(result.zeroDurationWarnings[0].youtubeId, "live0");
});

test("mergeEnrichStubs never overwrites existing manual edits", () => {
  const existing = {
    vid1: {
      title: "Rang Barse (Clean)",
      film: "Silsila",
      year: 1981,
      artist: "Amitabh Bachchan",
      spotifyUrl: "https://open.spotify.com/track/example",
      youtubeMusicUrl: "https://music.youtube.com/watch?v=vid1",
    },
  };

  const { enrich, addedCount } = mergeEnrichStubs(existing, [
    { youtubeId: "vid1", title: "YouTube Raw Title" },
    { youtubeId: "vid2", title: "New Song" },
  ]);

  assert.equal(addedCount, 1);
  assert.equal(enrich.vid1.title, "Rang Barse (Clean)");
  assert.equal(enrich.vid1.film, "Silsila");
  assert.equal(enrich.vid1.year, 1981);
  assert.deepEqual(enrich.vid2, {
    title: "",
    film: "",
    year: null,
    artist: "",
    spotifyUrl: "",
    youtubeMusicUrl: "",
  });
});

test("slugifyTitle creates unique slugs and handles non-ASCII titles", () => {
  const used = new Set<string>();
  const s1 = slugifyTitle("Balam Pichkari (Full Song) | Yeh Jawaani Hai Deewani", "abc123", used);
  const s2 = slugifyTitle("Balam Pichkari (Full Song) | Yeh Jawaani Hai Deewani", "xyz999", used);
  const s3 = slugifyTitle("होली के गीत", "hindi01", used);

  assert.equal(s1, "balam-pichkari-full-song-yeh-jawaani-hai-deewani");
  assert.equal(s2, "balam-pichkari-full-song-yeh-jawaani-hai-deewani-xyz999");
  assert.equal(s3, "track-hindi01");
});
