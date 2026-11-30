import {
  ROTATIONS,
  STATION_CONFIG,
  type HoliWindowConfig,
  type RotationConfig,
} from "../../config/station.ts";
import {
  getActiveHoliWindow,
  getIstDayStartUtcMs,
  getIstParts,
  getNextHoliCountdown,
  istWallClockToUtcMs,
  shiftIstDateKey,
} from "./ist.ts";
import type {
  CatalogSong,
  ClockWindow,
  StationScheduleState,
  SyncResolution,
} from "./types.ts";

/** Default drift threshold (in seconds) before seeking the YouTube player. */
export const DRIFT_RESYNC_THRESHOLD_SEC = 5;

const HOLIKA_DAHAN_START_HOUR_IST = 18;

/**
 * Determine whether the station is currently in live Holi broadcast mode or
 * pre-Holi countdown mode, plus the active/scheduled IST rotation window.
 */
export function getStationScheduleState(
  serverNowMs: number,
  options?: {
    forceLive?: boolean;
    rotations?: readonly RotationConfig[];
    holiWindows?: readonly HoliWindowConfig[];
  }
): StationScheduleState {
  const rotations = options?.rotations ?? ROTATIONS;
  const holiWindows = options?.holiWindows ?? STATION_CONFIG.holiWindows;
  const forceLive = options?.forceLive ?? STATION_CONFIG.forceLive;

  const activeHoliWindow = getActiveHoliWindow(serverNowMs, holiWindows);
  const countdown = activeHoliWindow
    ? null
    : getNextHoliCountdown(serverNowMs, holiWindows);

  const mode = forceLive || activeHoliWindow ? "live" : "countdown";
  const clockWindow = getClockWindow(serverNowMs, rotations, holiWindows);

  return {
    mode,
    activeHoliWindow,
    countdown,
    clockWindow,
  };
}

/**
 * Resolve the active IST clock rotation and its exact [windowStartMs, windowEndMs)
 * bounds so sync position is always anchored to the start of the current rotation window.
 */
export function getClockWindow(
  serverNowMs: number,
  rotations: readonly RotationConfig[] = ROTATIONS,
  holiWindows: readonly HoliWindowConfig[] = STATION_CONFIG.holiWindows
): ClockWindow {
  const parts = getIstParts(serverNowMs);
  const yesterdayKey = shiftIstDateKey(serverNowMs, -1);

  const todayIsHolikaDahan = holiWindows.some(
    (win) => win.holikaDahanDate === parts.dateKey
  );
  const yesterdayWasHolikaDahan = holiWindows.some(
    (win) => win.holikaDahanDate === yesterdayKey
  );

  const clockRotations = rotations.filter(
    (rot) =>
      rot.kind === "clock" &&
      rot.startHourIst !== null &&
      rot.endHourIst !== null
  );

  const nightRotation = clockRotations.find(
    (rot) => (rot.startHourIst as number) > (rot.endHourIst as number)
  );

  if (!nightRotation) {
    throw new Error("Expected a wrap-around night rotation in config/station.ts");
  }

  const nightBaseStart = nightRotation.startHourIst as number;
  const nightEnd = nightRotation.endHourIst as number;
  const todayNightStart = todayIsHolikaDahan
    ? Math.min(nightBaseStart, HOLIKA_DAHAN_START_HOUR_IST)
    : nightBaseStart;
  const yesterdayNightStart = yesterdayWasHolikaDahan
    ? Math.min(nightBaseStart, HOLIKA_DAHAN_START_HOUR_IST)
    : nightBaseStart;

  // After midnight before morning rotation starts (e.g. 00:00 - 05:59:59 IST)
  if (parts.hour < nightEnd) {
    return {
      rotation: nightRotation,
      windowStartMs: istWallClockToUtcMs(
        parts.year,
        parts.month,
        parts.day - 1,
        yesterdayNightStart,
        0,
        0
      ),
      windowEndMs: istWallClockToUtcMs(
        parts.year,
        parts.month,
        parts.day,
        nightEnd,
        0,
        0
      ),
    };
  }

  // Night rotation starting in the evening (21:00 IST, or 18:00 IST on Holika Dahan)
  if (parts.hour >= todayNightStart) {
    return {
      rotation: nightRotation,
      windowStartMs: istWallClockToUtcMs(
        parts.year,
        parts.month,
        parts.day,
        todayNightStart,
        0,
        0
      ),
      windowEndMs: istWallClockToUtcMs(
        parts.year,
        parts.month,
        parts.day + 1,
        nightEnd,
        0,
        0
      ),
    };
  }

  // Daytime non-wrapping rotations (Subah, Dopahar, Shaam)
  for (const rot of clockRotations) {
    const start = rot.startHourIst as number;
    const rawEnd = rot.endHourIst as number;
    if (start >= rawEnd) continue;

    const effectiveEnd = todayIsHolikaDahan
      ? Math.min(rawEnd, todayNightStart)
      : rawEnd;

    if (parts.hour >= start && parts.hour < effectiveEnd) {
      return {
        rotation: rot,
        windowStartMs: istWallClockToUtcMs(
          parts.year,
          parts.month,
          parts.day,
          start,
          0,
          0
        ),
        windowEndMs: istWallClockToUtcMs(
          parts.year,
          parts.month,
          parts.day,
          effectiveEnd,
          0,
          0
        ),
      };
    }
  }

  throw new Error(
    `No clock rotation covers IST hour ${parts.hour} (${parts.timeLabel}). Check config/station.ts.`
  );
}

/**
 * Anchor an on-request channel (Phagua) or countdown preview to 00:00:00 IST
 * of the current IST day so all listeners hear the same track and offset.
 */
export function getDayAnchoredWindow(
  rotation: RotationConfig,
  serverNowMs: number
): ClockWindow {
  return {
    rotation,
    windowStartMs: getIstDayStartUtcMs(serverNowMs, 0),
    windowEndMs: getIstDayStartUtcMs(serverNowMs, 1),
  };
}

/**
 * Compute the exact playing song, seek offset, up-next song, and timers
 * anchored to `windowStartMs`.
 */
export function resolveSyncState(
  tracks: readonly CatalogSong[],
  clockWindow: ClockWindow,
  serverNowMs: number
): SyncResolution {
  if (tracks.length === 0) {
    throw new Error(
      `Cannot resolve sync state for rotation "${clockWindow.rotation.slug}" with 0 tracks.`
    );
  }

  let loopLengthSec = 0;
  for (const track of tracks) {
    if (!Number.isFinite(track.durationSec) || track.durationSec <= 0) {
      throw new Error(
        `Invalid durationSec (${track.durationSec}) for track "${track.youtubeId}"`
      );
    }
    loopLengthSec += track.durationSec;
  }

  const elapsedMs = Math.max(0, serverNowMs - clockWindow.windowStartMs);
  const elapsedInWindowSec = Math.floor(elapsedMs / 1000);
  const subSecMs = elapsedMs % 1000;
  const loopPosSec = elapsedInWindowSec % loopLengthSec;

  let cursor = 0;
  let songIndex = 0;
  let offsetSec = 0;

  for (let i = 0; i < tracks.length; i += 1) {
    const duration = tracks[i].durationSec;
    if (loopPosSec < cursor + duration) {
      songIndex = i;
      offsetSec = loopPosSec - cursor;
      break;
    }
    cursor += duration;
  }

  const song = tracks[songIndex];
  const upNext = tracks[(songIndex + 1) % tracks.length];
  const remainingInSongSec = Math.max(1, song.durationSec - offsetSec);
  const msUntilNextRotation = Math.max(0, clockWindow.windowEndMs - serverNowMs);
  const msUntilTrackEnd = Math.max(250, remainingInSongSec * 1000 - subSecMs);
  const msUntilNextTrack =
    clockWindow.rotation.kind === "clock"
      ? Math.min(msUntilTrackEnd, msUntilNextRotation)
      : msUntilTrackEnd;

  return {
    rotation: clockWindow.rotation,
    song,
    songIndex,
    offsetSec,
    elapsedInWindowSec,
    loopLengthSec,
    upNext,
    windowStartMs: clockWindow.windowStartMs,
    windowEndMs: clockWindow.windowEndMs,
    msUntilNextTrack,
    msUntilNextRotation,
  };
}

/**
 * Only re-seek when player drift exceeds threshold (~5s) so playback does not stutter.
 */
export function shouldResyncDrift(
  expectedOffsetSec: number,
  actualPlayerTimeSec: number,
  thresholdSec = DRIFT_RESYNC_THRESHOLD_SEC
): boolean {
  if (!Number.isFinite(actualPlayerTimeSec) || actualPlayerTimeSec < 0) {
    return false;
  }
  return Math.abs(actualPlayerTimeSec - expectedOffsetSec) > thresholdSec;
}
