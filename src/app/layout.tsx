import type { Metadata } from "next";
import {
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Yatra_One,
} from "next/font/google";
import localFont from "next/font/local";
import { ROTATIONS, STATION_CONFIG } from "../../config/station.ts";
import { RadioProvider } from "../components/RadioProvider.tsx";
import { SiteHeader } from "../components/SiteHeader.tsx";
import { loadCatalog } from "../lib/catalog.ts";
import { getServerNowMs } from "../lib/ist.ts";
import "./globals.css";

const yatraOne = Yatra_One({
  weight: "400",
  subsets: ["devanagari", "latin"],
  variable: "--font-yatra",
  display: "swap",
});

const googleSansFlex = localFont({
  src: "./fonts/gflex_variable.ttf",
  variable: "--font-gflex",
  display: "swap",
  weight: "100 900",
});

const notoDevanagari = Noto_Sans_Devanagari({
  weight: ["400", "500", "600"],
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  weight: ["400", "500"],
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(STATION_CONFIG.siteUrl),
  title: {
    default: `${STATION_CONFIG.name} — Live Holi Songs Radio`,
    template: `%s — ${STATION_CONFIG.name}`,
  },
  description:
    "A live synchronized Holi radio station on Indian Standard Time. Four rotations from Holika Dahan night through Shaam-e-Gulaal, plus Bhojpuri Phagua on request.",
  keywords: [
    "phaguaBanger",
    "holi songs",
    "holi radio",
    "holi special songs",
    "holi live radio",
    "holika dahan songs",
    "bhojpuri phagua songs",
    "होली के गाने",
    "फगुआ बैंगर",
    "फागुआ गीत",
  ],
  openGraph: {
    title: `${STATION_CONFIG.name} — Live Holi Songs Radio`,
    description:
      "Everyone who opens it hears the same Holi song at the same second, tuned to Indian Standard Time.",
    siteName: STATION_CONFIG.name,
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${STATION_CONFIG.name} — Live Holi Songs Radio`,
    description:
      "Everyone who opens it hears the same Holi song at the same second, tuned to Indian Standard Time.",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.svg",
  },
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { songs } = loadCatalog();
  const initialServerNowMs = getServerNowMs();

  return (
    <html
      lang="en-IN"
      className={`${yatraOne.variable} ${googleSansFlex.variable} ${notoDevanagari.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-dvh flex-col bg-paper text-ink">
        <SiteHeader />
        <RadioProvider
          songs={songs}
          rotations={ROTATIONS}
          holiWindows={STATION_CONFIG.holiWindows}
          defaultForceLive={STATION_CONFIG.forceLive}
          initialServerNowMs={initialServerNowMs}
        >
          <main className="flex-1">{children}</main>
        </RadioProvider>
      </body>
    </html>
  );
}
