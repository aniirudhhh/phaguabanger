"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Radio } from "lucide-react";
import { STATION_CONFIG } from "../../config/station.ts";

export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";

  return (
    <header
      className={
        isHome
          ? "absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-[rgba(20,12,8,0.68)] via-[rgba(20,12,8,0.28)] to-transparent text-paper"
          : "border-b border-line bg-paper text-ink"
      }
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:px-8">
        <Link
          href="/"
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg py-1 transition-colors sm:gap-2 ${
            isHome ? "text-paper hover:text-paper/80" : "text-ink hover:text-gulaal"
          }`}
        >
          <Radio
            className={`h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px] ${isHome ? "text-paper" : "text-gulaal"}`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="font-display text-[15px] tracking-tight sm:text-xl">
            {STATION_CONFIG.name}
          </span>
          <span
            className={`hidden font-devanagari text-sm sm:inline ${
              isHome ? "text-paper/80" : "text-ink-secondary"
            }`}
          >
            {STATION_CONFIG.hindiName}
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="flex shrink-0 items-center gap-3 text-xs sm:gap-6 sm:text-sm"
        >
          <Link
            href="/"
            className={`whitespace-nowrap rounded-md px-1.5 py-1 font-medium transition-colors sm:px-2 ${
              isHome
                ? "text-paper/90 hover:text-paper"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Radio
          </Link>
          <Link
            href="/songs"
            className={`whitespace-nowrap rounded-md px-1.5 py-1 font-medium transition-colors sm:px-2 ${
              isHome
                ? "text-paper/90 hover:text-paper"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            All songs
          </Link>
        </nav>
      </div>
    </header>
  );
}
