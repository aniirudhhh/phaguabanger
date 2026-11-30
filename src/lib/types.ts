import type { HoliWindowConfig, RotationConfig, RotationSlug } from "../../config/station.ts";

export interface RawSongRecord {
  youtubeId: string;
  title: string;
  durationSec: number;
  rotation: RotationSlug;
  slug: string;
  isFixture?: boolean;
}

export interface SongEnrichEntry {
  title?: string;
  film?: string;
  year?: number | null;
  artist?: string;
  spotifyUrl?: string;
  youtubeMusicUrl?: string;
}

export interface CatalogSong {
  youtubeId: string;
  title: string;
  rawTitle: string;
  durationSec: number;
  rotation: RotationSlug;
  slug: string;
  film: string | null;
  year: number | null;
  artist: string | null;
  spotifyUrl: string | null;
  youtubeMusicUrl: string;
  isFixture: boolean;
}

export type StationMode = "live" | "countdown";

export interface CountdownBreakdown {
  targetYear: number;
  holikaDahanDate: string;
  rangwaliHoliDate: string;
  liveStartMs: number;
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface ClockWindow {
  rotation: RotationConfig;
  windowStartMs: number;
  windowEndMs: number;
}

export interface SyncResolution {
  rotation: RotationConfig;
  song: CatalogSong;
  songIndex: number;
  offsetSec: number;
  elapsedInWindowSec: number;
  loopLengthSec: number;
  upNext: CatalogSong;
  windowStartMs: number;
  windowEndMs: number;
  msUntilNextTrack: number;
  msUntilNextRotation: number;
}

export interface StationScheduleState {
  mode: StationMode;
  activeHoliWindow: HoliWindowConfig | null;
  countdown: CountdownBreakdown | null;
  clockWindow: ClockWindow;
}
