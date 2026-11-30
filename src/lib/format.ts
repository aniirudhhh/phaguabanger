export function formatDuration(durationSec: number): string {
  const safe = Math.max(0, Math.floor(durationSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
