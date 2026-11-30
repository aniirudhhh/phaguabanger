import assert from "node:assert/strict";
import test from "node:test";
import { formatDuration, loadCatalog } from "../src/lib/catalog.ts";

test("production build fails loudly when data/songs.json is empty without opt-in", () => {
  assert.throws(
    () =>
      loadCatalog({
        nodeEnv: "production",
        useFixtureSongs: "false",
        realSongs: [],
        fixtureSongs: [
          {
            youtubeId: "abc",
            title: "Sample",
            durationSec: 120,
            rotation: "subah-ka-dhamaal",
            slug: "sample",
            isFixture: true,
          },
        ],
      }),
    /Production build blocked/
  );
});

test("development falls back to fixture songs when songs.json is empty", () => {
  const { songs, usingFixtures } = loadCatalog({
    nodeEnv: "development",
    realSongs: [],
    fixtureSongs: [
      {
        youtubeId: "abc",
        title: "[FIXTURE] Sample",
        durationSec: 120,
        rotation: "subah-ka-dhamaal",
        slug: "sample",
        isFixture: true,
      },
    ],
    enrichMap: {},
  });

  assert.equal(usingFixtures, true);
  assert.equal(songs.length, 1);
  assert.equal(songs[0].isFixture, true);
  assert.equal(songs[0].film, null);
  assert.equal(songs[0].year, null);
  assert.equal(songs[0].artist, null);
  assert.equal(songs[0].spotifyUrl, null);
  assert.equal(songs[0].youtubeMusicUrl, "https://music.youtube.com/watch?v=abc");
});

test("enrich metadata overrides title and populates links without inventing missing fields", () => {
  const { songs, usingFixtures } = loadCatalog({
    nodeEnv: "production",
    realSongs: [
      {
        youtubeId: "real1",
        title: "Raw YT Title",
        durationSec: 255,
        rotation: "subah-ka-dhamaal",
        slug: "rang-barse",
      },
    ],
    enrichMap: {
      real1: {
        title: "Rang Barse Bheege Chunarwali",
        film: "Silsila",
        year: 1981,
        artist: "Amitabh Bachchan",
        spotifyUrl: "https://open.spotify.com/track/real1",
        youtubeMusicUrl: "",
      },
    },
  });

  assert.equal(usingFixtures, false);
  assert.equal(songs[0].title, "Rang Barse Bheege Chunarwali");
  assert.equal(songs[0].rawTitle, "Raw YT Title");
  assert.equal(songs[0].film, "Silsila");
  assert.equal(songs[0].year, 1981);
  assert.equal(songs[0].artist, "Amitabh Bachchan");
  assert.equal(songs[0].spotifyUrl, "https://open.spotify.com/track/real1");
  assert.equal(songs[0].youtubeMusicUrl, "https://music.youtube.com/watch?v=real1");
});

test("rejects fixture tracks placed inside data/songs.json", () => {
  assert.throws(
    () =>
      loadCatalog({
        nodeEnv: "development",
        realSongs: [
          {
            youtubeId: "bad1",
            title: "Fake",
            durationSec: 120,
            rotation: "phagua",
            slug: "fake",
            isFixture: true,
          },
        ],
      }),
    /Keep fixtures strictly in data\/songs\.fixtures\.json/
  );
});

test("formatDuration formats seconds as m:ss", () => {
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(65), "1:05");
  assert.equal(formatDuration(253), "4:13");
});
