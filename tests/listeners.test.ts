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
