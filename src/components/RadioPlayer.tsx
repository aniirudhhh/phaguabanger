"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Disc3,
  ListMusic,
  Loader2,
  Maximize2,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  STATION_CONFIG,
  type HoliWindowConfig,
  type RotationConfig,
} from "../../config/station.ts";
import { formatDuration } from "../lib/format.ts";
import { getIstParts } from "../lib/ist.ts";
import {
  DRIFT_RESYNC_THRESHOLD_SEC,
  getDayAnchoredWindow,
  getStationScheduleState,
  resolveSyncState,
  shouldResyncDrift,
} from "../lib/sync.ts";
import { FlipUnit } from "./FlipUnit.tsx";
import {
  GulaalSplashLayer,
  type GulaalSplashHandle,
} from "./GulaalSplashLayer.tsx";
import type { CatalogSong, SyncResolution } from "../lib/types.ts";

interface YTPlayerInstance {
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId?: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface RadioPlayerProps {
  songs: CatalogSong[];
  rotations: RotationConfig[];
  holiWindows: HoliWindowConfig[];
  forceLive: boolean;
  initialServerNowMs: number;
  initialSongSlug?: string;
  onRegisterPlaySongHandler?: (handler: (slug: string) => void) => void;
  onPlaybackStateChange?: (state: {
    currentSongSlug: string | null;
    isPlaying: boolean;
  }) => void;
}

export function RadioPlayer({
  songs,
  rotations,
  holiWindows,
  forceLive,
  initialServerNowMs,
  initialSongSlug,
  onRegisterPlaySongHandler,
  onPlaybackStateChange,
}: RadioPlayerProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isAllSongs = pathname === "/songs";
  const [clockPair, setClockPair] = useState<{
    current: number;
    prev: number;
  }>({
    current: initialServerNowMs,
    prev: initialServerNowMs,
  });
  const nowMs = clockPair.current;
  const [serverOffsetSynced, setServerOffsetSynced] = useState<boolean>(false);
  const serverOffsetMsRef = useRef<number>(0);

  const [hasTunedIn, setHasTunedIn] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [burstCount, setBurstCount] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(85);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playerReady, setPlayerReady] = useState<boolean>(false);
  const [isCardHovered, setIsCardHovered] = useState<boolean>(false);
  const [isCardFocused, setIsCardFocused] = useState<boolean>(false);
  const [touchControlsOpen, setTouchControlsOpen] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [erroredIds, setErroredIds] = useState<string[]>([]);
  const [stationShiftSec, setStationShiftSec] = useState<number>(0);
  const [hasManualSeek, setHasManualSeek] = useState<boolean>(false);
  const [frozenNowMs, setFrozenNowMs] = useState<number>(initialServerNowMs);
  const [listenerCount, setListenerCount] = useState<number | null>(null);
  const [queueOpen, setQueueOpen] = useState<boolean>(false);
  const [audioOnlyMode, setAudioOnlyMode] = useState<boolean>(false);
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [touchActivityTick, setTouchActivityTick] = useState<number>(0);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const gulaalSplashRef = useRef<GulaalSplashHandle | null>(null);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastManualSeekAtRef = useRef<number>(0);
  const listenerSessionIdRef = useRef<string | null>(null);

  const syncServerTimeOffset = useCallback(async () => {
    try {
      const t0 = Date.now();
      const response = await fetch("/api/time", { cache: "no-store" });
      const t1 = Date.now();
      if (!response.ok) return;
      const data = (await response.json()) as { nowMs?: number };
      if (typeof data.nowMs === "number" && Number.isFinite(data.nowMs)) {
        const midpoint = (t0 + t1) / 2;
        serverOffsetMsRef.current = data.nowMs - midpoint;
        setServerOffsetSynced(true);
        const syncedNow = Date.now() + serverOffsetMsRef.current;
        setClockPair((prev) => ({ prev: prev.current, current: syncedNow }));
      }
    } catch {
      // Keep local estimate if offline
    }
  }, []);

  useEffect(() => {
    const initialTimeoutId = window.setTimeout(() => {
      void syncServerTimeOffset();
    }, 0);

    const tickId = window.setInterval(() => {
      const nextNow = Date.now() + serverOffsetMsRef.current;
      setClockPair((prev) => ({ prev: prev.current, current: nextNow }));
    }, 1000);

    const timeRefreshId = window.setInterval(() => {
      void syncServerTimeOffset();
    }, 5 * 60 * 1000);

    return () => {
      window.clearTimeout(initialTimeoutId);
      window.clearInterval(tickId);
      window.clearInterval(timeRefreshId);
    };
  }, [syncServerTimeOffset]);

  // Live visitor heartbeat (counts all open tabs staying on the page; hidden if unsupported in prod)
  useEffect(() => {
    if (!listenerSessionIdRef.current) {
      listenerSessionIdRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `sess-${Math.random().toString(36).slice(2)}-${Date.now()}`;
    }

    const sessionId = listenerSessionIdRef.current;
    let cancelled = false;

    const sendHeartbeat = async () => {
      try {
        const res = await fetch("/api/listeners", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          supported?: boolean;
          count?: number | null;
        };
        if (cancelled) return;
        if (data.supported && typeof data.count === "number") {
          setListenerCount(data.count);
        } else {
          setListenerCount(null);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const initId = window.setTimeout(() => {
      void sendHeartbeat();
    }, 0);
    const pollId = window.setInterval(() => {
      void sendHeartbeat();
    }, 20_000);

    const handleLeaveBeacon = () => {
      if (!listenerSessionIdRef.current) return;
      const payload = JSON.stringify({
        sessionId: listenerSessionIdRef.current,
        action: "leave",
      });
      if (typeof navigator.sendBeacon === "function") {
        navigator.sendBeacon(
          "/api/listeners",
          new Blob([payload], { type: "application/json" })
        );
      }
    };

    window.addEventListener("pagehide", handleLeaveBeacon);

    return () => {
      cancelled = true;
      window.clearTimeout(initId);
      window.clearInterval(pollId);
      window.removeEventListener("pagehide", handleLeaveBeacon);
    };
  }, []);

  const schedule = useMemo(
    () =>
      getStationScheduleState(nowMs, {
        forceLive,
        rotations,
        holiWindows,
      }),
    [nowMs, forceLive, rotations, holiWindows]
  );

  const prevCountdown = useMemo(
    () =>
      getStationScheduleState(clockPair.prev, {
        forceLive,
        rotations,
        holiWindows,
      }).countdown,
    [clockPair.prev, forceLive, rotations, holiWindows]
  );

  const istParts = useMemo(() => getIstParts(nowMs), [nowMs]);

  const baseRotation = useMemo(
    () => rotations[0] ?? schedule.clockWindow.rotation,
    [rotations, schedule.clockWindow.rotation]
  );

  const activeWindow = useMemo(
    () => getDayAnchoredWindow(baseRotation, nowMs),
    [baseRotation, nowMs]
  );

  const canonicalTracks = useMemo(() => {
    const blocked = new Set(erroredIds);
    return songs.filter((song) => !blocked.has(song.youtubeId));
  }, [songs, erroredIds]);

  const playableTracks = useMemo(() => {
    if (!shuffledIds) return canonicalTracks;
    const byId = new Map(canonicalTracks.map((song) => [song.youtubeId, song]));
    const ordered = shuffledIds
      .map((id) => byId.get(id))
      .filter((song): song is CatalogSong => Boolean(song));
    return ordered.length > 0 ? ordered : canonicalTracks;
  }, [canonicalTracks, shuffledIds]);

  const activeClockMs = hasTunedIn && !isPaused ? nowMs : frozenNowMs;
  const shiftedNowMs = activeClockMs + stationShiftSec * 1000;

  const sync: SyncResolution | null = useMemo(() => {
    if (playableTracks.length === 0) return null;
    const resolved = resolveSyncState(playableTracks, activeWindow, shiftedNowMs);
    if (!hasTunedIn && !hasManualSeek) {
      return {
        ...resolved,
        offsetSec: 0,
      };
    }
    return resolved;
  }, [playableTracks, activeWindow, shiftedNowMs, hasTunedIn, hasManualSeek]);

  const syncRef = useRef<SyncResolution | null>(sync);
  const activeTracksRef = useRef<CatalogSong[]>(playableTracks);
  const activeWindowRef = useRef(activeWindow);
  const isMutedRef = useRef<boolean>(isMuted);
  const volumeRef = useRef<number>(volume);
  const stationShiftSecRef = useRef<number>(stationShiftSec);
  const isPausedRef = useRef<boolean>(isPaused);
  const hasPickedRandomStartRef = useRef<boolean>(false);

  const lastHandledSongSlugRef = useRef<string | undefined>(undefined);

  // Shuffle track order once on initial client mount (outside forced live mode)
  // or cue a requested song (?song=slug) so every reload gets a fresh track order.
  useEffect(() => {
    if (canonicalTracks.length === 0) return;

    const hasNewRequestedSlug =
      Boolean(initialSongSlug) &&
      initialSongSlug !== lastHandledSongSlugRef.current;

    if (hasPickedRandomStartRef.current && !hasNewRequestedSlug) {
      return;
    }

    const requestedIdx = initialSongSlug
      ? playableTracks.findIndex((t) => t.slug === initialSongSlug)
      : -1;

    if (
      requestedIdx === -1 &&
      (forceLive || schedule.mode === "live" || canonicalTracks.length <= 1)
    ) {
      return;
    }

    hasPickedRandomStartRef.current = true;
    if (requestedIdx !== -1 && initialSongSlug) {
      lastHandledSongSlugRef.current = initialSongSlug;
    }

    const timerId = window.setTimeout(() => {
      if (requestedIdx !== -1) {
        const liveBase = resolveSyncState(playableTracks, activeWindow, frozenNowMs);
        let shiftSec = -liveBase.offsetSec;
        let cursor = liveBase.songIndex;
        while (cursor !== requestedIdx) {
          shiftSec += playableTracks[cursor].durationSec;
          cursor = (cursor + 1) % playableTracks.length;
        }
        setStationShiftSec(shiftSec);
        setHasManualSeek(true);
        return;
      }

      const nextOrder = [...canonicalTracks];
      for (let i = nextOrder.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = nextOrder[i];
        nextOrder[i] = nextOrder[j];
        nextOrder[j] = tmp;
      }

      const nextIds = nextOrder.map((song) => song.youtubeId);
      const shuffledBase = resolveSyncState(nextOrder, activeWindow, frozenNowMs);
      setShuffledIds(nextIds);
      setStationShiftSec(-shuffledBase.offsetSec);
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [
    initialSongSlug,
    forceLive,
    schedule.mode,
    canonicalTracks,
    playableTracks,
    activeWindow,
    frozenNowMs,
  ]);

  useEffect(() => {
    syncRef.current = sync;
    activeTracksRef.current = playableTracks;
    activeWindowRef.current = activeWindow;
    isMutedRef.current = isMuted;
    volumeRef.current = volume;
    stationShiftSecRef.current = stationShiftSec;
    isPausedRef.current = isPaused;
  }, [
    sync,
    playableTracks,
    activeWindow,
    isMuted,
    volume,
    stationShiftSec,
    isPaused,
  ]);

  const loadSyncIntoPlayer = useCallback((targetSync: SyncResolution) => {
    const player = playerRef.current;
    if (!player) return;
    setIsPlaying(false);
    loadedVideoIdRef.current = targetSync.song.youtubeId;
    player.loadVideoById({
      videoId: targetSync.song.youtubeId,
      startSeconds: targetSync.offsetSec,
    });
  }, []);

  const checkDriftAndResync = useCallback(() => {
    const player = playerRef.current;
    if (!player || !playerReady || isPausedRef.current) return;
    if (Date.now() - lastManualSeekAtRef.current < 3000) return;

    const correctedNow =
      Date.now() +
      serverOffsetMsRef.current +
      stationShiftSecRef.current * 1000;
    const tracks = activeTracksRef.current;
    if (tracks.length === 0) return;

    const latestSync = resolveSyncState(
      tracks,
      activeWindowRef.current,
      correctedNow
    );

    if (loadedVideoIdRef.current !== latestSync.song.youtubeId) {
      loadSyncIntoPlayer(latestSync);
      return;
    }

    try {
      const currentTime = player.getCurrentTime();
      if (
        shouldResyncDrift(
          latestSync.offsetSec,
          currentTime,
          DRIFT_RESYNC_THRESHOLD_SEC
        )
      ) {
        player.seekTo(latestSync.offsetSec, true);
      }
    } catch {
      // Ignore transient player state reads during buffering
    }
  }, [loadSyncIntoPlayer, playerReady]);

  // Mount YouTube IFrame API after the visitor explicitly taps to tune in
  useEffect(() => {
    if (!hasTunedIn) {
      return;
    }

    let cancelled = false;

    const initPlayer = () => {
      if (cancelled || !playerHostRef.current || !window.YT?.Player) return;
      if (playerRef.current) return;

      const initialSync = syncRef.current;
      if (!initialSync) return;

      loadedVideoIdRef.current = initialSync.song.youtubeId;
      playerRef.current = new window.YT.Player(playerHostRef.current, {
        host: "https://www.youtube-nocookie.com",
        videoId: initialSync.song.youtubeId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          start: initialSync.offsetSec,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            setPlayerReady(true);
            const liveSync = syncRef.current;
            if (liveSync && playerRef.current) {
              loadedVideoIdRef.current = liveSync.song.youtubeId;
              playerRef.current.loadVideoById({
                videoId: liveSync.song.youtubeId,
                startSeconds: liveSync.offsetSec,
              });
              playerRef.current.setVolume(volumeRef.current);
              if (isMutedRef.current) {
                playerRef.current.mute();
              } else {
                playerRef.current.unMute();
              }
            }
          },
          onStateChange: (event) => {
            if (cancelled || !window.YT) return;
            if (event.data === window.YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              setStatusNotice(null);
            } else if (event.data === window.YT.PlayerState.PAUSED) {
              setIsPlaying(false);
            } else if (event.data === window.YT.PlayerState.ENDED) {
              const correctedNow =
                Date.now() +
                serverOffsetMsRef.current +
                stationShiftSecRef.current * 1000;
              const tracks = activeTracksRef.current;
              if (tracks.length === 0) return;

              const nextSync = resolveSyncState(
                tracks,
                activeWindowRef.current,
                correctedNow
              );

              if (nextSync.song.youtubeId === loadedVideoIdRef.current) {
                const currentIdx = tracks.findIndex(
                  (t) => t.youtubeId === loadedVideoIdRef.current
                );
                const fallbackNext =
                  tracks[(currentIdx + 1) % tracks.length] ?? tracks[0];
                loadedVideoIdRef.current = fallbackNext.youtubeId;
                playerRef.current?.loadVideoById({
                  videoId: fallbackNext.youtubeId,
                  startSeconds: 0,
                });
              } else {
                loadSyncIntoPlayer(nextSync);
              }
            }
          },
          onError: () => {
            if (cancelled) return;
            const failedId = loadedVideoIdRef.current;
            if (!failedId) return;
            setErroredIds((prev) =>
              prev.includes(failedId) ? prev : [...prev, failedId]
            );
            setStatusNotice("Skipped an unavailable embed");
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      const existingScript = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      );
      if (!existingScript) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === "function") {
          prevReady();
        }
        initPlayer();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [hasTunedIn, loadSyncIntoPlayer]);

  // Switch track cleanly whenever the resolved track changes
  useEffect(() => {
    if (!hasTunedIn || !playerReady || !sync) return;
    if (loadedVideoIdRef.current !== sync.song.youtubeId) {
      loadSyncIntoPlayer(sync);
    }
  }, [hasTunedIn, playerReady, sync, loadSyncIntoPlayer]);

  // Re-sync every ~30s and on visibilitychange when drift > 5s
  useEffect(() => {
    if (!hasTunedIn || !playerReady) return;

    const driftIntervalId = window.setInterval(() => {
      checkDriftAndResync();
    }, 30_000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncServerTimeOffset().then(() => {
          checkDriftAndResync();
        });
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(driftIntervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [hasTunedIn, playerReady, checkDriftAndResync, syncServerTimeOffset]);

  const handlePlay = () => {
    setBurstCount((c) => c + 1);
    if (!hasTunedIn) {
      if (hasManualSeek || stationShiftSec !== 0) {
        const targetAtClick = frozenNowMs + stationShiftSec * 1000;
        setStationShiftSec(Math.round((targetAtClick - nowMs) / 1000));
      } else {
        setStationShiftSec(0);
      }
      setIsPaused(false);
      setHasTunedIn(true);
      return;
    }

    if (isPaused) {
      const frozenTarget = frozenNowMs + stationShiftSec * 1000;
      setStationShiftSec(Math.round((frozenTarget - nowMs) / 1000));
      setIsPaused(false);
      playerRef.current?.playVideo();
    }
  };

  const handlePause = () => {
    if (!hasTunedIn || isPaused) return;
    setFrozenNowMs(nowMs);
    setHasManualSeek(true);
    setIsPaused(true);
    playerRef.current?.pauseVideo();
  };

  const markManualSeek = useCallback(() => {
    lastManualSeekAtRef.current = Date.now();
  }, []);

  const handleSeekOffset = (targetSec: number) => {
    if (!sync) return;
    const clamped = Math.max(0, Math.min(sync.song.durationSec - 1, targetSec));
    const delta = clamped - sync.offsetSec;
    markManualSeek();
    if (!hasTunedIn && !hasManualSeek) {
      const baseZero = resolveSyncState(playableTracks, activeWindow, frozenNowMs);
      setStationShiftSec(clamped - baseZero.offsetSec);
    } else {
      setStationShiftSec((prev) => prev + delta);
    }
    setHasManualSeek(true);
    if (hasTunedIn && playerReady && playerRef.current) {
      playerRef.current.seekTo(clamped, true);
    }
  };

  const handleSkipNext = () => {
    if (!sync || playableTracks.length === 0) return;
    const jumpSec = Math.max(1, sync.song.durationSec - sync.offsetSec);
    markManualSeek();
    if ((!hasTunedIn || isPaused) && !hasManualSeek) {
      const baseLive = resolveSyncState(playableTracks, activeWindow, frozenNowMs);
      const nextJump = Math.max(1, baseLive.song.durationSec - baseLive.offsetSec);
      setStationShiftSec(nextJump);
    } else {
      setStationShiftSec((prev) => prev + jumpSec);
    }
    setHasManualSeek(true);
    if (hasTunedIn && isPaused) {
      setIsPaused(false);
    }
  };

  const handleSkipPrevious = () => {
    if (!sync || playableTracks.length === 0) return;
    markManualSeek();
    if ((!hasTunedIn || isPaused) && !hasManualSeek) {
      const baseLive = resolveSyncState(playableTracks, activeWindow, frozenNowMs);
      const prevIndex =
        (baseLive.songIndex - 1 + playableTracks.length) % playableTracks.length;
      const prevTrack = playableTracks[prevIndex];
      setStationShiftSec(-(prevTrack.durationSec + baseLive.offsetSec));
      setHasManualSeek(true);
      if (hasTunedIn && isPaused) {
        setIsPaused(false);
      }
      return;
    }
    if (sync.offsetSec > 3) {
      setStationShiftSec((prev) => prev - sync.offsetSec);
      setHasManualSeek(true);
      if (hasTunedIn && playerReady && playerRef.current) {
        playerRef.current.seekTo(0, true);
      }
      if (hasTunedIn && isPaused) {
        setIsPaused(false);
      }
      return;
    }
    const prevIndex =
      (sync.songIndex - 1 + playableTracks.length) % playableTracks.length;
    const prevTrack = playableTracks[prevIndex];
    const backSec = prevTrack.durationSec + sync.offsetSec;
    setStationShiftSec((prev) => prev - backSec);
    setHasManualSeek(true);
    if (hasTunedIn && isPaused) {
      setIsPaused(false);
    }
  };

  const handleReturnToLive = () => {
    if (!sync) return;
    markManualSeek();
    setShuffledIds(null);
    setHasManualSeek(false);
    setStationShiftSec(0);
    setFrozenNowMs(nowMs);
    setIsPaused(false);
    if (hasTunedIn && playerReady && playerRef.current) {
      const liveSync = resolveSyncState(canonicalTracks, activeWindow, nowMs);
      if (loadedVideoIdRef.current === liveSync.song.youtubeId) {
        playerRef.current.seekTo(liveSync.offsetSec, true);
        playerRef.current.playVideo();
      } else {
        loadSyncIntoPlayer(liveSync);
      }
    }
  };

  const handleVolumeChange = (nextVolume: number) => {
    setVolume(nextVolume);
    if (nextVolume > 0 && isMuted) {
      setIsMuted(false);
      playerRef.current?.unMute();
    }
    playerRef.current?.setVolume(nextVolume);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (playerRef.current) {
      if (nextMuted) {
        playerRef.current.mute();
      } else {
        playerRef.current.unMute();
      }
    }
  };

  const handleJumpToQueueStep = (stepOffset: number) => {
    if (!sync || playableTracks.length === 0 || stepOffset <= 0) return;
    markManualSeek();
    const baseSync =
      (!hasTunedIn || isPaused) && !hasManualSeek
        ? resolveSyncState(playableTracks, activeWindow, frozenNowMs)
        : sync;

    let jumpSec = Math.max(1, baseSync.song.durationSec - baseSync.offsetSec);
    for (let i = 1; i < stepOffset; i += 1) {
      const idx = (baseSync.songIndex + i) % playableTracks.length;
      jumpSec += playableTracks[idx].durationSec;
    }

    if ((!hasTunedIn || isPaused) && !hasManualSeek) {
      setStationShiftSec(jumpSec);
    } else {
      setStationShiftSec((prev) => prev + jumpSec);
    }
    setHasManualSeek(true);
    setQueueOpen(false);
    setIsPaused(false);
    if (!hasTunedIn) {
      setBurstCount((c) => c + 1);
      setHasTunedIn(true);
    }
  };

  const playSongBySlug = useCallback(
    (slug: string) => {
      const targetIdx = playableTracks.findIndex((t) => t.slug === slug);
      if (targetIdx === -1) return;
      markManualSeek();
      const baseSync = resolveSyncState(playableTracks, activeWindow, nowMs);
      let shiftSec = -baseSync.offsetSec;
      let cursor = baseSync.songIndex;
      while (cursor !== targetIdx) {
        shiftSec += playableTracks[cursor].durationSec;
        cursor = (cursor + 1) % playableTracks.length;
      }
      setStationShiftSec(shiftSec);
      setHasManualSeek(true);
      setQueueOpen(false);
      setIsPaused(false);
      if (!hasTunedIn) {
        setBurstCount((c) => c + 1);
        setHasTunedIn(true);
      } else if (
        playerReady &&
        playerRef.current &&
        loadedVideoIdRef.current === playableTracks[targetIdx].youtubeId
      ) {
        playerRef.current.seekTo(0, true);
        playerRef.current.playVideo();
      }
    },
    [playableTracks, activeWindow, nowMs, hasTunedIn, playerReady, markManualSeek]
  );

  useEffect(() => {
    onRegisterPlaySongHandler?.(playSongBySlug);
  }, [onRegisterPlaySongHandler, playSongBySlug]);

  useEffect(() => {
    onPlaybackStateChange?.({
      currentSongSlug: hasTunedIn && sync ? sync.song.slug : null,
      isPlaying: hasTunedIn && !isPaused && isPlaying,
    });
  }, [onPlaybackStateChange, hasTunedIn, isPaused, isPlaying, sync]);

  const upcomingTracks = useMemo(() => {
    if (!sync || playableTracks.length <= 1) return [];
    const count = Math.min(5, playableTracks.length - 1);
    return Array.from({ length: count }, (_, idx) => {
      const stepOffset = idx + 1;
      const track =
        playableTracks[(sync.songIndex + stepOffset) % playableTracks.length];
      return { stepOffset, song: track };
    });
  }, [sync, playableTracks]);

  const shortcutsRef = useRef<{
    handlePlay: () => void;
    handlePause: () => void;
    handleToggleMute: () => void;
    handleSkipPrevious: () => void;
    handleSkipNext: () => void;
    handleReturnToLive: () => void;
    hasTunedIn: boolean;
    isPaused: boolean;
    hasManualSeek: boolean;
    queueOpen: boolean;
  } | null>(null);

  useEffect(() => {
    shortcutsRef.current = {
      handlePlay,
      handlePause,
      handleToggleMute,
      handleSkipPrevious,
      handleSkipNext,
      handleReturnToLive,
      hasTunedIn,
      isPaused,
      hasManualSeek,
      queueOpen,
    };
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const s = shortcutsRef.current;
      if (!s) return;
      if (e.key === "Escape" && s.queueOpen) {
        setQueueOpen(false);
        return;
      }
      if (e.code === "Space") {
        if (target && (target.tagName === "BUTTON" || target.tagName === "A")) {
          return;
        }
        e.preventDefault();
        if (!s.hasTunedIn || s.isPaused) {
          s.handlePlay();
        } else {
          s.handlePause();
        }
        return;
      }
      if (e.key === "m" || e.key === "M") {
        s.handleToggleMute();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        s.handleSkipPrevious();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        s.handleSkipNext();
        return;
      }
      if ((e.key === "l" || e.key === "L") && s.hasManualSeek) {
        s.handleReturnToLive();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const isTuningIn = hasTunedIn && !isPaused && (!playerReady || !isPlaying);

  const progressPct = sync
    ? Math.min(100, Math.round((sync.offsetSec / sync.song.durationSec) * 100))
    : 0;

  const countdownDateLabel = schedule.countdown
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(
        new Date(
          Date.UTC(
            Number(schedule.countdown.holikaDahanDate.split("-")[0]),
            Number(schedule.countdown.holikaDahanDate.split("-")[1]) - 1,
            Number(schedule.countdown.holikaDahanDate.split("-")[2])
          )
        )
      )
    : "";

  const currentTrackMeta = sync
    ? [
        sync.song.artist,
        sync.song.film,
        sync.song.year ? String(sync.song.year) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  // Auto-hide touch controls after inactivity and when tapping outside on small/touch screens
  useEffect(() => {
    if (
      !touchControlsOpen ||
      !isHome ||
      !hasTunedIn ||
      isPaused ||
      audioOnlyMode ||
      queueOpen
    ) {
      return;
    }

    const hideTimer = window.setTimeout(() => {
      setTouchControlsOpen(false);
    }, 3000);

    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      if (cardRef.current && !cardRef.current.contains(e.target as Node | null)) {
        setTouchControlsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown, {
      passive: true,
    });

    return () => {
      window.clearTimeout(hideTimer);
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
    };
  }, [
    touchControlsOpen,
    touchActivityTick,
    isHome,
    hasTunedIn,
    isPaused,
    audioOnlyMode,
    queueOpen,
  ]);

  const showControls =
    !isHome ||
    !hasTunedIn ||
    isPaused ||
    audioOnlyMode ||
    isCardHovered ||
    isCardFocused ||
    touchControlsOpen ||
    queueOpen;

  return (
    <section
      aria-hidden={!isHome && !hasTunedIn ? true : undefined}
      onPointerDown={(e) => {
        if (!isHome) return;
        const target = e.target as HTMLElement | null;
        if (!target) return;
        if (
          cardRef.current?.contains(target) ||
          target.closest("a, button, input, [role='dialog']")
        ) {
          return;
        }
        gulaalSplashRef.current?.burstAt(e.clientX, e.clientY);
      }}
      className={
        isHome
          ? "relative flex h-dvh min-h-[540px] w-full select-none flex-col justify-between overflow-hidden bg-[#140C08]"
          : hasTunedIn
            ? isAllSongs
              ? "pointer-events-none fixed bottom-0 right-0 -z-10 w-[320px] select-none opacity-0 sm:animate-mini-player-enter sm:pointer-events-auto sm:bottom-5 sm:right-5 sm:z-40 sm:w-[360px] sm:opacity-100"
              : "animate-mini-player-enter fixed bottom-3 right-3 z-40 w-[calc(100vw-1.5rem)] max-w-[360px] select-none sm:bottom-5 sm:right-5"
            : "pointer-events-none fixed bottom-0 right-0 -z-10 h-0 w-0 overflow-hidden opacity-0"
      }
    >
      {isHome ? (
        <Fragment key="hero-stage">
          <Image
            src="/images/holi-hero.png"
            alt="A sunlit North Indian courtyard on Holi: a woman pours pink colour from a balcony with handprints, children play with a brass pichkari and throw magenta and yellow gulaal, women sit on porch steps beside a wooden radio and laddoos, and men play dholak and harmonium on a charpai with steel thandai glasses."
            fill
            priority
            draggable={false}
            sizes="100vw"
            className="pointer-events-none select-none object-cover object-[46%_55%] [-webkit-user-drag:none] md:object-[50%_55%]"
          />

          {/* Light, even overlay so the illustration stays bright and colourful */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 bg-[rgba(20,12,8,0.25)]"
          />

          {/* Gentle bottom gradient behind the player card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[44%] bg-gradient-to-t from-[rgba(20,12,8,0.72)] via-[rgba(20,12,8,0.32)] to-transparent"
          />

          <GulaalSplashLayer ref={gulaalSplashRef} />

          {/* On small screens: stack title + countdown together centered; on sm+ restore top title + center countdown */}
          <div className="relative z-20 flex flex-1 flex-col items-center justify-center gap-4 px-4 pt-14 pb-2 sm:contents">
            {/* Centered title block */}
            <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center drop-shadow-[0_2px_10px_rgba(20,12,8,0.65)] sm:relative sm:z-20 sm:px-4 sm:pt-[calc(10svh+20px)]">
              <p className="font-devanagari text-3xl leading-none text-paper sm:text-5xl md:text-6xl lg:text-7xl">
                {STATION_CONFIG.hindiName}
              </p>
              <h1 className="mt-1 font-display text-xl leading-tight text-paper/95 sm:mt-2 sm:text-3xl lg:text-4xl">
                {STATION_CONFIG.name}
              </h1>
              <p className="mt-1 max-w-lg text-[11px] text-paper/90 sm:mt-2 sm:text-sm lg:text-base">
                {STATION_CONFIG.tagline}
              </p>
            </div>

            {/* Centered countdown */}
            {schedule.mode === "countdown" && schedule.countdown ? (
              <div
                aria-label="Countdown to Holi broadcast"
                className="mx-auto flex flex-col items-center gap-2 text-center sm:relative sm:z-20 sm:gap-2.5 sm:px-4"
              >
                <div className="flex items-center justify-center gap-2 sm:gap-3">
                  <FlipUnit
                    label="Days"
                    value={schedule.countdown.days}
                    prevValue={prevCountdown?.days ?? schedule.countdown.days}
                    labelTone="light"
                    compact
                  />
                  <FlipUnit
                    label="Hours"
                    value={schedule.countdown.hours}
                    prevValue={prevCountdown?.hours ?? schedule.countdown.hours}
                    labelTone="light"
                    compact
                  />
                  <FlipUnit
                    label="Min"
                    value={schedule.countdown.minutes}
                    prevValue={prevCountdown?.minutes ?? schedule.countdown.minutes}
                    labelTone="light"
                    compact
                  />
                  <FlipUnit
                    label="Sec"
                    value={schedule.countdown.seconds}
                    prevValue={prevCountdown?.seconds ?? schedule.countdown.seconds}
                    labelTone="light"
                    compact
                  />
                </div>

                <p className="font-devanagari max-w-md px-2 text-xs text-paper drop-shadow-[0_2px_10px_rgba(20,12,8,0.9)] sm:text-sm">
                  पुरान कुरता निकाल लS बाबू — {countdownDateLabel} के होलिका जरते पूरा टोला के स्पीकर फाटी
                </p>
              </div>
            ) : null}
          </div>
        </Fragment>
      ) : null}

      {/* 16:9 rounded video player card at bottom inside 100svh (or floating mini-player on other routes) */}
      <div
        key="player-shell"
        className={
          isHome
            ? "relative z-20 mx-auto flex w-full flex-col items-center px-3 pb-3 sm:px-4 sm:pb-[4.5svh]"
            : "w-full"
        }
      >
        <div
          ref={cardRef}
          aria-label="Radio player"
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") {
              setIsCardHovered(true);
            }
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") {
              setIsCardHovered(false);
            }
          }}
          onPointerDownCapture={(e) => {
            if (
              e.pointerType !== "mouse" &&
              isHome &&
              hasTunedIn &&
              (e.target as HTMLElement).closest("a, button, input")
            ) {
              setTouchControlsOpen(true);
              setTouchActivityTick((t) => t + 1);
            }
          }}
          onFocusCapture={(e) => {
            if (
              !window.matchMedia("(hover: none)").matches &&
              e.target instanceof HTMLElement &&
              e.target.matches(":focus-visible")
            ) {
              setIsCardFocused(true);
            }
          }}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setIsCardFocused(false);
            }
          }}
          onClick={(e) => {
            if (
              isHome &&
              hasTunedIn &&
              (window.matchMedia("(hover: none)").matches ||
                window.innerWidth < 640) &&
              !(e.target as HTMLElement).closest("a, button, input")
            ) {
              setTouchControlsOpen((prev) => !prev);
              setTouchActivityTick((t) => t + 1);
            }
          }}
          className={
            isHome
              ? "relative flex min-h-[196px] w-full max-w-[460px] flex-col justify-between overflow-hidden rounded-[24px] border border-[rgba(250,243,232,0.22)] bg-[#180E0A] p-3.5 text-paper sm:aspect-video sm:min-h-0 sm:rounded-[28px] sm:p-5"
              : "relative flex min-h-[176px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-[rgba(250,243,232,0.24)] bg-[#180E0A] p-3.5 text-paper shadow-2xl"
          }
        >
          {/* Live 16:9 YouTube video playing directly inside the card background */}
          {hasTunedIn ? (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300 ${
                audioOnlyMode ? "opacity-0" : "opacity-100"
              }`}
            >
              <div ref={playerHostRef} className="h-full w-full" />
            </div>
          ) : null}

          {/* 16:9 thumbnail fallback before tune-in, while buffering, and in Audio mode */}
          {sync ? (
            <Image
              src={`https://i.ytimg.com/vi/${sync.song.youtubeId}/mqdefault.jpg`}
              alt={sync.song.title}
              fill
              draggable={false}
              sizes="460px"
              className={`pointer-events-none select-none object-cover [-webkit-user-drag:none] transition-opacity duration-500 ${
                hasTunedIn && isPlaying && !audioOnlyMode
                  ? "opacity-0"
                  : hasTunedIn && !audioOnlyMode
                    ? "opacity-85"
                    : "opacity-65"
              }`}
            />
          ) : null}

          {/* Dark scrim fades away when cursor leaves during playback */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-[rgba(18,10,7,0.94)] via-[rgba(18,10,7,0.58)] to-[rgba(18,10,7,0.34)] transition-opacity duration-300 ${
              showControls ? "opacity-100" : "opacity-0"
            }`}
          />

          {/* Top row: live status & IST clock cleanly aligned without multi-line wrap; waveform stays visible */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div
              className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 transition-opacity duration-300 ${
                showControls ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-paper">
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${
                    !hasManualSeek && stationShiftSec === 0 && schedule.mode === "live"
                      ? "bg-gulaal motion-safe:animate-pulse"
                      : "bg-paper/75"
                  }`}
                  aria-hidden="true"
                />
                <span>{STATION_CONFIG.name}</span>
              </span>

              <span className="whitespace-nowrap font-mono text-[11px] text-paper/80 tabular-nums">
                {istParts.timeLabel}
              </span>

              {hasManualSeek ? (
                <button
                  type="button"
                  onClick={handleReturnToLive}
                  className="whitespace-nowrap rounded-full border border-paper/25 bg-paper/15 px-2 py-0.5 text-[10px] font-medium text-paper transition-[transform,colors,background-color] duration-150 hover:bg-paper/25 active:scale-95"
                >
                  Back to live
                </button>
              ) : null}

              {serverOffsetSynced ? (
                <span className="sr-only">Synced to server time</span>
              ) : null}
            </div>

            {/* Top-right: open full radio link in mini mode + minimal vertical bar waveform */}
            <div className="flex shrink-0 items-center gap-2">
              {!isHome ? (
                <Link
                  href="/"
                  aria-label="Open full radio player"
                  title="Open full player"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-paper/20 bg-paper/10 text-paper/85 transition-[transform,colors,background-color] duration-150 hover:bg-paper/20 hover:text-paper active:scale-95"
                >
                  <Maximize2
                    className="h-3 w-3"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
              ) : null}

              <button
                type="button"
                onClick={() => setAudioOnlyMode((prev) => !prev)}
                aria-pressed={audioOnlyMode}
                aria-label={
                  audioOnlyMode
                    ? "Audio mode active (switch to video mode)"
                    : "Video mode active (switch to audio mode)"
                }
                title={audioOnlyMode ? "Switch to Video" : "Switch to Audio"}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-medium transition-[transform,colors,background-color,border-color] duration-150 active:scale-95 ${
                  audioOnlyMode
                    ? "border-paper/35 bg-paper/20 text-paper hover:bg-paper/30"
                    : "border-paper/20 bg-paper/10 text-paper/90 hover:bg-paper/20 hover:text-paper"
                }`}
              >
                <span
                  className="flex h-3.5 items-center gap-[2px]"
                  aria-hidden="true"
                >
                  <span
                    className={`w-[2px] rounded-full bg-current ${
                      hasTunedIn && isPlaying ? "animate-eq-1 h-3" : "h-1.5 opacity-70"
                    }`}
                  />
                  <span
                    className={`w-[2px] rounded-full bg-current ${
                      hasTunedIn && isPlaying
                        ? "animate-eq-2 h-3.5"
                        : "h-2.5 opacity-80"
                    }`}
                  />
                  <span
                    className={`w-[2px] rounded-full bg-current ${
                      hasTunedIn && isPlaying ? "animate-eq-3 h-3" : "h-2 opacity-70"
                    }`}
                  />
                  <span
                    className={`w-[2px] rounded-full bg-current ${
                      hasTunedIn && isPlaying ? "animate-eq-1 h-3.5" : "h-3 opacity-85"
                    }`}
                  />
                  <span
                    className={`w-[2px] rounded-full bg-current ${
                      hasTunedIn && isPlaying ? "animate-eq-2 h-2.5" : "h-1.5 opacity-70"
                    }`}
                  />
                </span>
                <span>{audioOnlyMode ? "Audio" : "Video"}</span>
              </button>
            </div>
          </div>

          {/* Bottom controls overlay: hides cleanly when cursor leaves the card */}
          <div
            className={`relative z-10 space-y-2 transition-[opacity,transform] duration-300 sm:space-y-2.5 ${
              showControls
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-2 opacity-0"
            }`}
          >
            {sync ? (
              <>
                {/* Track artist/title + outbound streaming icons */}
                <div
                  className={`flex items-end justify-between gap-3 transition-opacity ${
                    hasTunedIn ? "opacity-100" : "opacity-80"
                  }`}
                >
                  <div key={sync.song.youtubeId} className="animate-track-enter min-w-0">
                    {currentTrackMeta ? (
                      <p className="truncate text-xs text-paper/75">
                        {currentTrackMeta}
                      </p>
                    ) : null}
                    <Link
                      href={`/songs/${sync.song.slug}`}
                      className="block truncate text-sm font-semibold leading-snug text-paper hover:underline sm:text-base"
                    >
                      {sync.song.title}
                    </Link>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {sync.song.spotifyUrl ? (
                      <a
                        href={sync.song.spotifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Listen to ${sync.song.title} on Spotify`}
                        title="Spotify"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-paper/85 transition-[transform,colors,background-color] duration-150 hover:bg-paper/15 hover:text-paper active:scale-95"
                      >
                        <Disc3
                          className="h-4 w-4"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      </a>
                    ) : null}

                    <a
                      href={sync.song.youtubeMusicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Listen to ${sync.song.title} on YouTube Music`}
                      title="YouTube Music"
                      className="flex h-7 w-7 items-center justify-center rounded-full text-paper/85 transition-[transform,colors,background-color] duration-150 hover:bg-paper/15 hover:text-paper active:scale-95"
                    >
                      <Music2
                        className="h-4 w-4"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </div>

                {/* Flat seekable progress bar with timestamps (no circle thumb) */}
                <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                  <span className="shrink-0 font-mono text-[10px] text-paper/75 tabular-nums">
                    {formatDuration(sync.offsetSec)}
                  </span>
                  <div className="flex h-3 min-w-0 flex-1 items-center">
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, sync.song.durationSec - 1)}
                      value={Math.min(sync.offsetSec, Math.max(1, sync.song.durationSec - 1))}
                      onChange={(e) => handleSeekOffset(Number(e.target.value))}
                      aria-label="Seek track position"
                      style={{
                        background: `linear-gradient(to right, #FAF3E8 ${progressPct}%, rgba(250,243,232,0.25) ${progressPct}%)`,
                      }}
                      className="slider-flat h-1.5 w-full cursor-pointer rounded-full transition-[height] duration-150 hover:h-2 focus-visible:h-2 active:h-2"
                    />
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-paper/75 tabular-nums">
                    {formatDuration(sync.song.durationSec)}
                  </span>
                </div>

                {/* Control row: Previous, Play/Pause pill, Next on left; Mute + flat Volume on right */}
                <div className="flex min-w-0 items-center justify-between gap-1 sm:gap-2">
                  <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                    <button
                      type="button"
                      onClick={handleSkipPrevious}
                      aria-label="Previous song"
                      title="Previous song"
                      className="group flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-paper/85 transition-[transform,colors,background-color] duration-150 hover:bg-paper/15 hover:text-paper active:scale-90 sm:h-8 sm:w-8"
                    >
                      <SkipBack
                        className="h-3.5 w-3.5 fill-current transition-transform duration-150 group-active:-translate-x-0.5 sm:h-4 sm:w-4"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>

                    <div className="relative">
                      {burstCount > 0 ? (
                        <Fragment key={burstCount}>
                          <span
                            aria-hidden="true"
                            className="animate-gulaal-burst pointer-events-none absolute inset-0 rounded-full border-2 border-paper"
                          />
                          {[
                            { x: "-26px", y: "-18px", color: "#F59E0B", size: "h-1.5 w-1.5" },
                            { x: "26px", y: "-16px", color: "#EC4899", size: "h-1.5 w-1.5" },
                            { x: "-30px", y: "8px", color: "#22C55E", size: "h-1 w-1" },
                            { x: "30px", y: "10px", color: "#F59E0B", size: "h-1 w-1" },
                            { x: "-10px", y: "-24px", color: "#FAF3E8", size: "h-1 w-1" },
                            { x: "14px", y: "22px", color: "#C2185B", size: "h-1.5 w-1.5" },
                          ].map((fleck, idx) => (
                            <span
                              key={idx}
                              aria-hidden="true"
                              style={
                                {
                                  "--bx": fleck.x,
                                  "--by": fleck.y,
                                  backgroundColor: fleck.color,
                                } as CSSProperties
                              }
                              className={`animate-gulaal-fleck pointer-events-none absolute left-1/2 top-1/2 rounded-full ${fleck.size}`}
                            />
                          ))}
                        </Fragment>
                      ) : null}

                      {!hasTunedIn || isPaused ? (
                        <button
                          type="button"
                          onClick={handlePlay}
                          aria-label="Play"
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-gulaal px-4 py-1.5 text-xs font-medium text-paper transition-[transform,colors,background-color] duration-150 hover:bg-gulaal-hover active:scale-95 sm:gap-2 sm:px-5 sm:py-2 sm:text-sm"
                        >
                          <Play
                            className="h-3.5 w-3.5 shrink-0 fill-current"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>Play</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handlePause}
                          aria-label={isTuningIn ? "Tuning in (click to pause)" : "Pause"}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-paper/20 px-4 py-1.5 text-xs font-medium text-paper transition-[transform,colors,background-color] duration-150 hover:bg-paper/30 active:scale-95 sm:gap-2 sm:px-5 sm:py-2 sm:text-sm"
                        >
                          {isTuningIn ? (
                            <Loader2
                              className="h-3.5 w-3.5 shrink-0 animate-spin"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          ) : (
                            <Pause
                              className="h-3.5 w-3.5 shrink-0 fill-current"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          )}
                          <span>{isTuningIn ? "Tuning in" : "Pause"}</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleSkipNext}
                      aria-label="Next song"
                      title="Next song"
                      className="group flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-paper/85 transition-[transform,colors,background-color] duration-150 hover:bg-paper/15 hover:text-paper active:scale-90 sm:h-8 sm:w-8"
                    >
                      <SkipForward
                        className="h-3.5 w-3.5 fill-current transition-transform duration-150 group-active:translate-x-0.5 sm:h-4 sm:w-4"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    {listenerCount !== null ? (
                      <span
                        aria-label={`${listenerCount} visitors online`}
                        title={`${listenerCount} online`}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-paper/20 bg-paper/10 px-2 py-0.5 font-mono text-[10px] text-paper/85 tabular-nums sm:hidden"
                      >
                        <Users
                          className="h-3 w-3 text-paper/75"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span>{listenerCount}</span>
                      </span>
                    ) : null}

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? "Unmute" : "Mute"}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-paper/85 transition-[transform,colors,background-color] duration-150 hover:bg-paper/15 hover:text-paper active:scale-90 sm:h-8 sm:w-8"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX
                          className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      ) : (
                        <Volume2
                          className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <div className="hidden h-3 w-20 items-center sm:flex">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={isMuted ? 0 : volume}
                        onChange={(e) =>
                          handleVolumeChange(Number(e.target.value))
                        }
                        aria-label="Volume"
                        style={{
                          background: `linear-gradient(to right, #FAF3E8 ${isMuted ? 0 : volume}%, rgba(250,243,232,0.25) ${isMuted ? 0 : volume}%)`,
                        }}
                        className="slider-flat h-1.5 w-full cursor-pointer rounded-full transition-[height] duration-150 hover:h-2 focus-visible:h-2 active:h-2"
                      />
                    </div>
                  </div>
                </div>

                {/* Up next footer */}
                <div className="flex items-center justify-between gap-2 text-[11px] text-paper/70">
                  <div key={sync.upNext.youtubeId} className="animate-track-enter min-w-0 truncate">
                    <span className="text-paper/50">Up next: </span>
                    <Link
                      href={`/songs/${sync.upNext.slug}`}
                      className="text-paper/85 hover:text-paper hover:underline"
                    >
                      {sync.upNext.title}
                    </Link>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {statusNotice ? (
                      <span role="status" className="text-paper/80">
                        {statusNotice}
                      </span>
                    ) : null}

                    {upcomingTracks.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setQueueOpen((prev) => !prev)}
                        aria-expanded={queueOpen}
                        aria-label="Toggle upcoming queue"
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-paper/20 bg-paper/10 px-2 py-0.5 text-[10px] font-medium text-paper/90 transition-[transform,colors,background-color] duration-150 hover:bg-paper/20 active:scale-95"
                      >
                        <ListMusic
                          className="h-3 w-3 shrink-0"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span>Queue</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-paper/80">
                No playable tracks available right now
              </p>
            )}
          </div>

          {/* Expandable Up-Next Queue overlay inside card */}
          {upcomingTracks.length > 0 ? (
            <div
              role="dialog"
              aria-label="Upcoming tracks queue"
              aria-hidden={!queueOpen}
              className={`absolute inset-0 z-20 flex flex-col justify-between bg-[rgba(18,10,7,0.92)] p-3.5 text-paper backdrop-blur-md transition-[opacity,transform,visibility] duration-200 ease-out sm:p-5 ${
                queueOpen
                  ? "visible translate-y-0 scale-100 opacity-100"
                  : "pointer-events-none invisible translate-y-2 scale-[0.985] opacity-0"
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-paper/15 pb-2">
                <span className="text-xs font-medium text-paper/90">
                  Up next in rotation
                </span>
                <button
                  type="button"
                  tabIndex={queueOpen ? undefined : -1}
                  onClick={() => setQueueOpen(false)}
                  aria-label="Close queue"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-paper/75 transition-[transform,colors,background-color] duration-150 hover:bg-paper/15 hover:text-paper active:scale-90"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <ol className="my-2 flex-1 divide-y divide-paper/10 overflow-y-auto pr-1">
                {upcomingTracks.map(({ stepOffset, song }) => (
                  <li key={`${stepOffset}-${song.youtubeId}`}>
                    <button
                      type="button"
                      tabIndex={queueOpen ? undefined : -1}
                      onClick={() => handleJumpToQueueStep(stepOffset)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-[transform,colors,background-color] duration-150 hover:bg-paper/10 active:scale-[0.99]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-4 shrink-0 font-mono text-[10px] text-paper/50 tabular-nums">
                          {stepOffset}
                        </span>
                        <span className="truncate text-xs font-medium text-paper/90">
                          {song.title}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-paper/60 tabular-nums">
                        {formatDuration(song.durationSec)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>

              <div className="flex items-center justify-between text-[10px] text-paper/55">
                <span>Tap any track to play now</span>
                <Link
                  href="/songs"
                  tabIndex={queueOpen ? undefined : -1}
                  className="text-paper/80 hover:text-paper hover:underline"
                >
                  Browse all {playableTracks.length}
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        {isHome && listenerCount !== null ? (
          <div className="hidden sm:block">
            <span
              aria-label={`${listenerCount} visitors online`}
              title={`${listenerCount} online`}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-paper/20 bg-[rgba(20,12,8,0.52)] px-2.5 py-1 font-mono text-[11px] text-paper/90 backdrop-blur-sm tabular-nums sm:absolute sm:bottom-5 sm:right-6 sm:z-20"
            >
              <Users
                className="h-3 w-3 text-paper/80"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>{listenerCount}</span>
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
