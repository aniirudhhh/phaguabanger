"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { STATION_CONFIG } from "../../config/station.ts";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
    </svg>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isSongs = pathname.startsWith("/songs");
  const isTerms = pathname.startsWith("/terms");
  const [menuOpen, setMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <header
      className={
        isHome
          ? "absolute inset-x-0 top-0 z-30 select-none bg-gradient-to-b from-[rgba(20,12,8,0.68)] via-[rgba(20,12,8,0.28)] to-transparent text-paper"
          : "border-b border-line bg-paper text-ink"
      }
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-8">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className={`inline-flex min-w-0 items-center gap-2 whitespace-nowrap rounded-lg py-1 transition-colors ${
            isHome ? "text-paper hover:text-paper/80" : "text-ink hover:text-gulaal"
          }`}
        >
          <Image
            src="/logo.svg"
            alt=""
            width={24}
            height={24}
            unoptimized
            draggable={false}
            aria-hidden="true"
            className="h-6 w-6 shrink-0 select-none [-webkit-user-drag:none]"
          />
          <span className="truncate font-display text-base tracking-tight sm:text-xl">
            {STATION_CONFIG.name}
          </span>
          <span
            className={`hidden font-devanagari text-sm md:inline ${
              isHome ? "text-paper/80" : "text-ink-secondary"
            }`}
          >
            {STATION_CONFIG.hindiName}
          </span>
        </Link>

        {/* Desktop / tablet navigation */}
        <nav
          aria-label="Primary"
          className="hidden shrink-0 items-center gap-5 text-sm sm:flex md:gap-6"
        >
          <Link
            href="/"
            aria-current={isHome ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
              isHome
                ? "text-paper underline decoration-paper/65 decoration-2 underline-offset-4"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Radio
          </Link>
          <Link
            href="/songs"
            aria-current={isSongs ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
              isHome
                ? "text-paper/85 hover:text-paper"
                : isSongs
                  ? "text-ink underline decoration-gulaal decoration-2 underline-offset-4"
                  : "text-ink-secondary hover:text-ink"
            }`}
          >
            All songs
          </Link>
          <Link
            href="/terms"
            aria-current={isTerms ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
              isHome
                ? "text-paper/85 hover:text-paper"
                : isTerms
                  ? "text-ink underline decoration-gulaal decoration-2 underline-offset-4"
                  : "text-ink-secondary hover:text-ink"
            }`}
          >
            Terms
          </Link>
          <a
            href={STATION_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile (opens in a new tab)"
            title="GitHub"
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-medium transition-[transform,colors,background-color,border-color] duration-150 active:scale-95 ${
              isHome
                ? "border-paper/25 bg-paper/10 text-paper hover:bg-paper/20"
                : "border-line bg-surface text-ink hover:border-ink/30"
            }`}
          >
            <GitHubIcon className="h-3.5 w-3.5 shrink-0" />
            <span>GitHub</span>
          </a>
        </nav>

        {/* Mobile right controls: quick GitHub link + Menu button */}
        <div className="flex shrink-0 items-center gap-2 sm:hidden">
          <a
            href={STATION_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile (opens in a new tab)"
            title="GitHub"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-[transform,colors,background-color,border-color] duration-150 active:scale-95 ${
              isHome
                ? "border-paper/25 bg-paper/10 text-paper hover:bg-paper/20"
                : "border-line bg-surface text-ink hover:border-ink/30"
            }`}
          >
            <GitHubIcon className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className={`relative inline-flex h-8 w-8 items-center justify-center rounded-full border transition-[transform,colors,background-color,border-color] duration-150 active:scale-95 ${
              isHome
                ? "border-paper/25 bg-paper/10 text-paper hover:bg-paper/20"
                : "border-line bg-surface text-ink hover:border-ink/30"
            }`}
          >
            <Menu
              className={`h-4 w-4 transition-[transform,opacity] duration-200 ${
                menuOpen ? "rotate-90 scale-75 opacity-0" : "rotate-0 scale-100 opacity-100"
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <X
              className={`absolute h-4 w-4 transition-[transform,opacity] duration-200 ${
                menuOpen ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-75 opacity-0"
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Mobile navigation dropdown */}
      <nav
        id="mobile-nav-menu"
        aria-label="Mobile navigation"
        aria-hidden={!menuOpen}
        className={`mx-4 overflow-hidden rounded-2xl border backdrop-blur-md transition-[opacity,transform,visibility,max-height,margin,padding] duration-200 ease-out sm:hidden ${
          menuOpen
            ? "visible mb-3 max-h-80 translate-y-0 p-2 opacity-100"
            : "pointer-events-none invisible mb-0 max-h-0 -translate-y-2 border-transparent p-0 opacity-0"
        } ${
          isHome
            ? "border-paper/20 bg-[rgba(20,12,8,0.88)] text-paper"
            : "border-line bg-paper text-ink shadow-sm"
        }`}
      >
        <div className="flex flex-col gap-1">
          <Link
            href="/"
            tabIndex={menuOpen ? undefined : -1}
            onClick={() => setMenuOpen(false)}
            aria-current={isHome ? "page" : undefined}
            className={`flex min-h-[42px] items-center rounded-xl px-3 text-sm font-medium transition-[transform,colors,background-color] duration-150 active:scale-[0.98] ${
              isHome
                ? "bg-paper/15 text-paper"
                : "text-ink-secondary hover:bg-surface hover:text-ink"
            }`}
          >
            Radio
          </Link>
          <Link
            href="/songs"
            tabIndex={menuOpen ? undefined : -1}
            onClick={() => setMenuOpen(false)}
            aria-current={isSongs ? "page" : undefined}
            className={`flex min-h-[42px] items-center rounded-xl px-3 text-sm font-medium transition-[transform,colors,background-color] duration-150 active:scale-[0.98] ${
              isHome
                ? "text-paper/85 hover:bg-paper/10 hover:text-paper"
                : isSongs
                  ? "bg-surface text-ink"
                  : "text-ink-secondary hover:bg-surface hover:text-ink"
            }`}
          >
            All songs
          </Link>
          <Link
            href="/terms"
            tabIndex={menuOpen ? undefined : -1}
            onClick={() => setMenuOpen(false)}
            aria-current={isTerms ? "page" : undefined}
            className={`flex min-h-[42px] items-center rounded-xl px-3 text-sm font-medium transition-[transform,colors,background-color] duration-150 active:scale-[0.98] ${
              isHome
                ? "text-paper/85 hover:bg-paper/10 hover:text-paper"
                : isTerms
                  ? "bg-surface text-ink"
                  : "text-ink-secondary hover:bg-surface hover:text-ink"
            }`}
          >
            Terms &amp; Conditions
          </Link>
          <a
            href={STATION_CONFIG.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={menuOpen ? undefined : -1}
            onClick={() => setMenuOpen(false)}
            className={`flex min-h-[42px] items-center justify-between rounded-xl px-3 text-sm font-medium transition-[transform,colors,background-color] duration-150 active:scale-[0.98] ${
              isHome
                ? "text-paper/85 hover:bg-paper/10 hover:text-paper"
                : "text-ink-secondary hover:bg-surface hover:text-ink"
            }`}
          >
            <span>GitHub Profile</span>
            <GitHubIcon className="h-4 w-4 opacity-80" />
          </a>
        </div>
      </nav>
    </header>
  );
}
