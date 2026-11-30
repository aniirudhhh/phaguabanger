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
  const playSongRef = useRef<((slug: string) => void) | null>(null);

  const registerPlaySongHandler = useCallback(
    (handler: (slug: string) => void) => {
      playSongRef.current = handler;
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
    <RadioContext.Provider value={{ playSongBySlug, setRouteParams }}>
      <RadioPlayer
        songs={songs}
        rotations={rotations}
        holiWindows={holiWindows}
        forceLive={defaultForceLive || routeForceLive}
        initialServerNowMs={initialServerNowMs}
        initialSongSlug={requestedSongSlug}
        onRegisterPlaySongHandler={registerPlaySongHandler}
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
