import type { CustomBibleDataset } from "@/types/presenter";

const DB_NAME = "apostle-paul-db";
const DB_VERSION = 1;
const MEDIA_STORE = "media";
const KV_STORE = "kv";
const IDB_PREFIX = "idb://";

interface StoredMediaRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  name?: string;
  createdAt: number;
}

const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDbAssetUrl(url?: string | null): url is string {
  return Boolean(url && url.startsWith(IDB_PREFIX));
}

function getAssetIdFromUrl(url: string): string {
  return url.slice(IDB_PREFIX.length);
}

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable"));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        db.createObjectStore(MEDIA_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(KV_STORE)) {
        db.createObjectStore(KV_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error("Failed to open IndexedDB"));
    };
  });
  return dbPromise;
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:([^;]+)/i);
    const mimeType = mimeMatch?.[1] ?? "application/octet-stream";

    if (/;base64/i.test(header)) {
      const binary = atob(body);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mimeType });
    }
    return new Blob([decodeURIComponent(body)], { type: mimeType });
  } catch {
    return null;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function putMediaRecord(record: StoredMediaRecord): Promise<string> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, "readwrite");
    tx.objectStore(MEDIA_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed saving media asset"));
  });
  const refUrl = `${IDB_PREFIX}${record.id}`;
  const objUrl = URL.createObjectURL(record.blob);
  objectUrlCache.set(refUrl, objUrl);
  return refUrl;
}

export async function saveMediaBlob(
  blob: Blob,
  name?: string,
  preferredId?: string
): Promise<string> {
  const id =
    preferredId ||
    `media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    return await putMediaRecord({
      id,
      blob,
      mimeType: blob.type || "application/octet-stream",
      name,
      createdAt: Date.now(),
    });
  } catch {
    return blobToDataUrl(blob);
  }
}

export async function saveMediaFile(file: File): Promise<string> {
  return saveMediaBlob(file, file.name);
}

export async function saveMediaDataUrl(
  dataUrl: string,
  name?: string
): Promise<string> {
  if (!dataUrl.startsWith("data:")) return dataUrl;
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return dataUrl;
  return saveMediaBlob(blob, name);
}

export async function resolveMediaUrl(
  url?: string | null
): Promise<string | undefined> {
  if (!url) return undefined;
  if (!isIndexedDbAssetUrl(url)) return url;

  const cached = objectUrlCache.get(url);
  if (cached) return cached;

  try {
    const db = await openDb();
    const id = getAssetIdFromUrl(url);
    const record = await new Promise<StoredMediaRecord | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, "readonly");
        const req = tx.objectStore(MEDIA_STORE).get(id);
        req.onsuccess = () =>
          resolve(req.result as StoredMediaRecord | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    if (!record?.blob) return undefined;
    const objUrl = URL.createObjectURL(record.blob);
    objectUrlCache.set(url, objUrl);
    return objUrl;
  } catch {
    return undefined;
  }
}

export async function saveKvItem<T>(key: string, value: T): Promise<boolean> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(KV_STORE, "readwrite");
      tx.objectStore(KV_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function loadKvItem<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(KV_STORE, "readonly");
      const req = tx.objectStore(KV_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

const CUSTOM_BIBLES_KV_KEY = "custom-bibles:v1";

export async function saveCustomBiblesToIdb(
  bibles: CustomBibleDataset[]
): Promise<boolean> {
  return saveKvItem(CUSTOM_BIBLES_KV_KEY, bibles);
}

export async function loadCustomBiblesFromIdb(): Promise<CustomBibleDataset[]> {
  const res = await loadKvItem<CustomBibleDataset[]>(CUSTOM_BIBLES_KV_KEY);
  return Array.isArray(res) ? res : [];
}

export async function exportMediaRecordsAsDataUrls(
  urls: string[]
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const unique = Array.from(new Set(urls.filter(isIndexedDbAssetUrl)));
  if (unique.length === 0) return out;

  try {
    const db = await openDb();
    for (const refUrl of unique) {
      const id = getAssetIdFromUrl(refUrl);
      const record = await new Promise<StoredMediaRecord | undefined>(
        (resolve, reject) => {
          const tx = db.transaction(MEDIA_STORE, "readonly");
          const req = tx.objectStore(MEDIA_STORE).get(id);
          req.onsuccess = () =>
            resolve(req.result as StoredMediaRecord | undefined);
          req.onerror = () => reject(req.error);
        }
      );
      if (record?.blob) {
        out[refUrl] = await blobToDataUrl(record.blob);
      }
    }
  } catch {
    // Best-effort asset export
  }
  return out;
}

export async function restoreMediaDataUrlsToIdb(
  mediaMap: Record<string, string>
): Promise<void> {
  const entries = Object.entries(mediaMap);
  for (const [refUrl, dataUrl] of entries) {
    if (!isIndexedDbAssetUrl(refUrl) || !dataUrl.startsWith("data:")) continue;
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) continue;
    const id = getAssetIdFromUrl(refUrl);
    try {
      await saveMediaBlob(blob, id, id);
    } catch {
      // Ignore single asset restore error
    }
  }
}
