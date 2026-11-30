import Link from "next/link";
import { STATION_CONFIG } from "../../config/station.ts";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-xl space-y-2">
            <p className="font-display text-lg text-ink">
              {STATION_CONFIG.name}{" "}
              <span className="font-devanagari text-base text-ink-secondary">
                ({STATION_CONFIG.hindiName})
              </span>
            </p>
            <p className="text-sm leading-relaxed text-ink-secondary">
              No audio files are hosted on this site. Every track plays directly
              through the official YouTube IFrame Player so views and rights stay
              with the original artists and record labels.
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              Rights and takedown enquiries:{" "}
              <a
                href={`mailto:${STATION_CONFIG.takedownEmail}`}
                className="underline decoration-line-strong underline-offset-4 hover:text-gulaal"
              >
                {STATION_CONFIG.takedownEmail}
              </a>
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-secondary">
            <Link href="/" className="hover:text-ink">
              Live radio
            </Link>
            <Link href="/songs" className="hover:text-ink">
              All songs
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
