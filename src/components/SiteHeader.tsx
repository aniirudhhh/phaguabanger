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
            aria-current={isHome ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-1.5 py-1 font-medium transition-colors sm:px-2 ${
              isHome
                ? "text-paper underline decoration-paper/65 decoration-2 underline-offset-8"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Radio
          </Link>
          <Link
            href="/songs"
            aria-current={pathname.startsWith("/songs") ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-1.5 py-1 font-medium transition-colors sm:px-2 ${
              isHome
                ? "text-paper/85 hover:text-paper"
                : pathname.startsWith("/songs")
                  ? "text-ink underline decoration-gulaal decoration-2 underline-offset-8"
                  : "text-ink-secondary hover:text-ink"
            }`}
          >
            All songs
          </Link>
          <a
            href={STATION_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile (opens in a new tab)"
            title="GitHub"
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition-colors sm:px-3 ${
              isHome
                ? "border-paper/25 bg-paper/10 text-paper hover:bg-paper/20"
                : "border-line bg-surface text-ink hover:border-ink/30"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            >
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
            </svg>
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
