"use client";

interface FlipUnitProps {
  label: string;
  value: number;
  prevValue: number;
  labelTone?: "dark" | "light";
  compact?: boolean;
}

function formatFlipValue(value: number): string {
  return String(Math.max(0, value)).padStart(2, "0");
}

export function FlipUnit({
  label,
  value,
  prevValue,
  labelTone = "dark",
  compact = false,
}: FlipUnitProps) {
  const nextText = formatFlipValue(value);
  const prevText = formatFlipValue(prevValue);
  const changed = nextText !== prevText;

  const boxSize = compact
    ? "min-w-10 px-1.5 h-9 sm:min-w-12 sm:px-2 sm:h-11"
    : "min-w-14 px-2 h-12 sm:min-w-16 sm:px-2.5 sm:h-14";
  const textSize = compact
    ? "text-sm sm:text-lg"
    : "text-xl sm:text-2xl";
  const labelColor =
    labelTone === "light" ? "text-paper/85" : "text-ink-secondary";

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`relative flex select-none items-center justify-center rounded-lg border border-paper/30 bg-[rgba(20,12,8,0.28)] text-paper backdrop-blur-md ${boxSize}`}
        style={{ perspective: "420px", transformStyle: "preserve-3d" }}
      >
        <span
          aria-hidden="true"
          className={`invisible font-mono font-medium leading-none tabular-nums ${textSize}`}
        >
          {nextText}
        </span>
        {/* Static top half: shows incoming digit underneath */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-1/2 overflow-hidden rounded-t-[7px] bg-paper/[0.07]">
          <div
            className={`absolute inset-x-0 top-0 flex h-[200%] items-center justify-center font-mono font-medium leading-none text-paper tabular-nums ${textSize}`}
          >
            {nextText}
          </div>
        </div>

        {/* Static bottom half: holds previous digit briefly while top flap folds */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-1/2 overflow-hidden rounded-b-[7px]">
          <div
            key={changed ? `hold-${nextText}` : "rest"}
            className={`absolute inset-x-0 bottom-0 flex h-[200%] items-center justify-center font-mono font-medium leading-none text-paper tabular-nums ${
              changed ? "animate-flip-hold" : ""
            } ${textSize}`}
          >
            {changed ? prevText : nextText}
          </div>
        </div>

        {changed ? (
          <>
            {/* Animated top flap showing previous digit folding down */}
            <div
              key={`top-${nextText}`}
              aria-hidden="true"
              className="animate-flip-top pointer-events-none absolute inset-x-0 top-0 z-[3] h-1/2 overflow-hidden rounded-t-[7px] border-b border-paper/15 bg-[rgba(24,14,10,0.45)] backdrop-blur-md"
            >
              <div
                className={`absolute inset-x-0 top-0 flex h-[200%] items-center justify-center font-mono font-medium leading-none text-paper tabular-nums ${textSize}`}
              >
                {prevText}
              </div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent to-black/35" />
            </div>

            {/* Animated bottom flap showing incoming digit unfolding into place */}
            <div
              key={`bot-${nextText}`}
              aria-hidden="true"
              className="animate-flip-bottom pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-1/2 overflow-hidden rounded-b-[7px] border-t border-paper/10 bg-[rgba(20,12,8,0.22)] backdrop-blur-md"
            >
              <div
                className={`absolute inset-x-0 bottom-0 flex h-[200%] items-center justify-center font-mono font-medium leading-none text-paper tabular-nums ${textSize}`}
              >
                {nextText}
              </div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent to-black/25" />
            </div>
          </>
        ) : null}

        {/* Center split-flap hinge line */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-px -translate-y-px bg-[rgba(250,243,232,0.24)]"
        />
      </div>

      <span className={`text-[10px] font-medium ${labelColor}`}>{label}</span>
    </div>
  );
}
