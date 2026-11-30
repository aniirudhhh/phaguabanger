import type { HoliWindowConfig } from "../../config/station.ts";
import type { CountdownBreakdown } from "./types.ts";

/** Indian Standard Time is permanently UTC+05:30 with no daylight saving. */
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function getServerNowMs(): number {
  return Date.now();
}

export interface IstParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateKey: string;
  timeLabel: string;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Convert a UTC epoch timestamp into IST calendar and clock components.
 * Independent of the host or browser timezone.
 */
export function getIstParts(utcMs: number): IstParts {
  const shifted = new Date(utcMs + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    timeLabel: `${pad2(hour)}:${pad2(minute)}:${pad2(second)} IST`,
  };
}

/**
 * Convert an IST wall-clock date/time into a UTC epoch timestamp in milliseconds.
 */
export function istWallClockToUtcMs(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0
): number {
  return Date.UTC(year, month - 1, day, hour, minute, second) - IST_OFFSET_MS;
}

/**
 * Return the UTC epoch timestamp of 00:00:00 IST on the day containing `utcMs`,
 * shifted by `dayDelta` days.
 */
export function getIstDayStartUtcMs(utcMs: number, dayDelta = 0): number {
  const { year, month, day } = getIstParts(utcMs);
  return Date.UTC(year, month - 1, day + dayDelta, 0, 0, 0) - IST_OFFSET_MS;
}

/**
 * Format an IST YYYY-MM-DD date string shifted by `dayDelta` days.
 */
export function shiftIstDateKey(utcMs: number, dayDelta: number): string {
  const shiftedStart = getIstDayStartUtcMs(utcMs, dayDelta);
  return getIstParts(shiftedStart).dateKey;
}

/**
 * Find the currently active Holi live broadcast window, if `utcMs` falls inside one.
 */
export function getActiveHoliWindow(
  utcMs: number,
  windows: readonly HoliWindowConfig[]
): HoliWindowConfig | null {
  for (const win of windows) {
    const startMs = Date.parse(win.liveStartIst);
    const endMs = Date.parse(win.liveEndIst);
    if (utcMs >= startMs && utcMs < endMs) {
      return win;
    }
  }
  return null;
}

/**
 * Compute countdown breakdown to the next upcoming Holi live broadcast window.
 */
export function getNextHoliCountdown(
  utcMs: number,
  windows: readonly HoliWindowConfig[]
): CountdownBreakdown | null {
  const upcoming = windows
    .map((win) => ({ win, startMs: Date.parse(win.liveStartIst) }))
    .filter((entry) => entry.startMs > utcMs)
    .sort((a, b) => a.startMs - b.startMs);

  if (upcoming.length === 0) {
    return null;
  }

  const { win, startMs } = upcoming[0];
  const remainingMs = Math.max(0, startMs - utcMs);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    targetYear: win.year,
    holikaDahanDate: win.holikaDahanDate,
    rangwaliHoliDate: win.rangwaliHoliDate,
    liveStartMs: startMs,
    remainingMs,
    days,
    hours,
    minutes,
    seconds,
  };
}
