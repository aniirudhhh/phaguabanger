# phaguaBanger (फगुआ बैंगर)

A live, synchronized Holi radio station on Indian Standard Time. Everyone who opens the site hears the same song at the same second, streamed directly through the YouTube IFrame Player API. No accounts, no skip button, and no hosted audio files.

## How it works

1. **Schedule & IST sync** (`config/station.ts`, `src/lib/ist.ts`, `src/lib/sync.ts`)
   - Four rotations follow Indian Standard Time (`UTC+05:30`):
     - **Holika Dahan Raat** (`21:00–06:00 IST`, starting early at `18:00 IST` on Holika Dahan evening)
     - **Subah ka Dhamaal** (`06:00–12:00 IST`)
     - **Dopahar ki Masti** (`12:00–17:00 IST`)
     - **Shaam-e-Gulaal** (`17:00–21:00 IST`)
   - **Bhojpuri & Phagua** (`phagua`) sits outside the clock as an on-request channel.
   - Sync position is anchored to the start of the active rotation window (`elapsedInWindowSec % loopLengthSec`), so every clocked rotation begins at track 1 (`0:00`) when its window opens.
   - A lightweight `/api/time` route measures server clock offset so incorrect device clocks stay in sync. Drift checks run every 30 seconds and on `visibilitychange`, seeking only when drift exceeds 5 seconds.
   - Before Holi, the station shows a countdown to Holika Dahan (`2027-03-21 18:00 IST`, rolling over to `2028-03-10 18:00 IST`) and lets visitors preview any rotation. Append `?live=1` to `/` to test live IST clock mode anytime.

2. **Curated playlist ingestion** (`scripts/ingest-playlists.mjs`)
   - Fetches your five YouTube playlists using the YouTube Data API v3.
   - Converts ISO 8601 durations to seconds, drops unavailable or non-embeddable videos with logs, warns and fails on zero/missing durations, and fails loudly on cross-rotation duplicates.
   - Writes committed track records to `data/songs.json` and scaffolds new entries in `data/songs-enrich.json` without overwriting manual edits (`title`, `film`, `year`, `artist`, `spotifyUrl`, `youtubeMusicUrl`).

3. **Pages & SEO**
   - `/` — Courtyard illustration, live/countdown tuner, rotation overview
   - `/playlists/[slug]` — Statically generated tracklist for each rotation
   - `/songs` and `/songs/[slug]` — Statically generated song catalog and per-song metadata (populated strictly from `data/songs-enrich.json`, with no invented copy)
   - `opengraph-image.tsx`, `sitemap.ts`, `robots.ts`, and `RadioStation` / `MusicPlaylist` / `MusicRecording` JSON-LD

## Local setup

Requires **Node 26** (pinned in `package.json` for Vercel).

```bash
npm install
cp .env.example .env
```

Add your `YOUTUBE_API_KEY` to `.env`, replace the placeholder `playlistId` values in `config/station.ts`, and run:

```bash
# Dry run without writing files
npm run ingest:dry

# Or test a single playlist before replacing all five
node scripts/ingest-playlists.mjs --dry-run --playlist phagua=<PLAYLIST_ID>

# Write data/songs.json and scaffold data/songs-enrich.json
npm run ingest
```

Start the development server:

```bash
npm run dev
```

- When `data/songs.json` is empty in development, the app falls back to clearly marked sample tracks in `data/songs.fixtures.json`. Production builds (`npm run build`) fail loudly if `data/songs.json` is empty unless `USE_FIXTURE_SONGS=true` is explicitly set for a non-production preview.
- **Live listener count (`/api/listeners`):** Tracks active playing tabs via 20-second heartbeats (45-second TTL). Uses an in-memory map locally in development, and Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) in production so counts stay accurate across serverless instances. Without Redis configured in production, the counter hides rather than showing inaccurate numbers.

## Verification

```bash
npm test
npx tsc --noEmit
npm run lint
```

## Legal & rights

No audio files are hosted on this server. Playback runs through the official YouTube IFrame Player (`youtube-nocookie.com`) so plays and rights remain with the respective artists and record labels. Takedown contact is configured in `config/station.ts`.
