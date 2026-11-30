import { NextResponse } from "next/server";
import {
  getActiveListenerCount,
  isValidSessionId,
  recordListenerHeartbeat,
  removeListenerSession,
} from "../../../lib/listeners.ts";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

export async function GET() {
  try {
    const result = await getActiveListenerCount();
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { supported: false, count: null },
      { headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      sessionId?: unknown;
      action?: unknown;
    };

    if (!isValidSessionId(body?.sessionId)) {
      return NextResponse.json(
        { error: "Invalid sessionId" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result =
      body.action === "leave"
        ? await removeListenerSession(body.sessionId)
        : await recordListenerHeartbeat(body.sessionId);

    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { supported: false, count: null },
      { headers: NO_STORE_HEADERS }
    );
  }
}
