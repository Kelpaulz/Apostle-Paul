"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  FileUp,
  Folder,
  KeyRound,
  Languages,
  ListPlus,
  Loader2,
  Play,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { BIBLE_PASSAGES_PRESETS } from "@/data/bibles";
import {
  buildBibleSlides,
  buildPassageConfigFromEntries,
  CANONICAL_BOOKS,
  ensureBundledBibleLoaded,
  getAllBibleVersions,
  getAvailableBooksForVersion,
  getChaptersForBook,
  getVerseNumbersForChapter,
  getVersesForPassage,
  getVersionMeta,
  isFullBibleLoaded,
  parseBibleDatasetFile,
  parseBibleReference,
  registerCustomBibles,
  searchBibleVerses,
} from "@/lib/bible";
import {
  discoverAmplifiedBible,
  fetchOnlineBibleVerses,
  isApiBackedVersion,
  loadBibleApiKeys,
  saveBibleApiKeys,
  type BibleApiKeysConfig,
} from "@/lib/bibleApiClient";
import {
  loadCustomBiblesFromIdb,
  saveCustomBiblesToIdb,
} from "@/lib/mediaStorage";
import type { FolderOption } from "@/lib/serviceTree";
import type {
  BiblePassageConfig,
  BibleVerseEntry,
  BibleVersionId,
  CustomBibleDataset,
} from "@/types/presenter";
import { AddToFolderButton } from "./AddToFolderButton";
import { SectionCard } from "./SectionCard";

interface BiblePanelProps {
  onProjectNow: (passage: BiblePassageConfig) => void;
  onAddToService: (passage: BiblePassageConfig, folderId: string | null) => void;
  folders: FolderOption[];
  targetFolderId: string | null;
  onChangeTargetFolder: (folderId: string | null) => void;
  hiddenSections: Record<string, boolean>;
  onToggleSection: (key: string) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

const BUILTIN_VERSION_BADGE_COLORS: Record<string, string> = {
  KJV: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
  LSG1910:
    "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
  ESV: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
  AMP: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
  WEB: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
  ASV: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
  RVR1909:
    "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
};

function getVersionBadgeClass(versionId: string): string {
  return (
    BUILTIN_VERSION_BADGE_COLORS[versionId] ??
    "bg-slate-100 text-slate-800 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700"
  );
}

export function BiblePanel({
  onProjectNow,
  onAddToService,
  folders,
  targetFolderId,
  onChangeTargetFolder,
  hiddenSections,
  onToggleSection,
  inputRef,
}: BiblePanelProps) {
  const importRef = useRef<HTMLInputElement>(null);
  const [customBibles, setCustomBibles] = useState<CustomBibleDataset[]>([]);
  const [bundleRev, setBundleRev] = useState(0);
  const [query, setQuery] = useState("John 3:16-18");
  const [versionId, setVersionId] = useState<BibleVersionId>("KJV");
  const [parallelVersionId, setParallelVersionId] =
    useState<BibleVersionId | null>(null);
  const [secondaryLayout, setSecondaryLayout] = useState<"stacked" | "side-by-side">("stacked");
  const [linesPerSlide, setLinesPerSlide] = useState<2 | 4 | 6 | undefined>(undefined);
  const [versesPerSlide, setVersesPerSlide] = useState<1 | 2 | 3>(2);
  const [importError, setImportError] = useState<string | null>(null);

  // Live API states (for copyrighted ESV / Amplified)
  const [apiKeys, setApiKeys] = useState<BibleApiKeysConfig>(() =>
    loadBibleApiKeys()
  );
  const [showApiSettings, setShowApiSettings] = useState(false);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiVerses, setApiVerses] = useState<BibleVerseEntry[]>([]);
  const [apiCopyright, setApiCopyright] = useState<string | undefined>();
  const [apiParallelVerses, setApiParallelVerses] = useState<BibleVerseEntry[]>(
    []
  );
  const [discoverMsg, setDiscoverMsg] = useState<string | null>(null);

  useEffect(() => {
    void loadCustomBiblesFromIdb().then((datasets) => {
      if (datasets.length > 0) {
        registerCustomBibles(datasets);
        setCustomBibles(datasets);
      }
    });

    void Promise.all([
      ensureBundledBibleLoaded("KJV"),
      ensureBundledBibleLoaded("LSG1910"),
    ]).then((loadedFlags) => {
      if (loadedFlags.some(Boolean)) {
        setBundleRev((r) => r + 1);
      }
    });
  }, []);

  useEffect(() => {
    if (versionId === "KJV" || versionId === "LSG1910") {
      void ensureBundledBibleLoaded(versionId).then((loaded) => {
        if (loaded) setBundleRev((r) => r + 1);
      });
    }
    if (parallelVersionId === "KJV" || parallelVersionId === "LSG1910") {
      void ensureBundledBibleLoaded(parallelVersionId).then((loaded) => {
        if (loaded) setBundleRev((r) => r + 1);
      });
    }
  }, [versionId, parallelVersionId]);

  const allVersions = useMemo(() => {
    registerCustomBibles(customBibles);
    return getAllBibleVersions();
  }, [customBibles]);

  const activeMeta = useMemo(() => {
    void bundleRev;
    return getVersionMeta(versionId);
  }, [versionId, bundleRev, customBibles]);

  const isPrimaryApi = isApiBackedVersion(versionId);
  const isParallelApi = Boolean(
    parallelVersionId && isApiBackedVersion(parallelVersionId)
  );

  // Use loaded KJV structure to power 66-book chapter/verse counts even on API versions
  const structureSourceVersion = isPrimaryApi ? "KJV" : versionId;

  const availableBooks = useMemo(() => {
    void bundleRev;
    const books = getAvailableBooksForVersion(structureSourceVersion);
    return books.length > 0 ? books : [...CANONICAL_BOOKS];
  }, [structureSourceVersion, bundleRev, customBibles]);

  const parsedRef = useMemo(
    () => parseBibleReference(query, versionId),
    [query, versionId, customBibles, bundleRev]
  );

  const selectedBook = parsedRef?.book ?? availableBooks[0] ?? "John";
  const chaptersForSelected = useMemo(() => {
    void bundleRev;
    const chaps = getChaptersForBook(structureSourceVersion, selectedBook);
    if (chaps.length > 0) return chaps;
    return parsedRef?.chapter ? [parsedRef.chapter] : [1];
  }, [structureSourceVersion, selectedBook, parsedRef?.chapter, bundleRev, customBibles]);

  const selectedChapter =
    parsedRef?.chapter && chaptersForSelected.includes(parsedRef.chapter)
      ? parsedRef.chapter
      : (chaptersForSelected[0] ?? 1);

  const verseNums = useMemo(() => {
    void bundleRev;
    return getVerseNumbersForChapter(
      structureSourceVersion,
      selectedBook,
      selectedChapter
    );
  }, [structureSourceVersion, selectedBook, selectedChapter, bundleRev, customBibles]);

  const isReferenceQuery = Boolean(parsedRef);

  // Trigger live fetch whenever query/version/parallel uses ESV or AMP
  const runOnlineLookup = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setApiVerses([]);
      setApiParallelVerses([]);
      return;
    }

    if (!isPrimaryApi && !isParallelApi) {
      setApiError(null);
      return;
    }

    setApiLoading(true);
    setApiError(null);

    try {
      const mode: "passage" | "search" = parsedRef ? "passage" : "search";
      if (isPrimaryApi) {
        const res = await fetchOnlineBibleVerses({
          versionId,
          query: trimmed,
          mode,
          keys: apiKeys,
        });
        setApiVerses(res.verses);
        setApiCopyright(res.copyright);
      } else {
        setApiVerses([]);
        setApiCopyright(undefined);
      }

      if (isParallelApi && parallelVersionId && parsedRef) {
        const parallelRef = `${parsedRef.book} ${parsedRef.chapter}${
          parsedRef.startVerse !== undefined
            ? `:${parsedRef.startVerse}${
                parsedRef.endVerse && parsedRef.endVerse > parsedRef.startVerse
                  ? `-${parsedRef.endVerse}`
                  : ""
              }`
            : ""
        }`;
        const pRes = await fetchOnlineBibleVerses({
          versionId: parallelVersionId,
          query: parallelRef,
          mode: "passage",
          keys: apiKeys,
        });
        setApiParallelVerses(pRes.verses);
      } else {
        setApiParallelVerses([]);
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Live API request failed.");
      if (isPrimaryApi) setApiVerses([]);
      if (isParallelApi) setApiParallelVerses([]);
    } finally {
      setApiLoading(false);
    }
  }, [
    query,
    versionId,
    parallelVersionId,
    isPrimaryApi,
    isParallelApi,
    parsedRef,
    apiKeys,
  ]);

  useEffect(() => {
    if (!isPrimaryApi && !isParallelApi) {
      setApiError(null);
      setApiLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      void runOnlineLookup();
    }, 340);
    return () => clearTimeout(timer);
  }, [isPrimaryApi, isParallelApi, runOnlineLookup]);

  const localMatchedVerses = useMemo(() => {
    void bundleRev;
    if (isPrimaryApi) return [];
    return searchBibleVerses(versionId, query);
  }, [isPrimaryApi, versionId, query, bundleRev, customBibles]);

  const matchedVerses = isPrimaryApi ? apiVerses : localMatchedVerses;

  const activePassage = useMemo(() => {
    if (matchedVerses.length === 0) return null;
    const baseEntries = isReferenceQuery ? matchedVerses : [matchedVerses[0]];
    const parallelCached =
      isParallelApi && apiParallelVerses.length > 0
        ? apiParallelVerses
        : undefined;

    const cfg = buildPassageConfigFromEntries(
      baseEntries,
      versionId,
      parallelVersionId,
      versesPerSlide,
      {
        cachedVerses: isPrimaryApi ? baseEntries : undefined,
        cachedParallelVerses: parallelCached,
        cachedFooter: apiCopyright,
      }
    );
    return cfg
      ? {
          ...cfg,
          secondaryLayout,
          linesPerSlide,
        }
      : null;
  }, [
    matchedVerses,
    isReferenceQuery,
    versionId,
    parallelVersionId,
    secondaryLayout,
    linesPerSlide,
    versesPerSlide,
    isPrimaryApi,
    isParallelApi,
    apiParallelVerses,
    apiCopyright,
  ]);

  const previewSlides = useMemo(() => {
    void bundleRev;
    if (!activePassage) return [];
    return buildBibleSlides(activePassage, "bible-preview", null, true);
  }, [activePassage, bundleRev]);

  const handleImportBibleFile = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const dataset = parseBibleDatasetFile(text, file.name);
      const nextList = [
        ...customBibles.filter((b) => b.meta.id !== dataset.meta.id),
        dataset,
      ];
      registerCustomBibles(nextList);
      setCustomBibles(nextList);
      await saveCustomBiblesToIdb(nextList);
      setVersionId(dataset.meta.id);
      const firstBook = dataset.verses[0]?.book;
      const firstChap = dataset.verses[0]?.chapter;
      if (firstBook && firstChap) {
        setQuery(`${firstBook} ${firstChap}`);
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Could not import Bible file."
      );
    }
  };

  const handleRemoveCustomBible = async (id: string) => {
    const nextList = customBibles.filter((b) => b.meta.id !== id);
    registerCustomBibles(nextList);
    setCustomBibles(nextList);
    await saveCustomBiblesToIdb(nextList);
    if (versionId === id) setVersionId("KJV");
    if (parallelVersionId === id) setParallelVersionId(null);
  };

  const handleUpdateApiKey = (patch: Partial<BibleApiKeysConfig>) => {
    const next = { ...apiKeys, ...patch };
    setApiKeys(next);
    saveBibleApiKeys(next);
  };

  const handleAutoDetectAmp = async () => {
    setDiscoverMsg(null);
    setApiError(null);
    try {
      const res = await discoverAmplifiedBible(apiKeys.apiBibleKey);
      if (res.recommendedId) {
        handleUpdateApiKey({ ampBibleId: res.recommendedId });
        setDiscoverMsg(
          `Found "${res.amplified[0]?.name ?? "Amplified Bible"}" (${res.recommendedId})`
        );
      } else {
        setDiscoverMsg(
          `Connected to API.Bible (${res.totalCount} English Bibles found), but Amplified (AMP) is not enabled on this starter key yet—enable AMP in your api.bible dashboard.`
        );
      }
    } catch (err) {
      setDiscoverMsg(
        err instanceof Error ? err.message : "Could not contact API.Bible."
      );
    }
  };

  const applyBookChapterSelect = (
    book: string,
    chapter?: number,
    startVerse?: number
  ) => {
    const chaps = getChaptersForBook(structureSourceVersion, book);
    const targetChap = chapter ?? chaps[0] ?? 1;
    const nums = getVerseNumbersForChapter(
      structureSourceVersion,
      book,
      targetChap
    );
    const firstV = startVerse ?? nums[0] ?? 1;
    const endIdx = Math.min(nums.length - 1, firstV === 1 ? 5 : 5);
    const lastV =
      nums.length > 0
        ? startVerse
          ? startVerse
          : nums[Math.min(nums.length - 1, 7)]
        : 6;
    if (startVerse) {
      setQuery(`${book} ${targetChap}:${startVerse}`);
    } else if (lastV > firstV && endIdx >= 0) {
      setQuery(`${book} ${targetChap}:${firstV}-${lastV}`);
    } else {
      setQuery(`${book} ${targetChap}`);
    }
  };

  const kjvFull = isFullBibleLoaded("KJV");
  const lsgFull = isFullBibleLoaded("LSG1910");

  return (
    <div className="space-y-4">
      <SectionCard
        sectionKey="bible.search"
        title="Scripture Search & Translation"
        icon={<BookOpen className="w-4 h-4 text-current" />}
        badge={
          <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700 text-[11px] font-medium whitespace-nowrap">
            {activeMeta.id === "KJV" && kjvFull
              ? "KJV · Full 66 Books Offline"
              : activeMeta.id === "LSG1910" && lsgFull
                ? "French LSG · Full 66 Books Offline"
                : isPrimaryApi
                  ? `${activeMeta.name} · Online API`
                  : `${allVersions.length} Versions`}
          </span>
        }
        headerActions={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowApiSettings((v) => !v)}
              title="Configure free ESV API & API.Bible (Amplified) keys"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                showApiSettings || apiKeys.esvApiKey || apiKeys.apiBibleKey
                  ? "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/35"
                  : "bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              ESV / AMP Keys
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              title="Import full 66-book Bible JSON, OSIS XML, or Book|Chapter|Verse|Text file"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200"
            >
              <FileUp className="w-3.5 h-3.5 text-current" />
              Import File
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json,.xml,.osis,.txt,.tsv,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportBibleFile(f);
                e.target.value = "";
              }}
            />
          </div>
        }
        isHidden={Boolean(hiddenSections["bible.search"])}
        onToggleHidden={onToggleSection}
      >
        {importError && (
          <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 text-xs text-rose-700 dark:text-rose-200">
            {importError}
          </div>
        )}

        {showApiSettings && (
          <div className="rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/60 dark:bg-neutral-950 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  Free Non-Commercial Bible API Credentials (ESV &amp; Amplified)
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-neutral-400 mt-0.5">
                  ESV (Crossway) and Amplified (Lockman) are copyrighted and cannot be bundled offline without a license, but both provide free non-commercial church APIs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runOnlineLookup()}
                className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Test Lookup
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-neutral-300">
                  <span>ESV API Key (api.esv.org)</span>
                  <a
                    href="https://api.esv.org/v3/docs/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 dark:text-sky-400 hover:underline font-medium"
                  >
                    Get Free ESV Key ↗
                  </a>
                </label>
                <input
                  type="password"
                  value={apiKeys.esvApiKey}
                  onChange={(e) =>
                    handleUpdateApiKey({ esvApiKey: e.target.value })
                  }
                  placeholder="Paste Crossway ESV Token..."
                  className="w-full rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-neutral-300">
                  <span>API.Bible Key + Amplified ID (scripture.api.bible)</span>
                  <a
                    href="https://scripture.api.bible/signup"
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 dark:text-sky-400 hover:underline font-medium"
                  >
                    Get Free API.Bible Key ↗
                  </a>
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="password"
                    value={apiKeys.apiBibleKey}
                    onChange={(e) =>
                      handleUpdateApiKey({ apiBibleKey: e.target.value })
                    }
                    placeholder="Paste API.Bible key..."
                    className="flex-1 min-w-0 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                  />
                  <input
                    type="text"
                    value={apiKeys.ampBibleId}
                    onChange={(e) =>
                      handleUpdateApiKey({ ampBibleId: e.target.value })
                    }
                    placeholder="AMP Bible ID"
                    className="w-32 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                  />
                  <button
                    type="button"
                    disabled={!apiKeys.apiBibleKey.trim()}
                    onClick={() => void handleAutoDetectAmp()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-neutral-950 text-[11px] font-semibold disabled:opacity-40 shrink-0"
                  >
                    <Sparkles className="w-3 h-3" />
                    Find AMP
                  </button>
                </div>
                {discoverMsg && (
                  <p className="text-[11px] text-sky-700 dark:text-sky-300">
                    {discoverMsg}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="relative lg:col-span-6">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (isPrimaryApi || isParallelApi)) {
                  void runOnlineLookup();
                }
              }}
              placeholder='Search reference (e.g. "John 3:16-18", "Jean 3:16", "Ps 23") or keyword...'
              className="w-full rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 lg:col-span-6">
            <select
              value={selectedBook}
              onChange={(e) => applyBookChapterSelect(e.target.value)}
              aria-label="Browse Book"
              className="rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            >
              {availableBooks.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <select
              value={selectedChapter}
              onChange={(e) =>
                applyBookChapterSelect(selectedBook, Number(e.target.value))
              }
              aria-label="Browse Chapter"
              className="rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            >
              {chaptersForSelected.map((c) => (
                <option key={c} value={c}>
                  Ch. {c}
                </option>
              ))}
            </select>
            <select
              value={parsedRef?.startVerse ?? ""}
              onChange={(e) =>
                applyBookChapterSelect(
                  selectedBook,
                  selectedChapter,
                  e.target.value ? Number(e.target.value) : undefined
                )
              }
              aria-label="Browse Starting Verse"
              className="rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            >
              <option value="">First Verses</option>
              {verseNums.map((v) => (
                <option key={v} value={v}>
                  Verse {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-neutral-400 mb-1.5">
              Bible Version
            </div>
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
              {allVersions.map((ver) => {
                const active = versionId === ver.id;
                return (
                  <div
                    key={ver.id}
                    className="inline-flex items-center flex-1 min-w-[66px]"
                  >
                    <button
                      type="button"
                      onClick={() => setVersionId(ver.id)}
                      title={`${ver.fullName} — ${ver.description}`}
                      className={`w-full py-1.5 px-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                        active
                          ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                          : "text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
                      }`}
                    >
                      {ver.name}
                    </button>
                    {ver.isCustom && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveCustomBible(ver.id)}
                        title={`Remove imported ${ver.name}`}
                        className="p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-neutral-400 mb-1.5">
                <Languages className="w-3.5 h-3.5 text-current" />
                Secondary Translation
              </label>
              <select
                value={parallelVersionId ?? ""}
                onChange={(e) => setParallelVersionId(e.target.value || null)}
                className="w-full rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              >
                <option value="">Single Version</option>
                {allVersions
                  .filter((v) => v.id !== versionId)
                  .map((ver) => (
                    <option key={ver.id} value={ver.id}>
                      + {ver.name} ({String(ver.language).toUpperCase()})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-neutral-400 mb-1.5">
                Bilingual Layout
              </div>
              <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                {(
                  [
                    { id: "stacked", label: "Stacked" },
                    { id: "side-by-side", label: "Split" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!parallelVersionId}
                    onClick={() => setSecondaryLayout(opt.id)}
                    className={`py-1 rounded-lg text-xs font-semibold transition disabled:opacity-40 ${
                      secondaryLayout === opt.id && parallelVersionId
                        ? "bg-white text-slate-900 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-neutral-400 mb-1.5">
                Verses per Slide
              </div>
              <div className="grid grid-cols-3 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={Boolean(parallelVersionId)}
                    onClick={() => setVersesPerSlide(n)}
                    className={`py-1 rounded-lg text-xs font-semibold transition disabled:opacity-40 ${
                      versesPerSlide === n && !parallelVersionId
                        ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-neutral-400 mb-1.5">
                Lines per Slide
              </div>
              <div className="grid grid-cols-4 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                {([undefined, 2, 4, 6] as const).map((n) => (
                  <button
                    key={n ?? "auto"}
                    type="button"
                    disabled={Boolean(parallelVersionId)}
                    onClick={() => setLinesPerSlide(n)}
                    className={`py-1 rounded-lg text-[11px] font-semibold transition disabled:opacity-40 ${
                      linesPerSlide === n && !parallelVersionId
                        ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    {n ?? "Auto"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {BIBLE_PASSAGES_PRESETS.map((preset) => (
            <button
              key={preset.query}
              type="button"
              onClick={() => setQuery(preset.query)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                query.toLowerCase() === preset.query.toLowerCase()
                  ? "bg-sky-100 text-sky-800 border-sky-300 dark:bg-neutral-800 dark:text-white dark:border-white"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300 dark:bg-neutral-950 dark:text-neutral-400 dark:border-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        sectionKey="bible.results"
        title={
          activePassage && isReferenceQuery
            ? `Passage Preview: ${activePassage.reference}`
            : "Search Results"
        }
        isHidden={Boolean(hiddenSections["bible.results"])}
        onToggleHidden={onToggleSection}
        headerActions={
          activePassage && isReferenceQuery ? (
            <div className="flex flex-wrap items-center gap-2">
              {folders.length > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 rounded-lg px-2.5 py-1.5">
                  <Folder className="w-3.5 h-3.5 text-current" />
                  <select
                    value={targetFolderId ?? ""}
                    onChange={(e) =>
                      onChangeTargetFolder(e.target.value || null)
                    }
                    aria-label="Target Folder"
                    className="bg-transparent text-xs font-medium text-slate-800 dark:text-white focus:outline-none"
                  >
                    {folders.map((f) => (
                      <option
                        key={f.id}
                        value={f.id}
                        className="bg-white dark:bg-neutral-900"
                      >
                        {"— ".repeat(f.depth)}
                        {f.name}
                      </option>
                    ))}
                    <option value="" className="bg-white dark:bg-neutral-900">
                      Service Root
                    </option>
                  </select>
                </label>
              )}
              <AddToFolderButton
                folders={folders}
                selectedFolderId={targetFolderId}
                onSelectFolder={(folderId) => {
                  onChangeTargetFolder(folderId);
                  onAddToService(activePassage, folderId);
                }}
              />
              <button
                type="button"
                onClick={() => onProjectNow(activePassage)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
              >
                <Play className="w-3.5 h-3.5" />
                Project Live Now
              </button>
            </div>
          ) : null
        }
      >
        {apiLoading ? (
          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 p-8 flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-neutral-300">
            <Loader2 className="w-4 h-4 animate-spin text-current" />
            Fetching {activeMeta.fullName}...
          </div>
        ) : apiError ? (
          <div className="rounded-xl border border-dashed border-amber-300 dark:border-amber-500/40 bg-amber-50/60 dark:bg-amber-500/10 p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              {apiError}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowApiSettings(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Configure {activeMeta.name} API Key
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 text-slate-800 dark:text-neutral-200 text-xs font-medium"
              >
                <FileUp className="w-3.5 h-3.5" />
                Or Import Authorized Offline File
              </button>
            </div>
          </div>
        ) : matchedVerses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-neutral-800 p-8 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-neutral-300">
              No verses matched &ldquo;{query}&rdquo; in {activeMeta.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-md mx-auto">
              Full 66-book lookup is ready offline in <strong>KJV</strong> and{" "}
              <strong>French (LSG 1910)</strong>. You can also browse with the Book / Chapter dropdowns above or click <strong>Import File</strong> to add more offline translations.
            </p>
          </div>
        ) : !isReferenceQuery ? (
          <div className="space-y-3">
            <div className="text-xs text-slate-500 dark:text-neutral-400">
              Keyword matches in{" "}
              <span
                className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getVersionBadgeClass(versionId)}`}
              >
                {activeMeta.name}
              </span>
            </div>
            <div className="space-y-2.5">
              {matchedVerses.map((v) => {
                const refStr = `${v.book} ${v.chapter}:${v.verse}`;
                return (
                  <div
                    key={`${v.book}-${v.chapter}-${v.verse}`}
                    className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-neutral-950 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-sky-700 dark:text-sky-300 mb-1">
                        {refStr} · {activeMeta.name}
                      </div>
                      <p className="text-sm text-slate-800 dark:text-neutral-200 leading-relaxed">
                        {v.text}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const cfg = buildPassageConfigFromEntries(
                            [v],
                            versionId,
                            parallelVersionId,
                            versesPerSlide,
                            {
                              cachedVerses: isPrimaryApi ? [v] : undefined,
                              cachedFooter: apiCopyright,
                            }
                          );
                          if (cfg) onProjectNow(cfg);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                      >
                        <Play className="w-3 h-3" />
                        Project
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuery(refStr)}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 text-xs font-medium"
                      >
                        Select
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          activePassage && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getVersionBadgeClass(activePassage.versionId)}`}
                >
                  {activeMeta.name}
                </span>
                {activePassage.parallelVersionId && (
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getVersionBadgeClass(activePassage.parallelVersionId)}`}
                  >
                    + {getVersionMeta(activePassage.parallelVersionId).name}
                  </span>
                )}
                <span className="text-xs text-slate-500 dark:text-neutral-400">
                  · {previewSlides.length} slide
                  {previewSlides.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {previewSlides.map((slide, idx) => (
                  <div
                    key={slide.id}
                    className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300 font-semibold">
                        Slide {idx + 1} · {slide.reference}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 dark:text-neutral-100 whitespace-pre-line leading-relaxed">
                      {slide.text}
                    </p>
                    {slide.secondaryText && (
                      <div className="pt-2 border-t border-slate-200 dark:border-neutral-800">
                        <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 text-[10px] font-semibold uppercase tracking-wider mb-1">
                          {slide.secondaryLabel}
                        </span>
                        <p className="text-xs text-slate-600 dark:text-neutral-300 whitespace-pre-line leading-relaxed">
                          {slide.secondaryText}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        )}
      </SectionCard>
    </div>
  );
}
