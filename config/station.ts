export type RotationSlug =
  | "holika-dahan-raat"
  | "subah-ka-dhamaal"
  | "dopahar-ki-masti"
  | "shaam-e-gulaal"
  | "phagua";

export interface RotationConfig {
  slug: RotationSlug;
  title: string;
  hindiTitle: string;
  description: string;
  /** One or more YouTube playlist IDs (or full playlist URLs) for this rotation. */
  playlistIds: string[];
  /** Optional individual YouTube video IDs to include in this rotation. */
  videoIds?: string[];
  kind: "clock" | "request";
  /** Start hour in IST (0-23). Null for on-request rotations. */
  startHourIst: number | null;
  /** End hour in IST (1-24). May be smaller than startHourIst when wrapping midnight. */
  endHourIst: number | null;
  /** Human-readable IST window label. */
  windowLabel: string;
}

export interface HoliWindowConfig {
  year: number;
  /** ISO-8601 timestamp with +05:30 offset when live broadcast starts (Holika Dahan evening). */
  liveStartIst: string;
  /** ISO-8601 timestamp with +05:30 offset when live broadcast ends (end of Rangwali Holi night). */
  liveEndIst: string;
  /** YYYY-MM-DD in IST for Holika Dahan. */
  holikaDahanDate: string;
  /** YYYY-MM-DD in IST for Rangwali Holi (Dhulandi). */
  rangwaliHoliDate: string;
  /** Source note for date verification. */
  source: string;
}

export const STATION_CONFIG = {
  name: "phaguaBanger",
  hindiName: "फगुआ बैंगर",
  tagline: "Angana ke speaker, ekdum time pe bajela",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://phaguabanger.space",
  githubUrl: "https://github.com/aniirudhhh",
  takedownEmail: "takedown@holiradio.in",
  /** Set true in config only if you want live-clock mode active outside Holi days. */
  forceLive: false,
  /**
   * Verified against Drik Panchang (New Delhi / IST):
   * - 2027: Holika Dahan Sunday March 21, 2027 (Muhurat 18:33-20:55 IST); Rangwali Holi Monday March 22, 2027
   * - 2028: Holika Dahan Friday March 10, 2028 (Muhurat 18:27-20:52 IST); Rangwali Holi Saturday March 11, 2028
   */
  holiWindows: [
    {
      year: 2027,
      holikaDahanDate: "2027-03-21",
      rangwaliHoliDate: "2027-03-22",
      liveStartIst: "2027-03-21T18:00:00+05:30",
      liveEndIst: "2027-03-23T00:00:00+05:30",
      source: "Drik Panchang (Holika Dahan 2027-03-21, Rangwali Holi 2027-03-22)",
    },
    {
      year: 2028,
      holikaDahanDate: "2028-03-10",
      rangwaliHoliDate: "2028-03-11",
      liveStartIst: "2028-03-10T18:00:00+05:30",
      liveEndIst: "2028-03-12T00:00:00+05:30",
      source: "Drik Panchang (Holika Dahan 2028-03-10, Rangwali Holi 2028-03-11)",
    },
  ] satisfies HoliWindowConfig[],
} as const;

export const ROTATIONS: RotationConfig[] = [
  {
    slug: "holika-dahan-raat",
    title: "Holika Dahan Raat",
    hindiTitle: "होलिका दहन रात",
    description:
      "Woodsmoke, dholak, and devotional folk songs around the neighbourhood bonfire.",
    playlistIds: ["REPLACE_WITH_HOLIKA_DAHAN_PLAYLIST_ID"],
    kind: "clock",
    startHourIst: 21,
    endHourIst: 6,
    windowLabel: "21:00–06:00 IST (18:00 on Holika Dahan)",
  },
  {
    slug: "subah-ka-dhamaal",
    title: "Subah ka Dhamaal",
    hindiTitle: "सुबह का धमाल",
    description:
      "Buckets on the balcony, dhol beats, and loud classics as the lane wakes up.",
    playlistIds: ["REPLACE_WITH_SUBAH_PLAYLIST_ID"],
    kind: "clock",
    startHourIst: 6,
    endHourIst: 12,
    windowLabel: "06:00–12:00 IST",
  },
  {
    slug: "dopahar-ki-masti",
    title: "Dopahar ki Masti",
    hindiTitle: "दोपहर की मस्ती",
    description:
      "Noon sun, wet kurtas, thandai on the charpai, and peak courtyard noise.",
    playlistIds: ["REPLACE_WITH_DOPAHAR_PLAYLIST_ID"],
    kind: "clock",
    startHourIst: 12,
    endHourIst: 17,
    windowLabel: "12:00–17:00 IST",
  },
  {
    slug: "shaam-e-gulaal",
    title: "Shaam-e-Gulaal",
    hindiTitle: "शाम-ए-गुलाल",
    description:
      "Dry gulaal on the forehead, clean kurtas, gujiya plates, and visiting elders.",
    playlistIds: ["REPLACE_WITH_SHAAM_PLAYLIST_ID"],
    kind: "clock",
    startHourIst: 17,
    endHourIst: 21,
    windowLabel: "17:00–21:00 IST",
  },
  {
    slug: "phagua",
    title: "Bhojpuri & Phagua",
    hindiTitle: "फागुआ",
    description:
      "Purvanchal and Bhojpuri fagun folk on demand, kept on its own frequency outside the main clock.",
    playlistIds: [
      "PL2NFDAvOrsDU0hbrBvW2eBJXQBcZNvm35",
      "PLzCMmn0EyYa8C6tbGF-85mzOFZKgU5Agx",
      "PLVk4mrtNLjDq7VjTZ0IvuYUtxkxd6eh3z",
      "PLxoyCgPGY9cjJ-oQ098R5ZgrkJN0OVQaB",
    ],
    videoIds: [
      "pI4TI30OvKI",
      "PrfiKjKcqLw",
      "GHlv8HDtcoo",
      "EGJkGVZag_M",
      "QHIlgdk1aoM",
      "UUREt4avgj8",
      "vJQwy5TQZvw",
      "6y9TEnr7szM",
      "N3IHzcdaaII",
      "oGGR01xKVyE",
      "nBf-_xAqd5g",
      "6AnkLV9TmNk",
      "SVTinoANLe8",
      "U1XzRy4N8zo",
      "aJ5D9NEPSKw",
      "s7jyV0quv_A",
    ],
    kind: "request",
    startHourIst: null,
    endHourIst: null,
    windowLabel: "On request",
  },
];
