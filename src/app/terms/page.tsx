import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Radio } from "lucide-react";
import { STATION_CONFIG } from "../../../config/station.ts";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: `Rights, playback, and usage terms for ${STATION_CONFIG.name} (${STATION_CONFIG.hindiName}).`,
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-medium text-ink-secondary transition-colors hover:text-gulaal"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Back to radio</span>
        </Link>
        <Link href="/songs" className="text-ink-muted hover:text-ink">
          All songs
        </Link>
      </div>

      <article className="mt-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <header className="border-b border-line pb-5">
          <p className="font-devanagari text-xl text-ink-secondary">
            नियम एवं शर्तें
          </p>
          <h1 className="mt-1 font-display text-3xl text-ink sm:text-4xl">
            Terms &amp; Conditions
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            {STATION_CONFIG.name} ({STATION_CONFIG.hindiName}) — non-commercial
            community Holi radio synchronized to Indian Standard Time.
          </p>
        </header>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink-secondary">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-ink">
              1. Audio &amp; Video Hosting
            </h2>
            <p>
              No audio or video files are hosted, stored, or redistributed by{" "}
              {STATION_CONFIG.name}. Every track streams directly through the
              official YouTube IFrame Player API so views, attribution, and
              monetization stay with the original artists and record labels.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-ink">
              2. Copyright &amp; Takedown Enquiries
            </h2>
            <p>
              All song titles, recordings, artwork, and trademarks belong to
              their respective copyright owners. If you hold rights to a track
              and would like it removed from rotation, write to{" "}
              <a
                href={`mailto:${STATION_CONFIG.takedownEmail}`}
                className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:text-gulaal"
              >
                {STATION_CONFIG.takedownEmail}
              </a>{" "}
              with the song link and it will be removed promptly.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-ink">
              3. External Links
            </h2>
            <p>
              Outbound links to YouTube, YouTube Music, Spotify, and GitHub open
              external third-party sites governed by their own terms and privacy
              policies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-ink">
              4. Live Visitor Count &amp; Privacy
            </h2>
            <p>
              The live visitor counter uses temporary anonymous browser session
              IDs that expire automatically after inactivity. No accounts,
              personal profiles, or tracking cookies are required to listen.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-ink">
              5. Availability
            </h2>
            <p>
              Playback depends on YouTube embed availability in your region and
              browser autoplay permissions. Unavailable embeds are skipped
              automatically so the broadcast stays continuous.
            </p>
          </section>
        </div>

        <div className="mt-8 border-t border-line pt-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-gulaal px-4 py-2 text-xs font-medium text-paper transition-colors hover:bg-gulaal-hover"
          >
            <Radio className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Listen on live radio</span>
          </Link>
        </div>
      </article>
    </div>
  );
}
