import type { BibleVerseEntry, BibleVersionId } from "@/types/presenter";

export interface BibleApiKeysConfig {
  esvApiKey: string;
  apiBibleKey: string;
  ampBibleId: string;
}

const BIBLE_API_KEYS_KEY = "apostle-paul:bible-api-keys:v1";

export function loadBibleApiKeys(): BibleApiKeysConfig {
  if (typeof window === "undefined") {
    return { esvApiKey: "", apiBibleKey: "", ampBibleId: "" };
  }
  try {
    const raw = window.localStorage.getItem(BIBLE_API_KEYS_KEY);
    if (!raw) return { esvApiKey: "", apiBibleKey: "", ampBibleId: "" };
    const parsed = JSON.parse(raw) as Partial<BibleApiKeysConfig>;
    return {
      esvApiKey: typeof parsed.esvApiKey === "string" ? parsed.esvApiKey : "",
      apiBibleKey:
        typeof parsed.apiBibleKey === "string" ? parsed.apiBibleKey : "",
      ampBibleId: typeof parsed.ampBibleId === "string" ? parsed.ampBibleId : "",
    };
  } catch {
    return { esvApiKey: "", apiBibleKey: "", ampBibleId: "" };
  }
}

export function saveBibleApiKeys(keys: BibleApiKeysConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BIBLE_API_KEYS_KEY, JSON.stringify(keys));
  } catch {
    // Ignore storage error
  }
}

export function isApiBackedVersion(versionId: BibleVersionId): boolean {
  return versionId === "ESV" || versionId === "AMP";
}

export async function fetchOnlineBibleVerses(params: {
  versionId: BibleVersionId;
  query: string;
  mode: "passage" | "search";
  keys: BibleApiKeysConfig;
}): Promise<{ verses: BibleVerseEntry[]; copyright?: string }> {
  if (params.versionId === "ESV") {
    const res = await fetch("/api/bible/esv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: params.query,
        mode: params.mode,
        apiKey: params.keys.esvApiKey,
      }),
    });
    const data = (await res.json()) as {
      verses?: BibleVerseEntry[];
      copyright?: string;
      needsKey?: boolean;
      error?: string;
    };
    if (!res.ok || data.needsKey || data.error) {
      throw new Error(data.error || `ESV lookup failed (${res.status})`);
    }
    return {
      verses: data.verses ?? [],
      copyright: data.copyright,
    };
  }

  if (params.versionId === "AMP") {
    const res = await fetch("/api/bible/apibible", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: params.mode,
        query: params.query,
        apiKey: params.keys.apiBibleKey,
        bibleId: params.keys.ampBibleId,
      }),
    });
    const data = (await res.json()) as {
      verses?: BibleVerseEntry[];
      copyright?: string;
      needsKey?: boolean;
      error?: string;
    };
    if (!res.ok || data.needsKey || data.error) {
      throw new Error(data.error || `Amplified lookup failed (${res.status})`);
    }
    return {
      verses: data.verses ?? [],
      copyright: data.copyright,
    };
  }

  throw new Error(`Version ${params.versionId} does not use an online API.`);
}

export async function discoverAmplifiedBible(apiBibleKey: string): Promise<{
  recommendedId: string | null;
  amplified: { id: string; abbreviation?: string; name: string }[];
  totalCount: number;
}> {
  const res = await fetch("/api/bible/apibible", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "discover", apiKey: apiBibleKey }),
  });
  const data = (await res.json()) as {
    recommendedId?: string | null;
    amplified?: { id: string; abbreviation?: string; name: string }[];
    totalCount?: number;
    needsKey?: boolean;
    error?: string;
  };
  if (!res.ok || data.needsKey || data.error) {
    throw new Error(data.error || `API.Bible check failed (${res.status})`);
  }
  return {
    recommendedId: data.recommendedId ?? null,
    amplified: data.amplified ?? [],
    totalCount: data.totalCount ?? 0,
  };
}
