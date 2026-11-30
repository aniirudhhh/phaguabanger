import assert from "node:assert/strict";
import test from "node:test";
import {
  clearLocalListenersForTest,
  getActiveListenerCount,
  isValidSessionId,
  LISTENER_TTL_MS,
  recordListenerHeartbeat,
  removeListenerSession,
} from "../src/lib/listeners.ts";

test("isValidSessionId validates safe session IDs", () => {
  assert.equal(isValidSessionId("abc12345-xyz"), true);
  assert.equal(isValidSessionId("short"), false);
  assert.equal(isValidSessionId("bad id with spaces"), false);
  assert.equal(isValidSessionId(null), false);
});

test("local listener store counts active sessions and expires stale ones", async () => {
  clearLocalListenersForTest();
  const t0 = 1_700_000_000_000;

  const r1 = await recordListenerHeartbeat("session-001", {
    nowMs: t0,
    nodeEnv: "development",
  });
  assert.deepEqual(r1, { supported: true, count: 1 });

  const r2 = await recordListenerHeartbeat("session-002", {
    nowMs: t0 + 5_000,
    nodeEnv: "development",
  });
  assert.deepEqual(r2, { supported: true, count: 2 });

  // session-001 expires after LISTENER_TTL_MS
  const r3 = await getActiveListenerCount({
    nowMs: t0 + LISTENER_TTL_MS + 1000,
    nodeEnv: "development",
  });
  assert.deepEqual(r3, { supported: true, count: 1 });

  const r4 = await removeListenerSession("session-002", {
    nowMs: t0 + LISTENER_TTL_MS + 1000,
    nodeEnv: "development",
  });
  assert.deepEqual(r4, { supported: true, count: 0 });
});

test("production without Upstash Redis returns supported=false honestly", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;

  try {
    const res = await recordListenerHeartbeat("session-001", {
      nodeEnv: "production",
    });
    assert.deepEqual(res, { supported: false, count: null });
  } finally {
    if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
  }
});

test("strips accidental surrounding quotes from Upstash REST env values", async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const prevFetch = globalThis.fetch;

  let capturedUrl = "";
  let capturedAuth = "";
  process.env.UPSTASH_REDIS_REST_URL = '"https://example.upstash.io/"';
  process.env.UPSTASH_REDIS_REST_TOKEN = '"secret-token"';
  globalThis.fetch = (async (input, init) => {
    capturedUrl = String(input);
    const headers = new Headers(init?.headers);
    capturedAuth = headers.get("authorization") ?? "";
    return new Response(
      JSON.stringify([{ result: 1 }, { result: 0 }, { result: 3 }]),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }) as typeof fetch;

  try {
    const res = await recordListenerHeartbeat("session-001", {
      nodeEnv: "production",
    });
    assert.equal(capturedUrl, "https://example.upstash.io/pipeline");
    assert.equal(capturedAuth, "Bearer secret-token");
    assert.deepEqual(res, { supported: true, count: 3 });
  } finally {
    globalThis.fetch = prevFetch;
    if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    else delete process.env.UPSTASH_REDIS_REST_URL;
    if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    else delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }
});
