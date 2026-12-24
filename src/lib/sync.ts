import { INITIAL_SERVICES } from "@/data/services";
import { INITIAL_SONGS } from "@/data/songs";
import { DEFAULT_DISPLAY_SETTINGS } from "@/data/themes";
import { loadKvItem, saveKvItem } from "@/lib/mediaStorage";
import { ensureTreeItems } from "@/lib/serviceTree";
import type {
  DisplaySettings,
  LiveSyncState,
  RemoteCommand,
  ServicePlan,
  Song,
} from "@/types/presenter";

const CHANNEL_NAME = "church-presenter-live-v1";
const LIVE_STATE_STORAGE_KEY = "church-presenter:live-state:v1";
const LEGACY_WORKSPACE_KEY_V1 = "church-presenter:workspace:v1";
const WORKSPACE_STORAGE_KEY = "church-presenter:workspace:v2";
const WORKSPACE_IDB_KEY = "workspace:v2";

let clientInstanceId: string | null = null;
export function getClientWindowId(): string {
  if (!clientInstanceId) {
    clientInstanceId = `win-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
  return clientInstanceId;
}

export interface StoredWorkspace {
  songs: Song[];
  services: ServicePlan[];
  activeServiceId: string;
  display: DisplaySettings;
  stageShowChords: boolean;
  instantLive: boolean;
  updatedAt?: number;
}

export interface SaveWorkspaceResult {
  ok: boolean;
  persistedToIdb: boolean;
  error?: string;
}

function normalizeWorkspace(
  parsed: Partial<StoredWorkspace> | null | undefined,
  defaults: StoredWorkspace
): StoredWorkspace {
  if (!parsed) return defaults;
  return {
    songs:
      Array.isArray(parsed.songs) && parsed.songs.length > 0
        ? parsed.songs
        : defaults.songs,
    services:
      Array.isArray(parsed.services) && parsed.services.length > 0
        ? parsed.services.map((svc) => ({
            ...svc,
            items: ensureTreeItems(svc.items ?? []),
          }))
        : defaults.services,
    activeServiceId: parsed.activeServiceId || defaults.activeServiceId,
    display: {
      ...defaults.display,
      ...(parsed.display ?? {}),
      customThemes: Array.isArray(parsed.display?.customThemes)
        ? parsed.display.customThemes
        : [],
    },
    stageShowChords:
      typeof parsed.stageShowChords === "boolean"
        ? parsed.stageShowChords
        : defaults.stageShowChords,
    instantLive:
      typeof parsed.instantLive === "boolean"
        ? parsed.instantLive
        : defaults.instantLive,
    updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
  };
}

export function getDefaultWorkspace(): StoredWorkspace {
  return {
    songs: INITIAL_SONGS,
    services: INITIAL_SERVICES,
    activeServiceId: INITIAL_SERVICES[0].id,
    display: DEFAULT_DISPLAY_SETTINGS,
    stageShowChords: true,
    instantLive: true,
    updatedAt: 0,
  };
}

export function loadWorkspaceFromStorage(): StoredWorkspace {
  if (typeof window === "undefined") return getDefaultWorkspace();
  const defaults = getDefaultWorkspace();
  try {
    const rawV2 = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<StoredWorkspace>;
      return normalizeWorkspace(parsed, defaults);
    }

    const rawV1 = window.localStorage.getItem(LEGACY_WORKSPACE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as Partial<StoredWorkspace>;
      const migrated: StoredWorkspace = {
        ...defaults,
        songs:
          Array.isArray(parsedV1.songs) && parsedV1.songs.length > 0
            ? parsedV1.songs
            : defaults.songs,
        display: { ...defaults.display, ...(parsedV1.display ?? {}) },
        stageShowChords:
          typeof parsedV1.stageShowChords === "boolean"
            ? parsedV1.stageShowChords
            : defaults.stageShowChords,
        instantLive:
          typeof parsedV1.instantLive === "boolean"
            ? parsedV1.instantLive
            : defaults.instantLive,
      };
      saveWorkspaceToStorage(migrated);
      return migrated;
    }

    return defaults;
  } catch {
    return defaults;
  }
}

export async function loadWorkspaceFromIdb(): Promise<StoredWorkspace | null> {
  if (typeof window === "undefined") return null;
  const defaults = getDefaultWorkspace();
  const idbData = await loadKvItem<Partial<StoredWorkspace>>(WORKSPACE_IDB_KEY);
  if (!idbData) return null;
  return normalizeWorkspace(idbData, defaults);
}

export function saveWorkspaceToStorage(
  workspace: StoredWorkspace
): SaveWorkspaceResult {
  if (typeof window === "undefined") {
    return { ok: true, persistedToIdb: false };
  }
  const stamped: StoredWorkspace = {
    ...workspace,
    updatedAt: workspace.updatedAt ?? Date.now(),
  };

  void saveKvItem(WORKSPACE_IDB_KEY, stamped);

  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(stamped));
    return { ok: true, persistedToIdb: true };
  } catch {
    return {
      ok: false,
      persistedToIdb: true,
      error:
        "LocalStorage quota exceeded; workspace changes are backed up to IndexedDB.",
    };
  }
}

export function resetWorkspaceStorage(): StoredWorkspace {
  const fresh: StoredWorkspace = {
    ...getDefaultWorkspace(),
    updatedAt: Date.now(),
  };
  saveWorkspaceToStorage(fresh);
  return fresh;
}

export function getDefaultLiveSyncState(): LiveSyncState {
  return {
    activeItemId: null,
    activeSlideIndex: 0,
    currentSlide: null,
    nextSlide: null,
    itemSlides: [],
    panicMode: "none",
    display: DEFAULT_DISPLAY_SETTINGS,
    countdown: {
      active: false,
      running: false,
      remainingSeconds: 300,
      totalSeconds: 300,
      label: "Service Starts In",
      showOnProjector: true,
      updatedAt: Date.now(),
    },
    alert: {
      active: false,
      message: "",
      tone: "subtle",
    },
    stageShowChords: true,
    instantLive: true,
    updatedAt: Date.now(),
  };
}

export function loadLiveSyncState(): LiveSyncState {
  if (typeof window === "undefined") return getDefaultLiveSyncState();
  try {
    const raw = window.localStorage.getItem(LIVE_STATE_STORAGE_KEY);
    if (!raw) return getDefaultLiveSyncState();
    const parsed = JSON.parse(raw) as LiveSyncState;
    return {
      ...getDefaultLiveSyncState(),
      ...parsed,
      display: {
        ...DEFAULT_DISPLAY_SETTINGS,
        ...(parsed.display ?? {}),
        customThemes: Array.isArray(parsed.display?.customThemes)
          ? parsed.display.customThemes
          : [],
      },
    };
  } catch {
    return getDefaultLiveSyncState();
  }
}

let lanSyncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingLanPayload: LiveSyncState | null = null;

function flushLanStatePost() {
  const payload = pendingLanPayload;
  pendingLanPayload = null;
  lanSyncTimer = null;
  if (!payload || typeof fetch === "undefined") return;

  // Keep network payload light so mobile remote & LAN stage monitors stay responsive
  const slimPayload: LiveSyncState = {
    ...payload,
    itemSlides: payload.itemSlides.map((s) => ({
      ...s,
      richLayout: undefined,
    })),
  };

  void fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "LIVE_STATE", payload: slimPayload }),
  }).catch(() => {
    // Offline static mode or server unavailable — BroadcastChannel handles local windows
  });
}

export function publishLiveSyncState(
  state: LiveSyncState,
  channel?: BroadcastChannel | null
): void {
  if (typeof window === "undefined") return;
  const enrichedState: LiveSyncState = {
    ...state,
    sourceClientId: state.sourceClientId ?? getClientWindowId(),
  };

  try {
    window.localStorage.setItem(
      LIVE_STATE_STORAGE_KEY,
      JSON.stringify(enrichedState)
    );
  } catch {
    // Fallback to trimmed state without heavy slide layouts if localStorage quota is tight
    try {
      const compact: LiveSyncState = {
        ...enrichedState,
        itemSlides: enrichedState.itemSlides.map((s) => ({
          ...s,
          richLayout: undefined,
        })),
      };
      window.localStorage.setItem(
        LIVE_STATE_STORAGE_KEY,
        JSON.stringify(compact)
      );
    } catch {
      // BroadcastChannel still delivers live frames locally
    }
  }

  if (channel) {
    try {
      channel.postMessage({ type: "LIVE_STATE", payload: enrichedState });
    } catch {
      // Channel might be closed
    }
  }

  pendingLanPayload = enrichedState;
  if (!lanSyncTimer) {
    lanSyncTimer = setTimeout(flushLanStatePost, 110);
  }
}

export function createPresenterChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  return new BroadcastChannel(CHANNEL_NAME);
}

export function subscribeToLiveSyncState(
  onUpdate: (state: LiveSyncState) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  let lastAppliedAt = 0;
  const applyIfNewer = (incoming: LiveSyncState | null | undefined) => {
    if (!incoming) return;
    const ts = incoming.updatedAt || 0;
    if (ts >= lastAppliedAt) {
      lastAppliedAt = ts;
      onUpdate(incoming);
    }
  };

  const initial = loadLiveSyncState();
  lastAppliedAt = initial.updatedAt || 0;
  onUpdate(initial);

  const channel = createPresenterChannel();
  const handleChannelMsg = (event: MessageEvent) => {
    if (event.data?.type === "LIVE_STATE" && event.data.payload) {
      applyIfNewer(event.data.payload as LiveSyncState);
    }
  };

  if (channel) {
    channel.addEventListener("message", handleChannelMsg);
    try {
      channel.postMessage({ type: "REQUEST_SYNC" });
    } catch {
      // Ignore
    }
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === LIVE_STATE_STORAGE_KEY && event.newValue) {
      try {
        applyIfNewer(JSON.parse(event.newValue) as LiveSyncState);
      } catch {
        // Ignore malformed
      }
    }
  };
  window.addEventListener("storage", handleStorage);

  let eventSource: EventSource | null = null;
  if (typeof EventSource !== "undefined") {
    try {
      eventSource = new EventSource("/api/sync");
      eventSource.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            payload?: LiveSyncState;
          };
          if (msg?.type === "LIVE_STATE" && msg.payload) {
            applyIfNewer(msg.payload);
          }
        } catch {
          // Ignore parse issues
        }
      };
    } catch {
      // SSE unavailable in static environments
    }
  }

  return () => {
    if (channel) {
      channel.removeEventListener("message", handleChannelMsg);
      channel.close();
    }
    window.removeEventListener("storage", handleStorage);
    if (eventSource) {
      eventSource.close();
    }
  };
}

export async function sendRemoteCommand(
  cmd: RemoteCommand,
  channel?: BroadcastChannel | null
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  let delivered = false;
  if (channel) {
    try {
      channel.postMessage({ type: "REMOTE_CMD", payload: cmd });
      delivered = true;
    } catch {
      // Ignore closed channel
    }
  }
  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "REMOTE_CMD", payload: cmd }),
    });
    if (res.ok) delivered = true;
  } catch {
    // Offline fallback
  }
  return delivered;
}

export function subscribeToRemoteCommands(
  onCommand: (cmd: RemoteCommand) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const myId = getClientWindowId();
  let lastCmdTs = 0;

  const dispatchIfFresh = (cmd: RemoteCommand | undefined) => {
    if (!cmd || cmd.clientId === myId) return;
    if (cmd.sentAt <= lastCmdTs) return;
    lastCmdTs = cmd.sentAt;
    onCommand(cmd);
  };

  const channel = createPresenterChannel();
  const onChannelMsg = (event: MessageEvent) => {
    if (event.data?.type === "REMOTE_CMD" && event.data.payload) {
      dispatchIfFresh(event.data.payload as RemoteCommand);
    }
  };
  if (channel) {
    channel.addEventListener("message", onChannelMsg);
  }

  let eventSource: EventSource | null = null;
  if (typeof EventSource !== "undefined") {
    try {
      eventSource = new EventSource("/api/sync");
      eventSource.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            payload?: RemoteCommand;
          };
          if (msg?.type === "REMOTE_CMD" && msg.payload) {
            dispatchIfFresh(msg.payload);
          }
        } catch {
          // Ignore malformed event
        }
      };
    } catch {
      // Ignore EventSource failures
    }
  }

  return () => {
    if (channel) {
      channel.removeEventListener("message", onChannelMsg);
      channel.close();
    }
    if (eventSource) {
      eventSource.close();
    }
  };
}

export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
