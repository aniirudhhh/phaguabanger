const LISTENER_KEY = "phaguabanger:listeners";
export const LISTENER_TTL_MS = 45_000;

/** Local in-memory store used strictly when running locally without Redis. */
const localSessions = new Map<string, number>();

export interface ListenerCountResult {
  supported: boolean;
  count: number | null;
}

function normalizeEnvValue(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const inner = trimmed.slice(1, -1).trim();
    return inner || null;
  }
  return trimmed;
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = normalizeEnvValue(process.env.UPSTASH_REDIS_REST_URL);
  const token = normalizeEnvValue(process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

async function runUpstashPipeline(
  url: string,
  token: string,
  commands: Array<Array<string | number>>
): Promise<Array<{ result: unknown; error?: string }>> {
  const response = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Upstash REST HTTP ${response.status}`);
  }
  return (await response.json()) as Array<{ result: unknown; error?: string }>;
}

function pruneLocalSessions(nowMs: number): void {
  for (const [id, expiresAt] of localSessions.entries()) {
    if (expiresAt <= nowMs) {
      localSessions.delete(id);
    }
  }
}

export function isValidSessionId(sessionId: unknown): sessionId is string {
  return (
    typeof sessionId === "string" &&
    sessionId.length >= 8 &&
    sessionId.length <= 64 &&
    /^[a-zA-Z0-9_-]+$/.test(sessionId)
  );
}

/**
 * Record an active listener heartbeat and return the current active listener count.
 * In production without Upstash Redis configured, returns { supported: false, count: null }
 * so the UI never displays misleading single-instance counts.
 */
export async function recordListenerHeartbeat(
  sessionId: string,
  options?: { nowMs?: number; nodeEnv?: string }
): Promise<ListenerCountResult> {
  const nowMs = options?.nowMs ?? Date.now();
  const expiresAt = nowMs + LISTENER_TTL_MS;
  const upstash = getUpstashConfig();

  if (upstash) {
    const results = await runUpstashPipeline(upstash.url, upstash.token, [
      ["ZADD", LISTENER_KEY, expiresAt, sessionId],
      ["ZREMRANGEBYSCORE", LISTENER_KEY, "-inf", nowMs],
      ["ZCARD", LISTENER_KEY],
    ]);
    const rawCount = results[2]?.result;
    const count = typeof rawCount === "number" ? rawCount : Number(rawCount);
    return {
      supported: true,
      count: Number.isFinite(count) ? count : 0,
    };
  }

  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? "development";
  if (nodeEnv === "production") {
    return { supported: false, count: null };
  }

  localSessions.set(sessionId, expiresAt);
  pruneLocalSessions(nowMs);
  return { supported: true, count: localSessions.size };
}

/**
 * Remove a listener session immediately when they pause or leave.
 */
export async function removeListenerSession(
  sessionId: string,
  options?: { nowMs?: number; nodeEnv?: string }
): Promise<ListenerCountResult> {
  const nowMs = options?.nowMs ?? Date.now();
  const upstash = getUpstashConfig();

  if (upstash) {
    const results = await runUpstashPipeline(upstash.url, upstash.token, [
      ["ZREM", LISTENER_KEY, sessionId],
      ["ZREMRANGEBYSCORE", LISTENER_KEY, "-inf", nowMs],
      ["ZCARD", LISTENER_KEY],
    ]);
    const rawCount = results[2]?.result;
    const count = typeof rawCount === "number" ? rawCount : Number(rawCount);
    return {
      supported: true,
      count: Number.isFinite(count) ? count : 0,
    };
  }

  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? "development";
  if (nodeEnv === "production") {
    return { supported: false, count: null };
  }

  localSessions.delete(sessionId);
  pruneLocalSessions(nowMs);
  return { supported: true, count: localSessions.size };
}

/**
 * Read current active listener count without adding a session.
 */
export async function getActiveListenerCount(options?: {
  nowMs?: number;
  nodeEnv?: string;
}): Promise<ListenerCountResult> {
  const nowMs = options?.nowMs ?? Date.now();
  const upstash = getUpstashConfig();

  if (upstash) {
    const results = await runUpstashPipeline(upstash.url, upstash.token, [
      ["ZREMRANGEBYSCORE", LISTENER_KEY, "-inf", nowMs],
      ["ZCARD", LISTENER_KEY],
    ]);
    const rawCount = results[1]?.result;
    const count = typeof rawCount === "number" ? rawCount : Number(rawCount);
    return {
      supported: true,
      count: Number.isFinite(count) ? count : 0,
    };
  }

  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? "development";
  if (nodeEnv === "production") {
    return { supported: false, count: null };
  }

  pruneLocalSessions(nowMs);
  return { supported: true, count: localSessions.size };
}

export function clearLocalListenersForTest(): void {
  localSessions.clear();
}
