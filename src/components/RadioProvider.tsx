"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { HoliWindowConfig, RotationConfig } from "../../config/station.ts";
import { RadioPlayer } from "./RadioPlayer.tsx";
import type { CatalogSong } from "../lib/types.ts";

interface RadioContextValue {
  playSongBySlug: (slug: string) => void;
  setRouteParams: (params: { forceLive: boolean; songSlug?: string }) => void;
  currentSongSlug: string | null;
  isPlaying: boolean;
}

const RadioContext = createContext<RadioContextValue | null>(null);

export function useRadio(): RadioContextValue | null {
  return useContext(RadioContext);
}

interface RadioProviderProps {
  songs: CatalogSong[];
  rotations: RotationConfig[];
  holiWindows: HoliWindowConfig[];
  defaultForceLive: boolean;
  initialServerNowMs: number;
  children: ReactNode;
}

export function RadioProvider({
  songs,
  rotations,
  holiWindows,
  defaultForceLive,
  initialServerNowMs,
  children,
}: RadioProviderProps) {
  const [routeForceLive, setRouteForceLive] = useState<boolean>(false);
  const [requestedSongSlug, setRequestedSongSlug] = useState<
    string | undefined
  >(undefined);
  const [playbackState, setPlaybackState] = useState<{
    currentSongSlug: string | null;
    isPlaying: boolean;
  }>({
    currentSongSlug: null,
    isPlaying: false,
  });
  const playSongRef = useRef<((slug: string) => void) | null>(null);

  const registerPlaySongHandler = useCallback(
    (handler: (slug: string) => void) => {
      playSongRef.current = handler;
    },
    []
  );

  const handlePlaybackStateChange = useCallback(
    (next: { currentSongSlug: string | null; isPlaying: boolean }) => {
      setPlaybackState((prev) =>
        prev.currentSongSlug === next.currentSongSlug &&
        prev.isPlaying === next.isPlaying
          ? prev
          : next
      );
    },
    []
  );

  const playSongBySlug = useCallback((slug: string) => {
    playSongRef.current?.(slug);
  }, []);

  const setRouteParams = useCallback(
    ({ forceLive, songSlug }: { forceLive: boolean; songSlug?: string }) => {
      setRouteForceLive(forceLive);
      if (songSlug) {
        setRequestedSongSlug(songSlug);
      }
    },
    []
  );

  return (
    <RadioContext.Provider
      value={{
        playSongBySlug,
        setRouteParams,
        currentSongSlug: playbackState.currentSongSlug,
        isPlaying: playbackState.isPlaying,
      }}
    >
      <RadioPlayer
        songs={songs}
        rotations={rotations}
        holiWindows={holiWindows}
        forceLive={defaultForceLive || routeForceLive}
        initialServerNowMs={initialServerNowMs}
        initialSongSlug={requestedSongSlug}
        onRegisterPlaySongHandler={registerPlaySongHandler}
        onPlaybackStateChange={handlePlaybackStateChange}
      />
      {children}
    </RadioContext.Provider>
  );
}

export function RadioRouteSync({
  forceLive,
  songSlug,
}: {
  forceLive: boolean;
  songSlug?: string;
}) {
  const radio = useRadio();

  useEffect(() => {
    radio?.setRouteParams({ forceLive, songSlug });
  }, [radio, forceLive, songSlug]);

  return null;
}
