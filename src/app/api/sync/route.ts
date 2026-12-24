import { NextResponse } from "next/server";
import type { LiveSyncState, RemoteCommand } from "@/types/presenter";

export const dynamic = "force-dynamic";

interface SyncHub {
  latestState: LiveSyncState | null;
  clients: Set<ReadableStreamDefaultController<Uint8Array>>;
}

declare global {
  // eslint-disable-next-line no-var
  var __apostlePaulSyncHub: SyncHub | undefined;
}

function getHub(): SyncHub {
  if (!globalThis.__apostlePaulSyncHub) {
    globalThis.__apostlePaulSyncHub = {
      latestState: null,
      clients: new Set(),
    };
  }
  return globalThis.__apostlePaulSyncHub;
}

const encoder = new TextEncoder();

function broadcastEvent(eventData: unknown) {
  const hub = getHub();
  const frame = encoder.encode(`data: ${JSON.stringify(eventData)}\n\n`);
  for (const controller of Array.from(hub.clients)) {
    try {
      controller.enqueue(frame);
    } catch {
      hub.clients.delete(controller);
    }
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const hub = getHub();

  if (searchParams.get("snapshot") === "1") {
    return NextResponse.json({
      state: hub.latestState,
      clients: hub.clients.size,
    });
  }

  let registeredController: ReadableStreamDefaultController<Uint8Array> | null =
    null;
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      registeredController = controller;
      hub.clients.add(controller);

      if (hub.latestState) {
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: "LIVE_STATE",
                payload: hub.latestState,
              })}\n\n`
            )
          );
        } catch {
          // Client already closed
        }
      }

      keepAliveTimer = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive\n\n`));
        } catch {
          if (keepAliveTimer) clearInterval(keepAliveTimer);
          hub.clients.delete(controller);
        }
      }, 20000);

      request.signal.addEventListener("abort", () => {
        if (keepAliveTimer) clearInterval(keepAliveTimer);
        if (registeredController) {
          hub.clients.delete(registeredController);
        }
        try {
          controller.close();
        } catch {
          // Ignore double close
        }
      });
    },
    cancel() {
      if (keepAliveTimer) clearInterval(keepAliveTimer);
      if (registeredController) {
        hub.clients.delete(registeredController);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as
      | { type: "LIVE_STATE"; payload: LiveSyncState }
      | { type: "REMOTE_CMD"; payload: RemoteCommand };

    const hub = getHub();

    if (body?.type === "LIVE_STATE" && body.payload) {
      hub.latestState = body.payload;
      broadcastEvent({ type: "LIVE_STATE", payload: body.payload });
      return NextResponse.json({ ok: true, clients: hub.clients.size });
    }

    if (body?.type === "REMOTE_CMD" && body.payload) {
      broadcastEvent({ type: "REMOTE_CMD", payload: body.payload });
      return NextResponse.json({ ok: true, clients: hub.clients.size });
    }

    return NextResponse.json(
      { ok: false, error: "Unsupported sync message" },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 }
    );
  }
}
