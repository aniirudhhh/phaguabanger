import assert from "node:assert/strict";
import test from "node:test";
import { ROTATIONS, STATION_CONFIG } from "../config/station.ts";
import { getIstParts, getNextHoliCountdown } from "../src/lib/ist.ts";
import {
  getClockWindow,
  getDayAnchoredWindow,
  getStationScheduleState,
  resolveSyncState,
  shouldResyncDrift,
} from "../src/lib/sync.ts";
import type { CatalogSong } from "../src/lib/types.ts";

function makeTrack(
  id: string,
  durationSec: number,
  rotation: CatalogSong["rotation"] = "subah-ka-dhamaal"
): CatalogSong {
  return {
    youtubeId: id,
    title: `Track ${id}`,
    rawTitle: `Track ${id}`,
    durationSec,
    rotation,
    slug: `track-${id}`,
    film: null,
    year: null,
    artist: null,
    spotifyUrl: null,
    youtubeMusicUrl: `https://music.youtube.com/watch?v=${id}`,
    isFixture: true,
  };
}

test("IST clock conversion is identical regardless of input timezone offset", () => {
  const istMs = Date.parse("2027-03-22T06:00:00+05:30");
  const utcMs = Date.parse("2027-03-22T00:30:00Z");
  const pstMs = Date.parse("2027-03-21T16:30:00-08:00");

  assert.equal(istMs, utcMs);
  assert.equal(istMs, pstMs);

  const parts = getIstParts(utcMs);
  assert.equal(parts.dateKey, "2027-03-22");
  assert.equal(parts.hour, 6);
  assert.equal(parts.minute, 0);
  assert.equal(parts.second, 0);
});

test("every rotation starts at track 1 offset 0 at its exact IST window boundary", () => {
  const boundaries: Array<[string, CatalogSong["rotation"]]> = [
    ["2027-03-21T18:00:00+05:30", "holika-dahan-raat"],
    ["2027-03-22T06:00:00+05:30", "subah-ka-dhamaal"],
    ["2027-03-22T12:00:00+05:30", "dopahar-ki-masti"],
    ["2027-03-22T17:00:00+05:30", "shaam-e-gulaal"],
    ["2027-03-22T21:00:00+05:30", "holika-dahan-raat"],
  ];

  for (const [iso, expectedSlug] of boundaries) {
    const nowMs = Date.parse(iso);
    const win = getClockWindow(nowMs);
    assert.equal(win.rotation.slug, expectedSlug, `Failed at ${iso}`);

    const tracks = [
      makeTrack("t1", 100, expectedSlug),
      makeTrack("t2", 120, expectedSlug),
    ];
    const sync = resolveSyncState(tracks, win, nowMs);
    assert.equal(sync.songIndex, 0, `Expected track 1 at ${iso}`);
    assert.equal(sync.offsetSec, 0, `Expected offset 0 at ${iso}`);
    assert.equal(sync.elapsedInWindowSec, 0, `Expected elapsed 0 at ${iso}`);
    assert.equal(sync.upNext.youtubeId, "t2");
  }
});

test("Holika Dahan evening switches from Shaam-e-Gulaal to Holika Dahan Raat at 18:00 IST", () => {
  const before = Date.parse("2027-03-21T17:59:59+05:30");
  const atBoundary = Date.parse("2027-03-21T18:00:00+05:30");

  assert.equal(getClockWindow(before).rotation.slug, "shaam-e-gulaal");
  assert.equal(getClockWindow(atBoundary).rotation.slug, "holika-dahan-raat");
});

test("midnight rollover keeps the same night window continuous without resetting to track 1", () => {
  const tracks = [
    makeTrack("raat1", 180, "holika-dahan-raat"),
    makeTrack("raat2", 240, "holika-dahan-raat"),
    makeTrack("raat3", 200, "holika-dahan-raat"),
  ];

  // Holika Dahan night crossing midnight into Rangwali Holi morning
  const beforeMidnight = Date.parse("2027-03-21T23:59:59+05:30");
  const atMidnight = Date.parse("2027-03-22T00:00:00+05:30");
  const earlyMorning = Date.parse("2027-03-22T05:59:59+05:30");

  const win1 = getClockWindow(beforeMidnight);
  const win2 = getClockWindow(atMidnight);
  const win3 = getClockWindow(earlyMorning);

  assert.equal(win1.windowStartMs, win2.windowStartMs);
  assert.equal(win2.windowStartMs, win3.windowStartMs);
  assert.equal(win2.windowEndMs, Date.parse("2027-03-22T06:00:00+05:30"));

  const syncBefore = resolveSyncState(tracks, win1, beforeMidnight);
  const syncAt = resolveSyncState(tracks, win2, atMidnight);
  assert.equal(syncAt.elapsedInWindowSec, syncBefore.elapsedInWindowSec + 1);

  // Regular night rollover (21:00 -> 06:00 IST)
  const regularNight = Date.parse("2027-04-10T21:00:00+05:30");
  const regularMidnight = Date.parse("2027-04-11T00:00:00+05:30");
  assert.equal(
    getClockWindow(regularNight).windowStartMs,
    getClockWindow(regularMidnight).windowStartMs
  );
});

test("single-song loop wraps cleanly and sets upNext to itself", () => {
  const nowMs = Date.parse("2027-03-22T06:05:15+05:30"); // 315s into Subah window
  const win = getClockWindow(nowMs);
  const single = [makeTrack("solo", 100, "subah-ka-dhamaal")];

  const sync = resolveSyncState(single, win, nowMs);
  assert.equal(sync.loopLengthSec, 100);
  assert.equal(sync.songIndex, 0);
  assert.equal(sync.offsetSec, 15);
  assert.equal(sync.upNext.youtubeId, "solo");
});

test("countdown mode before Holi, live mode during Holi, and 2028 rollover after Holi", () => {
  const preHoli = Date.parse("2027-03-20T18:00:00+05:30");
  const statePre = getStationScheduleState(preHoli);
  assert.equal(statePre.mode, "countdown");
  assert.equal(statePre.countdown?.targetYear, 2027);
  assert.equal(statePre.countdown?.days, 1);
  assert.equal(statePre.countdown?.hours, 0);

  const duringHoli = Date.parse("2027-03-22T10:00:00+05:30");
  const stateLive = getStationScheduleState(duringHoli);
  assert.equal(stateLive.mode, "live");
  assert.equal(stateLive.activeHoliWindow?.year, 2027);
  assert.equal(stateLive.countdown, null);

  const afterHoli2027 = Date.parse("2027-03-23T00:00:00+05:30");
  const stateAfter = getStationScheduleState(afterHoli2027);
  assert.equal(stateAfter.mode, "countdown");
  assert.equal(stateAfter.countdown?.targetYear, 2028);

  // forceLive overrides countdown for previews/testing
  const forced = getStationScheduleState(preHoli, { forceLive: true });
  assert.equal(forced.mode, "live");

  const nextCheck = getNextHoliCountdown(preHoli, STATION_CONFIG.holiWindows);
  assert.equal(nextCheck?.holikaDahanDate, "2027-03-21");
});

test("on-request Phagua channel anchors to IST midnight consistently", () => {
  const phagua = ROTATIONS.find((r) => r.slug === "phagua")!;
  const nowMs = Date.parse("2027-03-22T14:00:10+05:30");
  const win = getDayAnchoredWindow(phagua, nowMs);
  assert.equal(win.windowStartMs, Date.parse("2027-03-22T00:00:00+05:30"));
  assert.equal(win.windowEndMs, Date.parse("2027-03-23T00:00:00+05:30"));
});

test("shouldResyncDrift only triggers when drift exceeds 5 seconds", () => {
  assert.equal(shouldResyncDrift(42, 42), false);
  assert.equal(shouldResyncDrift(42, 46.9), false);
  assert.equal(shouldResyncDrift(42, 37), false);
  assert.equal(shouldResyncDrift(42, 47.1), true);
  assert.equal(shouldResyncDrift(42, 36.5), true);
  assert.equal(shouldResyncDrift(42, Number.NaN), false);
});
