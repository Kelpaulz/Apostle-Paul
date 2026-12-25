"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Folder,
  FolderPlus,
  HelpCircle,
  Keyboard,
  Languages,
  Monitor,
  Music,
  Pause,
  Play,
  Plus,
  Presentation,
  Radio,
  RotateCcw,
  Search,
  Settings,
  Sliders,
  SlidersHorizontal,
  Smartphone,
  Tv,
  X,
} from "lucide-react";
import { INITIAL_SERVICES } from "@/data/services";
import { INITIAL_SONGS } from "@/data/songs";
import {
  DEFAULT_DISPLAY_SETTINGS,
  getAllThemes,
  isLiveTheme,
} from "@/data/themes";
import {
  buildBibleSlides,
  ensureBundledBibleLoaded,
  getAllBibleVersions,
  registerCustomBibles,
} from "@/lib/bible";
import {
  fetchOnlineBibleVerses,
  isApiBackedVersion,
  loadBibleApiKeys,
} from "@/lib/bibleApiClient";
import { importDocumentToDeck } from "@/lib/documentImport";
import {
  exportMediaRecordsAsDataUrls,
  isIndexedDbAssetUrl,
  loadCustomBiblesFromIdb,
  restoreMediaDataUrlsToIdb,
} from "@/lib/mediaStorage";
import { transposeSong } from "@/lib/songs";
import {
  ensureTreeItems,
  findNodeWithContext,
  flattenLeafItems,
  insertNodeIntoFolder,
  isFolderNode,
  listFolders,
  moveLeafToFolder,
  moveNodeRelative,
  moveNodeStep,
  removeNodeById,
  toggleFolderCollapsed,
  updateNodeById,
} from "@/lib/serviceTree";
import { buildSlidesForServiceItem, getServiceItemTitle } from "@/lib/slides";
import {
  createPresenterChannel,
  formatCountdown,
  getClientWindowId,
  getDefaultLiveSyncState,
  loadWorkspaceFromIdb,
  loadWorkspaceFromStorage,
  publishLiveSyncState,
  resetWorkspaceStorage,
  saveWorkspaceToStorage,
  subscribeToRemoteCommands,
} from "@/lib/sync";
import type {
  AlertBannerState,
  BiblePassageConfig,
  BibleVersionId,
  CountdownState,
  CustomSlideDeck,
  DisplaySettings,
  FolderColor,
  LiveSyncState,
  PanicMode,
  PresenterWorkspaceBackup,
  ProjectedSlide,
  ServiceFolderNode,
  ServiceLeafItem,
  ServiceNode,
  ServicePlan,
  Song,
} from "@/types/presenter";
import { BiblePanel } from "./BiblePanel";
import { CommandPaletteModal } from "./CommandPaletteModal";
import { CustomSlideEditorModal } from "./CustomSlideEditorModal";
import { FolderEditorModal } from "./FolderEditorModal";
import { LibraryPanel } from "./LibraryPanel";
import { ProjectionCanvas } from "./ProjectionCanvas";
import { RunSheetModal } from "./RunSheetModal";
import { SectionCard } from "./SectionCard";
import { ServiceOrderTree } from "./ServiceOrderTree";
import { ServicePlanModal } from "./ServicePlanModal";
import { SongEditorModal } from "./SongEditorModal";
import { ThemesSettingsPanel } from "./ThemesSettingsPanel";

type NavSection = "slides" | "bible" | "library" | "tools" | "themes";
type MobileLiveTab = "order" | "slides" | "bible" | "library";
type UiColorMode = "light" | "dark";

const UI_THEME_STORAGE_KEY = "church-presenter:ui-mode:v1";
const HIDDEN_SECTIONS_STORAGE_KEY = "apostle-paul:hidden-sections:v1";

function getSlideHeaderTone(slide: ProjectedSlide): {
  label: string;
  barClass: string;
  dotClass: string;
} {
  const rawLabel = (slide.sectionLabel ?? slide.reference ?? "Slide").trim();
  const lower = rawLabel.toLowerCase();

  if (slide.itemType === "bible" || slide.itemType === "adhoc-bible") {
    return {
      label: rawLabel || "Scripture",
      barClass:
        "bg-emerald-100/90 text-emerald-900 border-emerald-200 dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-emerald-800/70",
      dotClass: "bg-emerald-500",
    };
  }
  if (lower.startsWith("chorus")) {
    return {
      label: rawLabel,
      barClass:
        "bg-amber-100/90 text-amber-900 border-amber-200 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-800/70",
      dotClass: "bg-amber-500",
    };
  }
  if (lower.startsWith("bridge")) {
    return {
      label: rawLabel,
      barClass:
        "bg-violet-100/90 text-violet-900 border-violet-200 dark:bg-violet-950/90 dark:text-violet-300 dark:border-violet-800/70",
      dotClass: "bg-violet-500",
    };
  }
  if (lower.startsWith("verse") || lower.startsWith("stanza")) {
    return {
      label: rawLabel,
      barClass:
        "bg-sky-100/90 text-sky-900 border-sky-200 dark:bg-sky-950/90 dark:text-sky-300 dark:border-sky-800/70",
      dotClass: "bg-sky-500",
    };
  }
  if (
    lower.startsWith("pre-chorus") ||
    lower.startsWith("tag") ||
    lower.startsWith("intro") ||
    lower.startsWith("outro") ||
    lower.startsWith("ending")
  ) {
    return {
      label: rawLabel,
      barClass:
        "bg-rose-100/90 text-rose-900 border-rose-200 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-800/70",
      dotClass: "bg-rose-500",
    };
  }
  return {
    label: rawLabel || "Slide",
    barClass:
      "bg-slate-200/80 text-slate-800 border-slate-300/80 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700",
    dotClass: "bg-slate-500 dark:bg-neutral-400",
  };
}

const SECTION_META: Record<
  Exclude<NavSection, "slides">,
  { title: string; subtitle: string }
> = {
  bible: {
    title: "Bible Lookup",
    subtitle:
      "Search offline translations, switch versions live, or project bilingual parallel verses.",
  },
  library: {
    title: "Song Library",
    subtitle:
      "Create, edit, and arrange hymns and worship songs, then add them to any service folder.",
  },
  tools: {
    title: "Service Tools",
    subtitle:
      "Manage the pre-service countdown timer, nursery alert banners, and stage monitor options.",
  },
  themes: {
    title: "Settings & Themes",
    subtitle:
      "Customize appearance, sanctuary projection themes, live motion backdrops, typography, and backups.",
  },
};

export function OperatorConsole() {
  const [hydrated, setHydrated] = useState(false);
  const [uiMode, setUiMode] = useState<UiColorMode>("dark");

  // Persistent workspace state
  const [songs, setSongs] = useState<Song[]>(INITIAL_SONGS);
  const [services, setServices] = useState<ServicePlan[]>(INITIAL_SERVICES);
  const [activeServiceId, setActiveServiceId] = useState<string>(
    INITIAL_SERVICES[0].id
  );
  const [display, setDisplay] = useState<DisplaySettings>(DEFAULT_DISPLAY_SETTINGS);
  const [stageShowChords, setStageShowChords] = useState<boolean>(true);
  const [instantLive, setInstantLive] = useState<boolean>(true);

  // Navigation & selection state
  const [activeTab, setActiveTab] = useState<NavSection>("slides");
  const initialLeaves = flattenLeafItems(INITIAL_SERVICES[0].items);
  const initialFolders = listFolders(INITIAL_SERVICES[0].items);
  const defaultSelectedLeaf = initialLeaves[1] ?? initialLeaves[0] ?? null;

  const [previewItemId, setPreviewItemId] = useState<string | null>(
    defaultSelectedLeaf?.item.id ?? null
  );
  const [previewSlideIndex, setPreviewSlideIndex] = useState<number>(0);

  const [liveItemId, setLiveItemId] = useState<string | null>(
    defaultSelectedLeaf?.item.id ?? null
  );
  const [liveSlideIndex, setLiveSlideIndex] = useState<number>(0);
  const [targetFolderId, setTargetFolderId] = useState<string | null>(
    defaultSelectedLeaf?.parentFolderId ?? initialFolders[0]?.id ?? null
  );

  // Spontaneous / Ad-hoc Bible projection
  const [adhocBible, setAdhocBible] = useState<BiblePassageConfig | null>(null);
  const [liveAdhocBible, setLiveAdhocBible] = useState<BiblePassageConfig | null>(
    null
  );

  // Live broadcast controls
  const [panicMode, setPanicMode] = useState<PanicMode>("none");
  const [countdown, setCountdown] = useState<CountdownState>(
    () => getDefaultLiveSyncState().countdown
  );
  const [alert, setAlert] = useState<AlertBannerState>({
    active: false,
    message: "",
    tone: "urgent",
  });
  const [alertDraft, setAlertDraft] = useState(
    "Parent of child #104 please report to the Nursery"
  );

  // Announcement auto-advance loop
  const [autoLoopActive, setAutoLoopActive] = useState<boolean>(false);
  const [autoAdvanceInterval, setAutoAdvanceInterval] = useState<5 | 8 | 12 | 15>(8);
  const [autoAdvanceLoop, setAutoAdvanceLoop] = useState<boolean>(true);
  const [alertAutoClear, setAlertAutoClear] = useState<15 | 30 | null>(30);

  // Modals & Drag state
  const [editingSong, setEditingSong] = useState<Song | null | "new">(null);
  const [editingCustomDeck, setEditingCustomDeck] = useState<{
    itemId: string | "new";
    folderId?: string | null;
    deck: CustomSlideDeck | null;
  } | null>(null);
  const [editingFolder, setEditingFolder] = useState<
    | { mode: "create"; parentFolderId: string | null }
    | { mode: "edit"; folder: ServiceFolderNode }
    | null
  >(null);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showRunSheetModal, setShowRunSheetModal] = useState(false);
  const [alertPopoverOpen, setAlertPopoverOpen] = useState(false);
  const [outputsMenuOpen, setOutputsMenuOpen] = useState(false);
  const [itemPropsOpen, setItemPropsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileLiveTab, setMobileLiveTab] = useState<MobileLiveTab>("slides");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoAction, setUndoAction] = useState<{
    label: string;
    restore: () => void;
  } | null>(null);
  const [blockedPopupPath, setBlockedPopupPath] = useState<string | null>(null);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [importingDoc, setImportingDoc] = useState(false);
  const [customBiblesRev, setCustomBiblesRev] = useState(0);
  const [hiddenSections, setHiddenSections] = useState<Record<string, boolean>>(
    {}
  );

  const channelRef = useRef<BroadcastChannel | null>(null);
  const bibleInputRef = useRef<HTMLInputElement | null>(null);
  const docImportInputRef = useRef<HTMLInputElement | null>(null);
  const outputsMenuRef = useRef<HTMLDivElement | null>(null);
  const alertMenuRef = useRef<HTMLDivElement | null>(null);
  const itemPropsRef = useRef<HTMLDivElement | null>(null);
  const latestSyncStateRef = useRef<LiveSyncState | null>(null);
  const quotaWarnedRef = useRef(false);
  const projectorWindowOpenedRef = useRef(false);

  // Close header dropdowns / popovers on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        outputsMenuOpen &&
        outputsMenuRef.current &&
        !outputsMenuRef.current.contains(target)
      ) {
        setOutputsMenuOpen(false);
      }
      if (
        alertPopoverOpen &&
        alertMenuRef.current &&
        !alertMenuRef.current.contains(target)
      ) {
        setAlertPopoverOpen(false);
      }
      if (
        itemPropsOpen &&
        itemPropsRef.current &&
        !itemPropsRef.current.contains(target)
      ) {
        setItemPropsOpen(false);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    return () => window.removeEventListener("mousedown", handlePointerDown);
  }, [outputsMenuOpen, alertPopoverOpen, itemPropsOpen]);

  // Session Guard: warn before accidentally closing/refreshing during live service
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (instantLive || projectorWindowOpenedRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [instantLive]);

  // Auto-clear audience alert banner after configured duration
  useEffect(() => {
    if (!alert.active || !alert.autoClearSeconds) return;
    const t = setTimeout(() => {
      setAlert((prev) => ({ ...prev, active: false }));
    }, alert.autoClearSeconds * 1000);
    return () => clearTimeout(t);
  }, [alert.active, alert.autoClearSeconds, alert.activatedAt]);

  const showToast = useCallback(
    (
      msg: string,
      options?: {
        undo?: { label: string; restore: () => void };
        blockedPath?: string;
      }
    ) => {
      setToastMessage(msg);
      setUndoAction(options?.undo ?? null);
      setBlockedPopupPath(options?.blockedPath ?? null);
    },
    []
  );

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(
      () => {
        setToastMessage(null);
        setUndoAction(null);
        setBlockedPopupPath(null);
      },
      undoAction || blockedPopupPath ? 6500 : 2800
    );
    return () => clearTimeout(t);
  }, [toastMessage, undoAction, blockedPopupPath]);

  // Hydrate workspace and UI color mode once on mount
  useEffect(() => {
    const savedUiMode = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (savedUiMode === "dark" || savedUiMode === "light") {
      setUiMode(savedUiMode);
      document.documentElement.classList.toggle("dark", savedUiMode === "dark");
    } else {
      setUiMode("dark");
      document.documentElement.classList.add("dark");
    }

    try {
      const savedHidden = window.localStorage.getItem(
        HIDDEN_SECTIONS_STORAGE_KEY
      );
      if (savedHidden) {
        const parsed = JSON.parse(savedHidden);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setHiddenSections(parsed as Record<string, boolean>);
        }
      }
    } catch {
      // Ignore malformed section visibility state
    }

    const stored = loadWorkspaceFromStorage();
    setSongs(stored.songs);
    setServices(stored.services);
    setActiveServiceId(stored.activeServiceId);
    setDisplay(stored.display);
    setStageShowChords(stored.stageShowChords);
    setInstantLive(stored.instantLive);

    const activeSvc =
      stored.services.find((s) => s.id === stored.activeServiceId) ??
      stored.services[0];
    const leaves = activeSvc ? flattenLeafItems(activeSvc.items) : [];
    const folders = activeSvc ? listFolders(activeSvc.items) : [];
    const firstPreferred = leaves[1] ?? leaves[0] ?? null;
    setPreviewItemId(firstPreferred?.item.id ?? null);
    setLiveItemId(firstPreferred?.item.id ?? null);
    setTargetFolderId(firstPreferred?.parentFolderId ?? folders[0]?.id ?? null);
    setHydrated(true);

    void loadCustomBiblesFromIdb().then((customBibles) => {
      if (customBibles.length > 0) {
        registerCustomBibles(customBibles);
        setCustomBiblesRev((n) => n + 1);
      }
    });

    void Promise.all([
      ensureBundledBibleLoaded("KJV"),
      ensureBundledBibleLoaded("LSG1910"),
    ]).then((loaded) => {
      if (loaded.some(Boolean)) {
        setCustomBiblesRev((n) => n + 1);
      }
    });

    // Load bundled 1,521-song songbook.json offline catalog without overwriting user edits
    void fetch("/songs/songbook.json")
      .then((res) => (res.ok ? (res.json() as Promise<Song[]>) : []))
      .then((bundledSongs) => {
        if (!Array.isArray(bundledSongs) || bundledSongs.length === 0) return;
        setSongs((prev) => {
          const existingIds = new Set(prev.map((s) => s.id));
          const toAdd = bundledSongs.filter((s) => !existingIds.has(s.id));
          const merged = toAdd.length > 0 ? [...prev, ...toAdd] : prev;
          // Ensure every hymn without a songNumber gets a stable sequential number
          let maxNum = merged.reduce(
            (m, s) => (s.songNumber && s.songNumber > m ? s.songNumber : m),
            0
          );
          let assignedAny = false;
          const numbered = merged.map((s) => {
            if (s.songNumber && s.songNumber > 0) return s;
            assignedAny = true;
            maxNum += 1;
            return { ...s, songNumber: maxNum };
          });
          return toAdd.length === 0 && !assignedAny ? prev : numbered;
        });
      })
      .catch(() => {
        // Offline / unavailable fallback ignored
      });

    void loadWorkspaceFromIdb().then((idbStored) => {
      if (!idbStored) return;
      if ((idbStored.updatedAt ?? 0) > (stored.updatedAt ?? 0)) {
        setSongs(idbStored.songs);
        setServices(idbStored.services);
        setActiveServiceId(idbStored.activeServiceId);
        setDisplay(idbStored.display);
        setStageShowChords(idbStored.stageShowChords);
        setInstantLive(idbStored.instantLive);
      }
    });
  }, []);

  const setAndPersistUiMode = useCallback((mode: UiColorMode) => {
    setUiMode(mode);
    document.documentElement.classList.toggle("dark", mode === "dark");
    try {
      window.localStorage.setItem(UI_THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage error
    }
  }, []);

  const toggleSection = useCallback((sectionKey: string) => {
    setHiddenSections((prev) => {
      const next = { ...prev, [sectionKey]: !prev[sectionKey] };
      if (!next[sectionKey]) {
        delete next[sectionKey];
      }
      try {
        window.localStorage.setItem(
          HIDDEN_SECTIONS_STORAGE_KEY,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const saveRes = saveWorkspaceToStorage({
      songs,
      services,
      activeServiceId,
      display,
      stageShowChords,
      instantLive,
      updatedAt: Date.now(),
    });
    if (!saveRes.ok && saveRes.error && !quotaWarnedRef.current) {
      quotaWarnedRef.current = true;
      showToast(saveRes.error);
    }
  }, [
    hydrated,
    songs,
    services,
    activeServiceId,
    display,
    stageShowChords,
    instantLive,
    showToast,
  ]);

  const activeService = useMemo(
    () => services.find((s) => s.id === activeServiceId) ?? services[0],
    [services, activeServiceId]
  );

  const serviceFolders = useMemo(
    () => (activeService ? listFolders(activeService.items) : []),
    [activeService]
  );

  const flattenedLeaves = useMemo(
    () => (activeService ? flattenLeafItems(activeService.items) : []),
    [activeService]
  );

  const previewLeafCtx = useMemo(() => {
    if (!activeService || !previewItemId || previewItemId === "adhoc-bible") {
      return null;
    }
    return (
      flattenedLeaves.find((leaf) => leaf.item.id === previewItemId) ?? null
    );
  }, [activeService, previewItemId, flattenedLeaves]);

  const liveLeafCtx = useMemo(() => {
    if (!activeService || !liveItemId || liveItemId === "adhoc-bible") {
      return null;
    }
    return flattenedLeaves.find((leaf) => leaf.item.id === liveItemId) ?? null;
  }, [activeService, liveItemId, flattenedLeaves]);

  const previewServiceItem = previewLeafCtx?.item ?? null;
  const liveServiceItem = liveLeafCtx?.item ?? null;

  const previewSlides: ProjectedSlide[] = useMemo(() => {
    void customBiblesRev;
    if (previewItemId === "adhoc-bible" && adhocBible) {
      return buildBibleSlides(adhocBible, "adhoc-bible", null, true);
    }
    if (!previewServiceItem) return [];
    return buildSlidesForServiceItem(
      previewServiceItem,
      songs,
      previewLeafCtx?.effectiveThemeOverrideId
    );
  }, [
    previewItemId,
    adhocBible,
    previewServiceItem,
    songs,
    previewLeafCtx?.effectiveThemeOverrideId,
    customBiblesRev,
  ]);

  const liveSlides: ProjectedSlide[] = useMemo(() => {
    void customBiblesRev;
    if (liveItemId === "adhoc-bible" && liveAdhocBible) {
      return buildBibleSlides(liveAdhocBible, "adhoc-bible", null, true);
    }
    if (!liveServiceItem) return [];
    return buildSlidesForServiceItem(
      liveServiceItem,
      songs,
      liveLeafCtx?.effectiveThemeOverrideId
    );
  }, [
    liveItemId,
    liveAdhocBible,
    liveServiceItem,
    songs,
    liveLeafCtx?.effectiveThemeOverrideId,
    customBiblesRev,
  ]);

  const clampedLiveIndex =
    liveSlides.length > 0
      ? Math.min(liveSlideIndex, liveSlides.length - 1)
      : 0;
  const clampedPreviewIndex =
    previewSlides.length > 0
      ? Math.min(previewSlideIndex, previewSlides.length - 1)
      : 0;

  const currentLiveSlide = liveSlides[clampedLiveIndex] ?? null;
  const nextLiveSlide = liveSlides[clampedLiveIndex + 1] ?? null;

  const liveSyncPayload: LiveSyncState = useMemo(
    () => ({
      activeItemId: liveItemId,
      activeSlideIndex: clampedLiveIndex,
      currentSlide: currentLiveSlide,
      nextSlide: nextLiveSlide,
      itemSlides: liveSlides,
      panicMode,
      display,
      countdown,
      alert,
      stageShowChords,
      instantLive,
      sourceClientId: getClientWindowId(),
      remoteMeta: {
        serviceTitle: activeService?.title,
        folderName: liveLeafCtx?.parentFolderName ?? undefined,
        slideCount: liveSlides.length,
      },
      updatedAt: Date.now(),
    }),
    [
      liveItemId,
      clampedLiveIndex,
      currentLiveSlide,
      nextLiveSlide,
      liveSlides,
      panicMode,
      display,
      countdown,
      alert,
      stageShowChords,
      instantLive,
      activeService?.title,
      liveLeafCtx?.parentFolderName,
    ]
  );

  latestSyncStateRef.current = liveSyncPayload;

  useEffect(() => {
    const channel = createPresenterChannel();
    channelRef.current = channel;
    if (!channel) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "REQUEST_SYNC" && latestSyncStateRef.current) {
        publishLiveSyncState(latestSyncStateRef.current, channel);
      }
    };
    channel.addEventListener("message", handleMessage);
    return () => {
      channel.removeEventListener("message", handleMessage);
      channel.close();
      channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    publishLiveSyncState(liveSyncPayload, channelRef.current);
  }, [hydrated, liveSyncPayload]);

  useEffect(() => {
    if (!countdown.running) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (!prev.running) return prev;
        if (prev.remainingSeconds <= 1) {
          return {
            ...prev,
            running: false,
            remainingSeconds: 0,
            updatedAt: Date.now(),
          };
        }
        return {
          ...prev,
          remainingSeconds: prev.remainingSeconds - 1,
          updatedAt: Date.now(),
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown.running]);

  useEffect(() => {
    if (!autoLoopActive) return;
    const delaySec = autoAdvanceInterval;
    if (liveSlides.length <= 1) return;

    const interval = setInterval(() => {
      setLiveSlideIndex((prev) => {
        const next = prev + 1;
        if (next >= liveSlides.length) {
          if (!autoAdvanceLoop) {
            setAutoLoopActive(false);
            return prev;
          }
          return 0;
        }
        return next;
      });
      if (instantLive) {
        setPreviewSlideIndex((prev) => {
          const next = prev + 1;
          if (next >= liveSlides.length) {
            return autoAdvanceLoop ? 0 : prev;
          }
          return next;
        });
      }
    }, delaySec * 1000);

    return () => clearInterval(interval);
  }, [
    autoLoopActive,
    autoAdvanceInterval,
    autoAdvanceLoop,
    liveSlides.length,
    instantLive,
  ]);

  const selectServiceItem = useCallback(
    (itemId: string) => {
      setPreviewItemId(itemId);
      setPreviewSlideIndex(0);
      setActiveTab("slides");
      setAutoLoopActive(false);
      if (instantLive) {
        setLiveItemId(itemId);
        setLiveSlideIndex(0);
        setPanicMode("none");
      }
    },
    [instantLive]
  );

  const selectSlideAt = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(index, previewSlides.length - 1));
      setPreviewSlideIndex(clamped);
      if (instantLive) {
        setLiveItemId(previewItemId);
        if (previewItemId === "adhoc-bible" && adhocBible) {
          setLiveAdhocBible(adhocBible);
        }
        setLiveSlideIndex(clamped);
        setPanicMode("none");
      }
    },
    [previewSlides.length, instantLive, previewItemId, adhocBible]
  );

  const pushPreviewToLive = useCallback(() => {
    setLiveItemId(previewItemId);
    if (previewItemId === "adhoc-bible" && adhocBible) {
      setLiveAdhocBible(adhocBible);
    }
    setLiveSlideIndex(clampedPreviewIndex);
    setPanicMode("none");
  }, [previewItemId, adhocBible, clampedPreviewIndex]);

  const stepSlide = useCallback(
    (delta: -1 | 1) => {
      if (instantLive) {
        if (liveSlides.length === 0) return;
        const nextIdx = Math.max(
          0,
          Math.min(clampedLiveIndex + delta, liveSlides.length - 1)
        );
        setLiveSlideIndex(nextIdx);
        if (previewItemId === liveItemId) {
          setPreviewSlideIndex(nextIdx);
        }
        setPanicMode("none");
      } else {
        if (previewSlides.length === 0) return;
        const nextIdx = Math.max(
          0,
          Math.min(clampedPreviewIndex + delta, previewSlides.length - 1)
        );
        setPreviewSlideIndex(nextIdx);
      }
    },
    [
      instantLive,
      liveSlides.length,
      clampedLiveIndex,
      previewItemId,
      liveItemId,
      previewSlides.length,
      clampedPreviewIndex,
    ]
  );

  const togglePanic = useCallback((mode: Exclude<PanicMode, "none">) => {
    setPanicMode((prev) => (prev === mode ? "none" : mode));
  }, []);

  const remoteHandlerRef = useRef<(cmd: Parameters<Parameters<typeof subscribeToRemoteCommands>[0]>[0]) => void>(() => {});
  remoteHandlerRef.current = (cmd) => {
    if (cmd.action === "panic") {
      setPanicMode(cmd.mode);
      return;
    }
    if (liveSlides.length === 0) return;
    let nextIdx = clampedLiveIndex;
    if (cmd.action === "next") {
      nextIdx = Math.min(clampedLiveIndex + 1, liveSlides.length - 1);
    } else if (cmd.action === "prev") {
      nextIdx = Math.max(0, clampedLiveIndex - 1);
    } else if (cmd.action === "gotoSlide") {
      nextIdx = Math.max(0, Math.min(cmd.index, liveSlides.length - 1));
    }
    setLiveSlideIndex(nextIdx);
    if (previewItemId === liveItemId) {
      setPreviewSlideIndex(nextIdx);
    }
    setPanicMode("none");
  };

  useEffect(() => {
    return subscribeToRemoteCommands((cmd) => {
      remoteHandlerRef.current(cmd);
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
        return;
      }

      if (
        isEditing ||
        editingSong ||
        editingCustomDeck ||
        editingFolder ||
        showServiceModal ||
        showCommandPalette ||
        showRunSheetModal
      ) {
        return;
      }

      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
        stepSlide(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        stepSlide(-1);
      } else if (e.key === "Enter" && !instantLive) {
        e.preventDefault();
        pushPreviewToLive();
      } else if (e.key.toLowerCase() === "b") {
        e.preventDefault();
        togglePanic("black");
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        togglePanic("clear");
      } else if (e.key.toLowerCase() === "l") {
        e.preventDefault();
        togglePanic("logo");
      } else if (e.key === "Escape") {
        setPanicMode("none");
        setShowShortcutsModal(false);
      } else if (e.key === "?") {
        setShowShortcutsModal((v) => !v);
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < previewSlides.length) {
          e.preventDefault();
          selectSlideAt(idx);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    stepSlide,
    instantLive,
    pushPreviewToLive,
    togglePanic,
    editingSong,
    editingCustomDeck,
    editingFolder,
    showServiceModal,
    showCommandPalette,
    showRunSheetModal,
    previewSlides.length,
    selectSlideAt,
  ]);

  const updateActiveServiceTree = useCallback(
    (updater: (nodes: ServiceNode[]) => ServiceNode[]) => {
      setServices((prev) =>
        prev.map((svc) =>
          svc.id === activeService.id
            ? { ...svc, items: updater(svc.items) }
            : svc
        )
      );
    },
    [activeService?.id]
  );

  const handleToggleFolder = (folderId: string) => {
    updateActiveServiceTree((nodes) => toggleFolderCollapsed(nodes, folderId));
  };

  const handleMoveNodeStep = (nodeId: string, delta: -1 | 1) => {
    updateActiveServiceTree((nodes) => moveNodeStep(nodes, nodeId, delta));
  };

  const handleDropOnNode = (targetId: string, mode: "inside" | "before") => {
    if (!draggedNodeId || draggedNodeId === targetId) {
      setDraggedNodeId(null);
      return;
    }
    updateActiveServiceTree((nodes) =>
      moveNodeRelative(nodes, draggedNodeId, targetId, mode)
    );
    setDraggedNodeId(null);
    showToast(mode === "inside" ? "Moved into folder" : "Reordered item");
  };

  const handleRemoveNode = (nodeId: string, label: string) => {
    if (!activeService) return;
    const prevItems = activeService.items;
    const prevTarget = targetFolderId;
    const prevPreview = previewItemId;
    const prevLive = liveItemId;
    const serviceIdSnapshot = activeService.id;

    const removedCtx = findNodeWithContext(activeService.items, nodeId);
    updateActiveServiceTree((nodes) => removeNodeById(nodes, nodeId));
    if (targetFolderId === nodeId) {
      setTargetFolderId(removedCtx?.parentFolderId ?? null);
    }
    if (previewItemId === nodeId) {
      setPreviewItemId(null);
      setPreviewSlideIndex(0);
    }
    if (liveItemId === nodeId) {
      setLiveItemId(null);
      setLiveSlideIndex(0);
    }
    showToast(`Removed "${label}"`, {
      undo: {
        label: "Undo",
        restore: () => {
          setServices((prev) =>
            prev.map((svc) =>
              svc.id === serviceIdSnapshot ? { ...svc, items: prevItems } : svc
            )
          );
          setTargetFolderId(prevTarget);
          setPreviewItemId(prevPreview);
          setLiveItemId(prevLive);
          showToast(`Restored "${label}"`);
        },
      },
    });
  };

  const handleSaveFolder = (values: {
    name: string;
    color: FolderColor;
    themeOverrideId: string | null;
    notes?: string;
  }) => {
    if (!editingFolder) return;
    if (editingFolder.mode === "create") {
      const newFolder: ServiceFolderNode = {
        id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: "folder",
        name: values.name,
        color: values.color,
        collapsed: false,
        themeOverrideId: values.themeOverrideId,
        notes: values.notes,
        children: [],
      };
      updateActiveServiceTree((nodes) =>
        insertNodeIntoFolder(nodes, editingFolder.parentFolderId, newFolder)
      );
      setTargetFolderId(newFolder.id);
      showToast(`Created folder "${values.name}"`);
    } else {
      updateActiveServiceTree((nodes) =>
        updateNodeById(nodes, editingFolder.folder.id, (node) =>
          isFolderNode(node)
            ? {
                ...node,
                name: values.name,
                color: values.color,
                themeOverrideId: values.themeOverrideId,
                notes: values.notes,
              }
            : node
        )
      );
      showToast(`Updated folder "${values.name}"`);
    }
    setEditingFolder(null);
  };

  const handleQuickAddInFolder = (
    folderId: string | null,
    kind: "song" | "bible" | "custom"
  ) => {
    setTargetFolderId(folderId);
    if (kind === "song") {
      setActiveTab("library");
    } else if (kind === "bible") {
      setActiveTab("bible");
      setTimeout(() => bibleInputRef.current?.focus(), 40);
    } else {
      setEditingCustomDeck({ itemId: "new", folderId, deck: null });
    }
  };

  const handleMoveActiveItemToFolder = (nextFolderId: string | null) => {
    if (!previewServiceItem) return;
    updateActiveServiceTree((nodes) =>
      moveLeafToFolder(nodes, previewServiceItem.id, nextFolderId)
    );
    setTargetFolderId(nextFolderId);
    const folderLabel =
      serviceFolders.find((f) => f.id === nextFolderId)?.name ?? "Service Root";
    showToast(`Moved to "${folderLabel}"`);
  };

  const handleSetActiveItemTheme = (themeOverrideId: string | null) => {
    if (!previewServiceItem) return;
    updateActiveServiceTree((nodes) =>
      updateNodeById(nodes, previewServiceItem.id, (node) =>
        isFolderNode(node) ? node : { ...node, themeOverrideId }
      )
    );
  };

  // Direct .docx / .pptx import straight into target folder
  const handleQuickImportDocument = async (file: File) => {
    setImportingDoc(true);
    try {
      const deck = await importDocumentToDeck(file);
      const newItem: ServiceLeafItem = {
        id: `item-doc-${Date.now()}`,
        type: "custom",
        deck,
      };
      updateActiveServiceTree((nodes) =>
        insertNodeIntoFolder(nodes, targetFolderId, newItem)
      );
      selectServiceItem(newItem.id);
      const folderName =
        serviceFolders.find((f) => f.id === targetFolderId)?.name ??
        activeService.title;
      showToast(
        `Imported "${deck.title}" (${deck.slides.length} slides) into ${folderName}`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not import document"
      );
    } finally {
      setImportingDoc(false);
    }
  };

  const handleSaveSong = (saved: Song) => {
    setSongs((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      if (exists) {
        return prev.map((s) => (s.id === saved.id ? saved : s));
      }
      const maxNum = prev.reduce(
        (m, s) => (s.songNumber && s.songNumber > m ? s.songNumber : m),
        0
      );
      const withNumber =
        saved.songNumber && saved.songNumber > 0
          ? saved
          : { ...saved, songNumber: maxNum + 1 };
      return [withNumber, ...prev];
    });
    setEditingSong(null);
    showToast(`Saved "${saved.title}"`);
  };

  const handleDuplicateSong = (song: Song) => {
    const maxNum = songs.reduce(
      (m, s) => (s.songNumber && s.songNumber > m ? s.songNumber : m),
      0
    );
    const copy: Song = {
      ...song,
      id: `song-${Date.now()}`,
      songNumber: maxNum + 1,
      title: `${song.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setSongs((prev) => [copy, ...prev]);
    showToast(`Duplicated "${song.title}"`);
  };

  const handleImportSongs = (imported: Song[]) => {
    setSongs((prev) => {
      const existingIds = new Set(prev.map((s) => s.id));
      let maxNum = prev.reduce(
        (m, s) => (s.songNumber && s.songNumber > m ? s.songNumber : m),
        0
      );
      for (const s of imported) {
        if (s.songNumber && s.songNumber > maxNum) maxNum = s.songNumber;
      }
      const uniqueNew = imported
        .filter((s) => !existingIds.has(s.id))
        .map((s) => {
          if (s.songNumber && s.songNumber > 0) return s;
          maxNum += 1;
          return { ...s, songNumber: maxNum };
        });
      return [...uniqueNew, ...prev];
    });
    showToast(
      `Imported ${imported.length} song${imported.length === 1 ? "" : "s"} into Song Library`
    );
  };

  const handleTransposeActiveSong = (delta: -1 | 1) => {
    if (!activeSongObj) return;
    const updated = transposeSong(activeSongObj, delta);
    setSongs((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    showToast(
      `Transposed "${updated.title}"${updated.key ? ` to Key ${updated.key}` : ""}`
    );
  };

  const handleDeleteSong = (songId: string) => {
    const prevSongs = songs;
    const prevServices = services;
    const targetSong = songs.find((s) => s.id === songId);

    const pruneSong = (nodes: ServiceNode[]): ServiceNode[] =>
      nodes
        .filter((n) => !(n.type === "song" && n.songId === songId))
        .map((n) =>
          isFolderNode(n) ? { ...n, children: pruneSong(n.children) } : n
        );

    setSongs((prev) => prev.filter((s) => s.id !== songId));
    setServices((prev) =>
      prev.map((svc) => ({
        ...svc,
        items: pruneSong(svc.items),
      }))
    );
    showToast(`Removed "${targetSong?.title ?? "song"}" from library`, {
      undo: {
        label: "Undo",
        restore: () => {
          setSongs(prevSongs);
          setServices(prevServices);
          showToast(`Restored "${targetSong?.title ?? "song"}"`);
        },
      },
    });
  };

  const handleAddSongToService = (
    songId: string,
    destFolderId: string | null = targetFolderId
  ) => {
    const newItem: ServiceLeafItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: "song",
      songId,
    };
    updateActiveServiceTree((nodes) =>
      insertNodeIntoFolder(nodes, destFolderId, newItem)
    );
    setTargetFolderId(destFolderId);
    selectServiceItem(newItem.id);
    const title = songs.find((s) => s.id === songId)?.title ?? "Song";
    const folderName =
      serviceFolders.find((f) => f.id === destFolderId)?.name ??
      activeService.title;
    showToast(`Added "${title}" to ${folderName}`);
  };

  const handleProjectBibleNow = (passage: BiblePassageConfig) => {
    setAdhocBible(passage);
    setLiveAdhocBible(passage);
    setPreviewItemId("adhoc-bible");
    setPreviewSlideIndex(0);
    setLiveItemId("adhoc-bible");
    setLiveSlideIndex(0);
    setPanicMode("none");
    setActiveTab("slides");
    showToast(`Projected ${passage.reference} (${passage.versionId}) live`);
  };

  const handleAddBibleToService = (
    passage: BiblePassageConfig,
    destFolderId: string | null = targetFolderId
  ) => {
    const newItem: ServiceLeafItem = {
      id: `item-bible-${Date.now()}`,
      type: "bible",
      passage,
    };
    updateActiveServiceTree((nodes) =>
      insertNodeIntoFolder(nodes, destFolderId, newItem)
    );
    setTargetFolderId(destFolderId);
    selectServiceItem(newItem.id);
    const folderName =
      serviceFolders.find((f) => f.id === destFolderId)?.name ??
      activeService.title;
    showToast(`Added ${passage.reference} (${passage.versionId}) to ${folderName}`);
  };

  const handleUpdateActiveBibleConfig = async (
    patch: Partial<BiblePassageConfig>
  ) => {
    const base =
      previewItemId === "adhoc-bible"
        ? adhocBible
        : previewServiceItem?.type === "bible"
          ? previewServiceItem.passage
          : null;
    if (!base) return;

    let finalPatch: Partial<BiblePassageConfig> = { ...patch };
    const nextVersion = patch.versionId ?? base.versionId;
    const nextParallel =
      patch.parallelVersionId !== undefined
        ? patch.parallelVersionId
        : base.parallelVersionId;

    if (nextVersion === "KJV" || nextVersion === "LSG1910") {
      const loaded = await ensureBundledBibleLoaded(nextVersion);
      if (loaded) setCustomBiblesRev((n) => n + 1);
    }
    if (nextParallel === "KJV" || nextParallel === "LSG1910") {
      const loaded = await ensureBundledBibleLoaded(nextParallel);
      if (loaded) setCustomBiblesRev((n) => n + 1);
    }

    if (patch.versionId && isApiBackedVersion(patch.versionId)) {
      try {
        const res = await fetchOnlineBibleVerses({
          versionId: patch.versionId,
          query: base.reference,
          mode: "passage",
          keys: loadBibleApiKeys(),
        });
        finalPatch = {
          ...finalPatch,
          cachedVerses: res.verses,
          cachedFooter: res.copyright,
        };
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : "Set your API key in Bible Lookup -> ESV / AMP Keys first."
        );
        return;
      }
    }

    if (patch.parallelVersionId && isApiBackedVersion(patch.parallelVersionId)) {
      try {
        const pRes = await fetchOnlineBibleVerses({
          versionId: patch.parallelVersionId,
          query: base.reference,
          mode: "passage",
          keys: loadBibleApiKeys(),
        });
        finalPatch = {
          ...finalPatch,
          cachedParallelVerses: pRes.verses,
        };
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : "Set your API key in Bible Lookup -> ESV / AMP Keys first."
        );
        return;
      }
    }

    if (previewItemId === "adhoc-bible" && adhocBible) {
      const updated = { ...adhocBible, ...finalPatch };
      setAdhocBible(updated);
      if (liveItemId === "adhoc-bible") {
        setLiveAdhocBible(updated);
      }
      return;
    }
    if (previewServiceItem?.type === "bible") {
      updateActiveServiceTree((nodes) =>
        updateNodeById(nodes, previewServiceItem.id, (node) =>
          node.type === "bible"
            ? { ...node, passage: { ...node.passage, ...finalPatch } }
            : node
        )
      );
    }
  };

  const handleSaveCustomDeck = (deck: CustomSlideDeck) => {
    if (!editingCustomDeck) return;
    if (editingCustomDeck.itemId === "new") {
      const destFolderId =
        editingCustomDeck.folderId !== undefined
          ? editingCustomDeck.folderId
          : targetFolderId;
      const newItem: ServiceLeafItem = {
        id: `item-custom-${Date.now()}`,
        type: "custom",
        deck,
      };
      updateActiveServiceTree((nodes) =>
        insertNodeIntoFolder(nodes, destFolderId, newItem)
      );
      setTargetFolderId(destFolderId);
      selectServiceItem(newItem.id);
      const folderName =
        serviceFolders.find((f) => f.id === destFolderId)?.name ??
        activeService.title;
      showToast(`Added "${deck.title}" to ${folderName}`);
    } else {
      updateActiveServiceTree((nodes) =>
        updateNodeById(nodes, editingCustomDeck.itemId, (node) =>
          node.type === "custom" ? { ...node, deck } : node
        )
      );
      showToast(`Updated "${deck.title}"`);
    }
    setEditingCustomDeck(null);
  };

  const switchActiveService = (nextId: string) => {
    setActiveServiceId(nextId);
    const svc = services.find((s) => s.id === nextId);
    const leaves = svc ? flattenLeafItems(svc.items) : [];
    const folders = svc ? listFolders(svc.items) : [];
    setPreviewItemId(leaves[0]?.item.id ?? null);
    setTargetFolderId(leaves[0]?.parentFolderId ?? folders[0]?.id ?? null);
    setPreviewSlideIndex(0);
  };

  const handleCreateService = (name: string, dateLabel: string) => {
    const defaultFolderId = `folder-${Date.now()}-worship`;
    const newSvc: ServicePlan = {
      id: `svc-${Date.now()}`,
      title: name,
      dateLabel,
      items: [
        {
          id: defaultFolderId,
          type: "folder",
          name: "Song Service",
          color: "amber",
          collapsed: false,
          children: [],
        },
        {
          id: `folder-${Date.now()}-word`,
          type: "folder",
          name: "Scripture & Message",
          color: "sky",
          collapsed: false,
          children: [],
        },
      ],
    };
    setServices((prev) => [...prev, newSvc]);
    setActiveServiceId(newSvc.id);
    setTargetFolderId(defaultFolderId);
    setPreviewItemId(null);
    showToast(`Created "${newSvc.title}"`);
  };

  const handleRenameService = (
    serviceId: string,
    title: string,
    dateLabel: string
  ) => {
    setServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, title, dateLabel } : s))
    );
    showToast(`Renamed service to "${title}"`);
  };

  const handleDuplicateService = (serviceId: string) => {
    const src = services.find((s) => s.id === serviceId);
    if (!src) return;
    const cloneNodes = (nodes: ServiceNode[]): ServiceNode[] =>
      nodes.map((n) => {
        const freshId = `${n.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        if (isFolderNode(n)) {
          return { ...n, id: freshId, children: cloneNodes(n.children) };
        }
        return { ...n, id: freshId };
      });
    const copy: ServicePlan = {
      id: `svc-${Date.now()}`,
      title: `${src.title} (Copy)`,
      dateLabel: src.dateLabel,
      items: cloneNodes(src.items),
    };
    setServices((prev) => [...prev, copy]);
    setActiveServiceId(copy.id);
    showToast(`Duplicated "${src.title}"`);
  };

  const handleDeleteService = (serviceId: string) => {
    if (services.length <= 1) return;
    const remaining = services.filter((s) => s.id !== serviceId);
    setServices(remaining);
    if (activeServiceId === serviceId && remaining[0]) {
      setActiveServiceId(remaining[0].id);
      const leaves = flattenLeafItems(remaining[0].items);
      const folders = listFolders(remaining[0].items);
      setPreviewItemId(leaves[0]?.item.id ?? null);
      setTargetFolderId(leaves[0]?.parentFolderId ?? folders[0]?.id ?? null);
    }
    showToast("Deleted service plan");
  };

  const collectReferencedAssetUrls = useCallback((): string[] => {
    const urls: string[] = [];
    if (display.customLogoUrl) urls.push(display.customLogoUrl);
    if (display.customBackgroundUrl) urls.push(display.customBackgroundUrl);
    for (const theme of display.customThemes) {
      if (theme.mediaUrl) urls.push(theme.mediaUrl);
    }
    const scanNodes = (nodes: ServiceNode[]) => {
      for (const n of nodes) {
        if (isFolderNode(n)) {
          scanNodes(n.children);
        } else if (n.type === "custom") {
          for (const sl of n.deck.slides) {
            if (sl.imageUrl) urls.push(sl.imageUrl);
            if (sl.richLayout?.backgroundImageUrl) {
              urls.push(sl.richLayout.backgroundImageUrl);
            }
            for (const el of sl.richLayout?.elements ?? []) {
              if (el.imageUrl) urls.push(el.imageUrl);
            }
          }
        }
      }
    };
    for (const svc of services) {
      scanNodes(svc.items);
    }
    return urls.filter(isIndexedDbAssetUrl);
  }, [display, services]);

  const handleExportBackup = async () => {
    const media = await exportMediaRecordsAsDataUrls(
      collectReferencedAssetUrls()
    );
    const backup: PresenterWorkspaceBackup = {
      version: 2,
      exportedAt: new Date().toISOString(),
      songs,
      services,
      activeServiceId,
      display,
      media: Object.keys(media).length > 0 ? media : undefined,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `apostle-paul-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported Apostle Paul workspace backup JSON");
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<PresenterWorkspaceBackup>;
      if (!Array.isArray(parsed.songs) || !Array.isArray(parsed.services)) {
        showToast("Invalid backup JSON format");
        return;
      }
      if (parsed.media && typeof parsed.media === "object") {
        await restoreMediaDataUrlsToIdb(parsed.media);
      }
      const migratedServices = parsed.services.map((svc) => ({
        ...svc,
        items: ensureTreeItems(svc.items ?? []),
      }));
      setSongs(parsed.songs);
      setServices(migratedServices);
      if (parsed.activeServiceId) setActiveServiceId(parsed.activeServiceId);
      if (parsed.display) {
        setDisplay({
          ...DEFAULT_DISPLAY_SETTINGS,
          ...parsed.display,
          customThemes: Array.isArray(parsed.display.customThemes)
            ? parsed.display.customThemes
            : [],
        });
      }
      showToast("Restored workspace from JSON backup");
    } catch {
      showToast("Could not parse JSON backup file");
    }
  };

  const handleResetWorkspace = () => {
    const fresh = resetWorkspaceStorage();
    setSongs(fresh.songs);
    setServices(fresh.services);
    setActiveServiceId(fresh.activeServiceId);
    setDisplay(fresh.display);
    const leaves = flattenLeafItems(fresh.services[0].items);
    const folders = listFolders(fresh.services[0].items);
    const preferred = leaves[1] ?? leaves[0] ?? null;
    setPreviewItemId(preferred?.item.id ?? null);
    setLiveItemId(preferred?.item.id ?? null);
    setTargetFolderId(preferred?.parentFolderId ?? folders[0]?.id ?? null);
    setPreviewSlideIndex(0);
    setLiveSlideIndex(0);
    showToast("Reset workspace to default folders, hymns & services");
  };

  const openDisplayWindow = (path: string, name: string) => {
    if (path === "/projector" || path === "/stage") {
      projectorWindowOpenedRef.current = true;
    }
    const win = window.open(
      path,
      name,
      "width=1280,height=720,menubar=no,toolbar=no,location=no,status=no"
    );
    if (!win) {
      showToast(`Browser blocked opening ${path}.`, { blockedPath: path });
    }
  };

  const activeBiblePassage: BiblePassageConfig | null = useMemo(() => {
    if (previewItemId === "adhoc-bible") return adhocBible;
    if (previewServiceItem?.type === "bible") return previewServiceItem.passage;
    return null;
  }, [previewItemId, adhocBible, previewServiceItem]);

  const activeSongObj: Song | null = useMemo(() => {
    if (previewServiceItem?.type !== "song") return null;
    return songs.find((s) => s.id === previewServiceItem.songId) ?? null;
  }, [previewServiceItem, songs]);

  const uniqueSongSectionJumps = useMemo(() => {
    const seen = new Set<string>();
    const pills: {
      label: string;
      shortLabel: string;
      slideIndex: number;
      sectionId: string;
    }[] = [];
    previewSlides.forEach((slide, idx) => {
      if (slide.sectionId && !seen.has(slide.sectionId)) {
        seen.add(slide.sectionId);
        pills.push({
          sectionId: slide.sectionId,
          label: slide.sectionLabel ?? `Slide ${idx + 1}`,
          shortLabel: slide.sectionShortLabel ?? String(idx + 1),
          slideIndex: idx,
        });
      }
    });
    return pills;
  }, [previewSlides]);

  const activeJumpItemIndex = useMemo(() => {
    if (!previewItemId) return -1;
    return flattenedLeaves.findIndex((leaf) => leaf.item.id === previewItemId);
  }, [flattenedLeaves, previewItemId]);

  const sectionMeta = activeTab === "slides" ? null : SECTION_META[activeTab];

  const renderOutputsMenuItems = (onDone?: () => void) => (
    <>
      <button
        type="button"
        onClick={() => {
          openDisplayWindow("/projector", "ChurchProjector");
          onDone?.();
        }}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800 transition"
      >
        <span className="flex items-center gap-2.5">
          <Monitor className="w-4 h-4 text-current" />
          Projector Window
        </span>
        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
      </button>
      <button
        type="button"
        onClick={() => {
          openDisplayWindow("/stage", "ChurchStageMonitor");
          onDone?.();
        }}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800 transition"
      >
        <span className="flex items-center gap-2.5">
          <Presentation className="w-4 h-4 text-current" />
          Stage Monitor
        </span>
        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
      </button>
      <button
        type="button"
        onClick={() => {
          openDisplayWindow("/lower-thirds", "ChurchLowerThirds");
          onDone?.();
        }}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800 transition"
      >
        <span className="flex items-center gap-2.5">
          <FileText className="w-4 h-4 text-current" />
          OBS Lower-3rds
        </span>
        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
      </button>
      <button
        type="button"
        onClick={() => {
          openDisplayWindow("/remote", "ApostlePaulRemote");
          onDone?.();
        }}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800 transition"
      >
        <span className="flex items-center gap-2.5">
          <Smartphone className="w-4 h-4 text-current" />
          LAN Remote
        </span>
        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
      </button>
      <div className="my-1 border-t border-slate-100 dark:border-neutral-800" />
      <button
        type="button"
        onClick={() => {
          setShowShortcutsModal(true);
          onDone?.();
        }}
        className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-800 transition"
      >
        <span className="flex items-center gap-2.5">
          <HelpCircle className="w-4 h-4 text-slate-400" />
          Keyboard Shortcuts
        </span>
        <kbd className="text-[10px] text-slate-400 font-mono">?</kbd>
      </button>
    </>
  );

  const navItems = [
    { id: "slides" as const, label: "Live Service", icon: Presentation },
    { id: "bible" as const, label: "Bible Lookup", icon: BookOpen },
    { id: "library" as const, label: "Song Library", icon: Music },
    { id: "tools" as const, label: "Service Tools", icon: Sliders },
    { id: "themes" as const, label: "Settings & Themes", icon: Settings },
  ];

  return (
    <div className="h-screen flex bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-neutral-100 overflow-hidden">
      {/* DESKTOP LEFT NAVIGATION RAIL */}
      <aside className="hidden lg:flex w-56 shrink-0 border-r border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex-col justify-between p-3.5">
        <div className="space-y-5">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-neutral-950 border border-slate-900 dark:border-white flex items-center justify-center shadow-sm font-extrabold text-xs tracking-tight shrink-0">
              AP
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Apostle Paul
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    active
                      ? "bg-blue-50 text-blue-600 dark:bg-neutral-800 dark:text-white"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-neutral-100"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === "tools" && (countdown.active || alert.active) && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 mt-auto">
          <div className="flex justify-center pt-2 pointer-events-none select-none overflow-hidden">
            <img
              src="/apostle-paul-preaching.png"
              alt="Ancient apostle preaching"
              className="w-32 h-32 object-contain dark:hidden animate-preacher-float"
            />
            <img
              src="/apostle-paul-preaching-dark.png"
              alt="Ancient apostle preaching"
              className="w-32 h-32 object-contain hidden dark:block animate-preacher-float"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 px-2 flex items-center justify-between text-[11px] text-slate-400 dark:text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  panicMode === "black"
                    ? "bg-rose-500"
                    : panicMode !== "none"
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
              />
              {panicMode === "none" ? "On Air Ready" : `Override: ${panicMode}`}
            </span>
            <span className="font-mono uppercase">{uiMode}</span>
          </div>
        </div>
      </aside>

      {/* MOBILE SLIDE-OVER NAVIGATION DRAWER */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[82vw] bg-white dark:bg-neutral-900 border-r border-slate-200 dark:border-neutral-800 h-full flex flex-col justify-between p-4 shadow-2xl overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-neutral-950 flex items-center justify-center font-extrabold text-xs">
                    AP
                  </div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Apostle Paul
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800 min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500 mb-1">
                  Console Views
                </div>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition min-h-[44px] ${
                        active
                          ? "bg-blue-50 text-blue-600 dark:bg-neutral-800 dark:text-white"
                          : "text-slate-700 hover:bg-slate-100 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </span>
                      {item.id === "tools" && (countdown.active || alert.active) && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 space-y-1">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500 mb-1">
                  Booth Controls
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setShowCommandPalette(true);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800 min-h-[44px]"
                >
                  <span className="flex items-center gap-2.5">
                    <Search className="w-4 h-4 text-current" />
                    Quick Jump
                  </span>
                  <kbd className="text-[10px] font-mono text-slate-400">⌘K</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setShowServiceModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800 min-h-[44px]"
                >
                  <Plus className="w-4 h-4 text-current" />
                  Manage Services
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setShowRunSheetModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800 min-h-[44px]"
                >
                  <FileText className="w-4 h-4 text-current" />
                  Export Run Sheet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    togglePanic("logo");
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium min-h-[44px] ${
                    panicMode === "logo"
                      ? "bg-blue-600 text-white"
                      : "text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  }`}
                >
                  <Tv className="w-4 h-4 text-current" />
                  Logo Slide Override
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setActiveTab("tools");
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium min-h-[44px] ${
                    alert.active
                      ? "bg-rose-600 text-white"
                      : "text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-current" />
                    Audience Alert
                  </span>
                  {alert.active && (
                    <span className="text-[10px] uppercase font-bold">On Air</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInstantLive((v) => !v);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium min-h-[44px] ${
                    instantLive
                      ? "bg-slate-900 text-white dark:bg-white dark:text-neutral-950"
                      : "text-slate-700 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Radio className="w-4 h-4 text-current" />
                    {instantLive ? "Instant Live" : "Staged Preview"}
                  </span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 space-y-0.5">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-neutral-500 mb-1">
                  Outputs
                </div>
                {renderOutputsMenuItems(() => setMobileNavOpen(false))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT SHELL */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* CONSOLIDATED DESKTOP BROADCAST TOP HEADER BAR */}
        <header className="hidden lg:flex relative z-40 shrink-0 h-14 px-4 sm:px-5 items-center justify-between gap-3 border-b border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-1 shrink-0">
              <select
                value={activeService?.id ?? ""}
                onChange={(e) => switchActiveService(e.target.value)}
                aria-label="Active Service Plan"
                className="bg-transparent px-2 py-1 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none max-w-[155px] xl:max-w-[200px] truncate shrink-0"
              >
                {services.map((svc) => (
                  <option
                    key={svc.id}
                    value={svc.id}
                    className="bg-white dark:bg-neutral-900"
                  >
                    {svc.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowServiceModal(true)}
                title="Manage & Create Service Plans"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-neutral-800 text-xs font-medium text-slate-600 dark:text-neutral-300 shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-current" />
                <span className="hidden xl:inline">Manage</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRunSheetModal(true)}
                title="Export Service Run Sheet & CCLI Summary"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-200/70 dark:hover:bg-neutral-800 text-xs font-medium text-slate-600 dark:text-neutral-300 shrink-0 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-current" />
                <span className="hidden 2xl:inline">Run Sheet</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              title="Quick Jump & Instant Scripture (Cmd/Ctrl + K)"
              aria-label="Quick Jump"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 text-xs text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition shrink-0 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-current" />
              <span className="hidden xl:inline">Quick Jump</span>
              <kbd className="text-[10px] font-mono px-1 py-0.2 rounded border border-slate-200 dark:border-neutral-700">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Screen Override Toggles */}
            <div className="inline-flex items-center rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-1 gap-0.5">
              <button
                type="button"
                onClick={() => togglePanic("black")}
                aria-label="Black Out Screen"
                className={`inline-flex items-center gap-1.5 px-2 xl:px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  panicMode === "black"
                    ? "bg-rose-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-800"
                }`}
                title="Black Out Screen (B)"
              >
                <EyeOff className="w-3.5 h-3.5 text-current" />
                <span className="hidden xl:inline">Black</span>
              </button>
              <button
                type="button"
                onClick={() => togglePanic("clear")}
                aria-label="Clear Text"
                className={`inline-flex items-center gap-1.5 px-2 xl:px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  panicMode === "clear"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-800"
                }`}
                title="Clear Text / Keep Background (C)"
              >
                <Eye className="w-3.5 h-3.5 text-current" />
                <span className="hidden xl:inline">Clear</span>
              </button>
              <button
                type="button"
                onClick={() => togglePanic("logo")}
                aria-label="Logo Slide"
                className={`inline-flex items-center gap-1.5 px-2 xl:px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  panicMode === "logo"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-800"
                }`}
                title="Welcome / Church Logo Slide (L)"
              >
                <Tv className="w-3.5 h-3.5 text-current" />
                <span className="hidden xl:inline">Logo</span>
              </button>

              {/* Audience Alert Popover */}
              <div ref={alertMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAlertPopoverOpen((v) => !v)}
                  aria-label="Audience Alert"
                  className={`inline-flex items-center gap-1.5 px-2 xl:px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    alert.active
                      ? "bg-rose-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-800"
                  }`}
                  title="Send Lower-Third Alert Ticker"
                >
                  <Bell className="w-3.5 h-3.5 text-current" />
                  <span className="hidden xl:inline">Alert</span>
                </button>
                {alertPopoverOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 shadow-2xl p-3 space-y-2.5 z-50">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Audience Alert Lower-Third
                    </div>
                    <input
                      type="text"
                      value={alertDraft}
                      onChange={(e) => setAlertDraft(e.target.value)}
                      placeholder="e.g. Parent #104 needed in Nursery"
                      className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                    />
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500 dark:text-neutral-400">
                        Auto-Clear:
                      </span>
                      <div className="inline-flex rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 p-0.5">
                        {([15, 30, null] as const).map((sec) => (
                          <button
                            key={sec ?? "manual"}
                            type="button"
                            onClick={() => setAlertAutoClear(sec)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                              alertAutoClear === sec
                                ? "bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-xs"
                                : "text-slate-500 dark:text-neutral-400"
                            }`}
                          >
                            {sec ? `${sec}s` : "Manual"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <select
                        value={alert.tone}
                        onChange={(e) =>
                          setAlert((prev) => ({
                            ...prev,
                            tone: e.target.value as "subtle" | "urgent",
                          }))
                        }
                        aria-label="Alert tone"
                        className="rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2 py-1 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="subtle">Subtle</option>
                        <option value="urgent">High Visibility</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setAlert((prev) => ({
                            ...prev,
                            active: !prev.active,
                            message: alertDraft.trim(),
                            autoClearSeconds: alertAutoClear,
                            activatedAt: Date.now(),
                          }));
                          setAlertPopoverOpen(false);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          alert.active
                            ? "bg-rose-600 text-white"
                            : "bg-blue-600 hover:bg-blue-700 text-white"
                        }`}
                      >
                        {alert.active ? "Hide Alert" : "Show Alert"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Outputs Dropdown */}
            <div ref={outputsMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setOutputsMenuOpen((v) => !v)}
                aria-expanded={outputsMenuOpen}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  outputsMenuOpen
                    ? "bg-slate-100 border-slate-300 text-slate-900 dark:bg-neutral-800 dark:border-neutral-600 dark:text-white"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-neutral-950 dark:border-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-800"
                }`}
              >
                <Monitor className="w-3.5 h-3.5 text-current" />
                <span className="hidden xl:inline">Outputs</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-current transition-transform ${
                    outputsMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {outputsMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 shadow-2xl p-1.5 z-50"
                >
                  {renderOutputsMenuItems(() => setOutputsMenuOpen(false))}
                </div>
              )}
            </div>

            {/* Instant Live Toggle */}
            <button
              type="button"
              onClick={() => setInstantLive((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                instantLive
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-neutral-950 dark:border-white"
                  : "bg-slate-50 text-slate-700 border-slate-200 dark:bg-neutral-950 dark:text-neutral-300 dark:border-neutral-800"
              }`}
              title="Toggle Instant Live vs Staged Preview"
            >
              <Radio className="w-3.5 h-3.5 text-current" />
              <span className="hidden lg:inline">
                {instantLive ? "Instant Live" : "Staged Preview"}
              </span>
              <span className="lg:hidden">{instantLive ? "Live" : "Staged"}</span>
            </button>
          </div>
        </header>

        {/* COMPACT MOBILE TOP BAR (< 768px): [AP ▾] [Service ▾] [⌘K] [Live dot] */}
        <header className="flex lg:hidden relative z-40 shrink-0 h-14 px-3 items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle navigation & tools menu"
              aria-expanded={mobileNavOpen}
              className="inline-flex items-center gap-1 px-2.5 h-9 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-neutral-950 font-extrabold text-xs shrink-0 active:scale-[0.98] transition"
            >
              <span>AP</span>
              <ChevronDown
                className={`w-3 h-3 text-current transition-transform ${
                  mobileNavOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            <select
              value={activeService?.id ?? ""}
              onChange={(e) => switchActiveService(e.target.value)}
              aria-label="Active Service Plan"
              className="min-w-0 flex-1 truncate bg-transparent text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
            >
              {services.map((svc) => (
                <option
                  key={svc.id}
                  value={svc.id}
                  className="bg-white dark:bg-neutral-900"
                >
                  {svc.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowCommandPalette(true)}
              aria-label="Quick Jump search"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-200 active:scale-[0.98] transition"
            >
              <Search className="w-4 h-4 text-current" />
            </button>
            <button
              type="button"
              onClick={() => setInstantLive((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg text-[11px] font-semibold border transition ${
                instantLive
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-neutral-950 dark:border-white"
                  : "bg-slate-50 text-slate-700 border-slate-200 dark:bg-neutral-950 dark:text-neutral-300 dark:border-neutral-800"
              }`}
              title="Toggle Instant Live vs Staged Preview"
            >
              <Radio className="w-3.5 h-3.5 text-current" />
              <span>{instantLive ? "Live" : "Staged"}</span>
            </button>
          </div>
        </header>

        {/* PINNED MOBILE 16:9 PROGRAM OUTPUT (~1/3 SCREEN) + NEXT STRIP (consistent across all mobile views) */}
        <div className="lg:hidden shrink-0 border-b border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 pt-2.5 pb-2.5 space-y-2">
          <div className="flex flex-col gap-2">
            <div className="aspect-video w-full max-w-[520px] max-h-[26vh] mx-auto rounded-xl overflow-hidden border border-slate-300 dark:border-neutral-700 bg-black relative shadow-sm">
              <ProjectionCanvas
                slide={currentLiveSlide}
                panicMode={panicMode}
                display={display}
                countdown={countdown}
                alert={alert}
              />
              <span
                className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                  panicMode === "black"
                    ? "bg-rose-600 text-white"
                    : "bg-neutral-950/85 text-white border border-white/15"
                }`}
              >
                {panicMode === "none" ? "PGM" : panicMode}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200/80 dark:border-neutral-800 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-neutral-300 overflow-hidden">
              <span className="font-semibold uppercase tracking-wider text-[9px] text-slate-400 dark:text-neutral-500 shrink-0">
                Next
              </span>
              <p className="truncate flex-1 min-w-0 leading-snug">
                {nextLiveSlide
                  ? `${nextLiveSlide.sectionShortLabel ?? nextLiveSlide.reference ?? ""} ${nextLiveSlide.text}`
                  : "End of item"}
              </p>
            </div>
          </div>

          {activeTab === "slides" && (
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
              {(
                [
                  { id: "slides", label: "Slides" },
                  { id: "order", label: "Service" },
                  { id: "bible", label: "Bible" },
                  { id: "library", label: "Songs" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileLiveTab(tab.id)}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition ${
                    mobileLiveTab === tab.id
                      ? "bg-white text-slate-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                      : "text-slate-600 dark:text-neutral-400"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* SCROLLABLE WORKSPACE BODY */}
        <div
          className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden"
          style={{ overflowAnchor: "none", scrollbarGutter: "stable" }}
        >
          <div className="w-full px-3 sm:px-5 pt-4 pb-24 lg:pb-6 space-y-4">
            {sectionMeta && (
              <div className="pb-1">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {sectionMeta.title}
                </h1>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  {sectionMeta.subtitle}
                </p>
              </div>
            )}

            {activeTab === "slides" && (
              <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 items-stretch lg:h-[calc(100vh-5.5rem)]">
                {/* LEFT COLUMN: Folder-Based Service Order (always open, uniform card) */}
                <section
                  className={`rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm overflow-hidden flex flex-col ${
                    mobileLiveTab === "order" ? "flex" : "hidden lg:flex"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-neutral-800 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        Service Order
                      </h2>
                      <span
                        title={`${serviceFolders.length} folders · ${flattenedLeaves.length} items`}
                        className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300 text-[11px] font-medium whitespace-nowrap shrink-0"
                      >
                        {flattenedLeaves.length} item
                        {flattenedLeaves.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingFolder({ mode: "create", parentFolderId: null })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-white dark:border-neutral-700 text-xs font-semibold transition shrink-0"
                    >
                      <FolderPlus className="w-3.5 h-3.5 text-current" />
                      + Folder
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 max-h-[calc(100vh-220px)] lg:max-h-none overflow-y-auto p-3">
                    <ServiceOrderTree
                      nodes={activeService?.items ?? []}
                      songs={songs}
                      previewItemId={previewItemId}
                      liveItemId={liveItemId}
                      targetFolderId={targetFolderId}
                      draggedNodeId={draggedNodeId}
                      onSelectTargetFolder={(folderId) =>
                        setTargetFolderId(folderId)
                      }
                      onToggleFolder={handleToggleFolder}
                      onSelectLeaf={(item, parentFolderId) => {
                        if (parentFolderId !== null) {
                          setTargetFolderId(parentFolderId);
                        }
                        selectServiceItem(item.id);
                        setMobileLiveTab("slides");
                      }}
                      onEditFolder={(folder) =>
                        setEditingFolder({ mode: "edit", folder })
                      }
                      onCreateSubfolder={(parentFolderId) =>
                        setEditingFolder({ mode: "create", parentFolderId })
                      }
                      onQuickAddInFolder={handleQuickAddInFolder}
                      onMoveStep={handleMoveNodeStep}
                      onDeleteNode={handleRemoveNode}
                      onDragStartNode={(nodeId) => setDraggedNodeId(nodeId)}
                      onDropOnNode={handleDropOnNode}
                    />
                  </div>

                  <div className="p-2.5 border-t border-slate-100 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 shrink-0">
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveTab("library")}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-neutral-200 text-[11px] font-medium"
                      >
                        <Music className="w-3 h-3 text-current" />
                        Song
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("bible")}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-neutral-200 text-[11px] font-medium"
                      >
                        <BookOpen className="w-3 h-3 text-current" />
                        Bible
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingCustomDeck({
                            itemId: "new",
                            folderId: targetFolderId,
                            deck: null,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-neutral-200 text-[11px] font-medium"
                      >
                        <Presentation className="w-3 h-3" />
                        Slides
                      </button>
                      <button
                        type="button"
                        disabled={importingDoc}
                        onClick={() => docImportInputRef.current?.click()}
                        title="Import .docx (Word) or .pptx (PowerPoint / Keynote)"
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-violet-300 text-[11px] font-medium disabled:opacity-50"
                      >
                        <FileUp className="w-3 h-3" />
                        {importingDoc ? "..." : "Import"}
                      </button>
                      <input
                        ref={docImportInputRef}
                        type="file"
                        accept=".docx,.pptx,.ppsx"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleQuickImportDocument(f);
                          e.target.value = "";
                        }}
                      />
                    </div>
                  </div>
                </section>

                {/* MOBILE-ONLY BIBLE & SONGS TABS */}
                {mobileLiveTab === "bible" && (
                  <div className="lg:hidden col-span-1">
                    <BiblePanel
                      inputRef={bibleInputRef}
                      folders={serviceFolders}
                      targetFolderId={targetFolderId}
                      onChangeTargetFolder={setTargetFolderId}
                      onProjectNow={(cfg) => {
                        handleProjectBibleNow(cfg);
                        setMobileLiveTab("slides");
                      }}
                      onAddToService={handleAddBibleToService}
                      hiddenSections={hiddenSections}
                      onToggleSection={toggleSection}
                    />
                  </div>
                )}

                {mobileLiveTab === "library" && (
                  <div className="lg:hidden col-span-1">
                    <LibraryPanel
                      songs={songs}
                      folders={serviceFolders}
                      targetFolderId={targetFolderId}
                      onChangeTargetFolder={setTargetFolderId}
                      onCreateSong={() => setEditingSong("new")}
                      onEditSong={(song) => setEditingSong(song)}
                      onDuplicateSong={handleDuplicateSong}
                      onDeleteSong={handleDeleteSong}
                      onAddSongToService={handleAddSongToService}
                      onCreateCustomDeck={() =>
                        setEditingCustomDeck({
                          itemId: "new",
                          folderId: targetFolderId,
                          deck: null,
                        })
                      }
                      onImportSongs={handleImportSongs}
                      hiddenSections={hiddenSections}
                      onToggleSection={toggleSection}
                    />
                  </div>
                )}

                {/* RIGHT AREA: Program/Next Console + Uniform 16:9 Slide Grid */}
                <div
                  className={`min-w-0 min-h-0 flex flex-col gap-4 lg:h-full ${
                    mobileLiveTab === "slides" ? "flex" : "hidden lg:flex"
                  }`}
                >
                  <SectionCard
                    sectionKey="live.activeOutput"
                    title="Active Item & Program Output"
                    isHidden={Boolean(hiddenSections["live.activeOutput"])}
                    onToggleHidden={toggleSection}
                    className={`hidden lg:block shrink-0 transition-[min-height] duration-300 ease-in-out ${
                      hiddenSections["live.activeOutput"]
                        ? "min-h-0"
                        : hiddenSections["live.slidesGrid"]
                          ? "min-h-[calc(100vh-9.95rem)]"
                          : "min-h-0"
                    }`}
                    headerActions={
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${
                          panicMode === "black"
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            panicMode === "black" ? "bg-white" : "bg-current"
                          }`}
                        />
                        {panicMode === "none" ? "On Air" : `Override: ${panicMode}`}
                      </span>
                    }
                  >
                    {/* Program Output ON TOP, Active Item details & controls neatly organized UNDER */}
                    <div className="flex flex-col gap-2.5 items-center">
                      <div className="w-full flex flex-col items-center gap-2">
                        <div
                          className={`aspect-video w-auto max-w-full mx-auto rounded-xl overflow-hidden border border-slate-300 dark:border-neutral-700 shadow-lg bg-black transition-[height] duration-300 ease-in-out ${
                            hiddenSections["live.slidesGrid"]
                              ? "h-[52vh]"
                              : "h-[28vh]"
                          }`}
                        >
                          <ProjectionCanvas
                            slide={currentLiveSlide}
                            panicMode={panicMode}
                            display={display}
                            countdown={countdown}
                            alert={alert}
                          />
                        </div>

                        <div
                          className={`w-full mx-auto rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 px-3.5 py-2 flex items-center justify-center gap-2 text-center transition-[max-width] duration-300 ease-in-out ${
                            hiddenSections["live.slidesGrid"]
                              ? "max-w-[960px]"
                              : "max-w-[760px]"
                          }`}
                        >
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 text-[9px] font-bold uppercase tracking-wider shrink-0">
                            Next
                          </span>
                          <p className="text-xs text-slate-600 dark:text-neutral-300 truncate">
                            {nextLiveSlide
                              ? `${nextLiveSlide.sectionShortLabel ?? nextLiveSlide.reference ? `[${nextLiveSlide.sectionShortLabel ?? nextLiveSlide.reference}] ` : ""}${nextLiveSlide.text}`
                              : "End of current item"}
                          </p>
                        </div>

                        {(countdown.active || alert.active) && (
                          <div className="flex flex-wrap justify-center gap-2">
                            {countdown.active && (
                              <button
                                type="button"
                                onClick={() => setActiveTab("tools")}
                                className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-100 text-slate-800 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700 text-[11px] font-mono font-semibold"
                              >
                                ⏱ {formatCountdown(countdown.remainingSeconds)}
                              </button>
                            )}
                            {alert.active && (
                              <button
                                type="button"
                                onClick={() =>
                                  setAlert((prev) => ({ ...prev, active: false }))
                                }
                                className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold"
                              >
                                Alert On Air (Click to Hide)
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div
                        className={`w-full mx-auto pt-2.5 border-t border-slate-100 dark:border-neutral-800 flex flex-col items-center text-center gap-2 transition-[max-width] duration-300 ease-in-out ${
                          hiddenSections["live.slidesGrid"]
                            ? "max-w-[960px]"
                            : "max-w-[760px]"
                        }`}
                      >
                        <div className="w-full space-y-1">
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            {previewLeafCtx?.parentFolderName && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700 text-[11px] font-medium">
                                <Folder className="w-3 h-3 text-current" />
                                {previewLeafCtx.parentFolderName}
                              </span>
                            )}
                            {previewItemId === "adhoc-bible" && (
                              <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700 text-[11px] font-medium">
                                Spontaneous Lookup
                              </span>
                            )}
                            {activeSongObj?.key && (
                              <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700 text-[11px] font-mono font-semibold">
                                Key {activeSongObj.key}
                              </span>
                            )}
                            {previewServiceItem?.type === "custom" &&
                              previewServiceItem.deck.sourceFileName && (
                                <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700 text-[11px] font-medium">
                                  Imported: {previewServiceItem.deck.sourceFileName}
                                </span>
                              )}
                          </div>

                          <h2 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white leading-snug">
                            {previewItemId === "adhoc-bible" && adhocBible
                              ? `Quick Scripture: ${adhocBible.reference}`
                              : previewServiceItem
                                ? getServiceItemTitle(previewServiceItem, songs)
                                : "Select an item from Service Order"}
                          </h2>

                          {activeSongObj && (
                            <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
                              {activeSongObj.author}
                              {activeSongObj.tempo ? ` · ${activeSongObj.tempo} BPM` : ""}
                              {activeSongObj.notes
                                ? ` · Cue: ${activeSongObj.notes}`
                                : ""}
                            </p>
                          )}
                        </div>

                        {/* Focused Live Performance Toolbar */}
                        <div className="w-full flex flex-wrap items-center justify-center gap-2">
                          {activeSongObj && (
                            <>
                              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 p-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleTransposeActiveSong(-1)}
                                  title="Transpose song key down 1 semitone"
                                  className="px-2.5 py-1 rounded text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800"
                                >
                                  −1 Key
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTransposeActiveSong(1)}
                                  title="Transpose song key up 1 semitone"
                                  className="px-2.5 py-1 rounded text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800"
                                >
                                  +1 Key
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => setEditingSong(activeSongObj)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100 border border-slate-200 dark:border-neutral-700"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-current" />
                                Edit Song
                              </button>
                            </>
                          )}

                          {previewServiceItem?.type === "custom" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingCustomDeck({
                                    itemId: previewServiceItem.id,
                                    deck: previewServiceItem.deck,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100 border border-slate-200 dark:border-neutral-700"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-current" />
                                Edit Slides
                              </button>
                              {previewSlides.length > 1 && (
                                <div className="inline-flex flex-wrap items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setAutoLoopActive((v) => !v)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                                      autoLoopActive
                                        ? "bg-blue-600 text-white border-slate-400 dark:border-neutral-400"
                                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700"
                                    }`}
                                  >
                                    {autoLoopActive ? (
                                      <Pause className="w-3.5 h-3.5 text-current" />
                                    ) : (
                                      <Play className="w-3.5 h-3.5 text-current" />
                                    )}
                                    {autoLoopActive ? "Auto-Advancing" : "Auto-Advance"}
                                  </button>
                                  <select
                                    value={autoAdvanceInterval}
                                    onChange={(e) =>
                                      setAutoAdvanceInterval(
                                        Number(e.target.value) as 5 | 8 | 12 | 15
                                      )
                                    }
                                    aria-label="Auto-advance interval"
                                    className="rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-800 dark:text-neutral-200"
                                  >
                                    <option value={5}>5s</option>
                                    <option value={8}>8s</option>
                                    <option value={12}>12s</option>
                                    <option value={15}>15s</option>
                                  </select>
                                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300 cursor-pointer px-1">
                                    <input
                                      type="checkbox"
                                      checked={autoAdvanceLoop}
                                      onChange={(e) =>
                                        setAutoAdvanceLoop(e.target.checked)
                                      }
                                      className="rounded accent-blue-600"
                                    />
                                    Loop
                                  </label>
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {uniqueSongSectionJumps.length > 0 && (
                          <div className="w-full flex flex-wrap items-center justify-center gap-1.5 pt-2 border-t border-slate-100 dark:border-neutral-800">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mr-1">
                              Jump:
                            </span>
                            {uniqueSongSectionJumps.map((jump) => {
                              const activeJump =
                                previewSlides[clampedPreviewIndex]?.sectionId ===
                                jump.sectionId;
                              return (
                                <button
                                  key={jump.sectionId}
                                  type="button"
                                  onClick={() => selectSlideAt(jump.slideIndex)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                                    activeJump
                                      ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-neutral-950 dark:border-white shadow-xs"
                                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-neutral-950 dark:text-neutral-200 dark:border-neutral-700 dark:hover:bg-neutral-800"
                                  }`}
                                >
                                  {jump.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {activeBiblePassage && (
                          <div className="w-full flex flex-wrap items-center justify-center gap-3 pt-3 border-t border-slate-100 dark:border-neutral-800">
                            <div className="inline-flex flex-wrap rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                              {getAllBibleVersions().map((ver) => (
                                <button
                                  key={ver.id}
                                  type="button"
                                  onClick={() =>
                                    handleUpdateActiveBibleConfig({
                                      versionId: ver.id,
                                    })
                                  }
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                                    activeBiblePassage.versionId === ver.id
                                      ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                                      : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                                  }`}
                                >
                                  {ver.name}
                                </button>
                              ))}
                            </div>

                            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300">
                              <Languages className="w-3.5 h-3.5 text-current" />
                              <select
                                value={activeBiblePassage.parallelVersionId ?? ""}
                                onChange={(e) =>
                                  handleUpdateActiveBibleConfig({
                                    parallelVersionId: e.target.value
                                      ? (e.target.value as BibleVersionId)
                                      : null,
                                  })
                                }
                                className="rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2 py-1 text-xs text-slate-900 dark:text-white"
                              >
                                <option value="">Single Language</option>
                                {getAllBibleVersions()
                                  .filter(
                                    (v) => v.id !== activeBiblePassage.versionId
                                  )
                                  .map((v) => (
                                    <option key={v.id} value={v.id}>
                                      + {v.name}
                                    </option>
                                  ))}
                              </select>
                            </label>
                          </div>
                        )}
                      </div>
                    </div>
                  </SectionCard>

                  {/* MOBILE COMPACT ACTION CARD FOR ACTIVE SONG */}
                  {activeSongObj && (
                    <div className="lg:hidden rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 p-0.5">
                          <button
                            type="button"
                            onClick={() => handleTransposeActiveSong(-1)}
                            aria-label="Transpose key down"
                            className="min-h-[34px] px-2.5 rounded-md text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-200/70 dark:hover:bg-neutral-800"
                          >
                            −1
                          </button>
                          <span className="px-2.5 text-[11px] font-mono font-semibold text-slate-900 dark:text-white">
                            {activeSongObj.key ? `Key ${activeSongObj.key}` : "Key"}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleTransposeActiveSong(1)}
                            aria-label="Transpose key up"
                            className="min-h-[34px] px-2.5 rounded-md text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-200/70 dark:hover:bg-neutral-800"
                          >
                            +1
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setEditingSong(activeSongObj)}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-current" />
                          Edit Song
                        </button>
                      </div>

                      {uniqueSongSectionJumps.length > 0 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 dark:border-neutral-800">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 shrink-0 mr-0.5">
                            Jump
                          </span>
                          {uniqueSongSectionJumps.map((jump) => {
                            const activeJump =
                              previewSlides[clampedPreviewIndex]?.sectionId ===
                              jump.sectionId;
                            return (
                              <button
                                key={jump.sectionId}
                                type="button"
                                onClick={() => selectSlideAt(jump.slideIndex)}
                                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border shrink-0 transition ${
                                  activeJump
                                    ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-neutral-950 dark:border-white"
                                    : "bg-slate-50 text-slate-700 border-slate-200 dark:bg-neutral-950 dark:text-neutral-200 dark:border-neutral-700"
                                }`}
                              >
                                {jump.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* UNIFORM 16:9 SLIDE MINI-CARDS GRID (aligns flush with Service Order bottom when Active Item is open) */}
                  <SectionCard
                    sectionKey="live.slidesGrid"
                    title="Slides"
                    isHidden={Boolean(hiddenSections["live.slidesGrid"])}
                    onToggleHidden={toggleSection}
                    className={
                      !hiddenSections["live.activeOutput"]
                        ? "shrink-0 mt-auto"
                        : "shrink-0"
                    }
                    badge={
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300 text-[11px] font-mono shrink-0">
                        {previewSlides.length > 0
                          ? `${(instantLive ? clampedLiveIndex : clampedPreviewIndex) + 1} / ${previewSlides.length}`
                          : "0 / 0"}
                      </span>
                    }
                    headerActions={
                      !instantLive ? (
                        <button
                          type="button"
                          onClick={pushPreviewToLive}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 text-current" />
                          Take Live
                        </button>
                      ) : undefined
                    }
                  >
                    {previewSlides.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 dark:border-neutral-800 p-6 text-center space-y-1.5">
                        <p className="text-sm text-slate-700 dark:text-neutral-300 font-medium">
                          No slides selected
                        </p>
                        <p className="text-xs text-slate-500 dark:text-neutral-400">
                          Pick a song, scripture, or presentation from Service Order, or import a .docx / .pptx deck.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 lg:max-h-[260px] lg:overflow-y-auto lg:pr-0.5">
                        {previewSlides.map((slide, idx) => {
                          const isPreviewActive = idx === clampedPreviewIndex;
                          const isLiveActive =
                            liveItemId === previewItemId &&
                            idx === clampedLiveIndex;
                          const sectionTitle =
                            slide.sectionLabel ?? slide.reference ?? "Slide";

                          return (
                            <button
                              key={slide.id}
                              type="button"
                              onClick={() => selectSlideAt(idx)}
                              className={`aspect-video w-full text-left rounded-xl p-3 flex flex-col justify-between gap-1.5 transition overflow-hidden ${
                                isLiveActive
                                  ? "border-2 border-slate-400 dark:border-neutral-400 ring-2 ring-slate-400/25 dark:ring-white/15 bg-white dark:bg-neutral-800 dark:border-white dark:ring-4 dark:ring-white/15 shadow-md"
                                  : isPreviewActive
                                    ? "border-2 border-slate-400 bg-slate-50 dark:bg-neutral-800/80 dark:border-neutral-400"
                                    : "border border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:bg-neutral-950 dark:border-neutral-800 dark:hover:border-neutral-600"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 w-full shrink-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                                      isLiveActive
                                        ? "bg-blue-600 text-white dark:bg-white dark:text-neutral-950"
                                        : "bg-slate-200/80 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300"
                                    }`}
                                  >
                                    {idx + 1}
                                  </span>
                                  <span className="text-[11px] font-semibold text-slate-600 dark:text-neutral-300 truncate">
                                    {sectionTitle}
                                  </span>
                                </div>
                                {isLiveActive ? (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold uppercase tracking-wider shrink-0">
                                    Live
                                  </span>
                                ) : isPreviewActive ? (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 dark:bg-neutral-700 dark:text-neutral-200 text-[9px] font-bold uppercase tracking-wider shrink-0">
                                    Prev
                                  </span>
                                ) : null}
                              </div>

                              <div className="flex-1 min-h-0 flex flex-col justify-center gap-1 overflow-hidden">
                                {slide.heading && (
                                  <div className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                                    {slide.heading}
                                  </div>
                                )}
                                <p
                                  className={`text-xs whitespace-pre-line line-clamp-4 leading-snug ${
                                    isLiveActive
                                      ? "text-slate-900 dark:text-white font-semibold"
                                      : "text-slate-700 dark:text-neutral-300"
                                  }`}
                                >
                                  {slide.text}
                                </p>
                                {slide.secondaryText && (
                                  <p className="text-[10px] text-slate-500 dark:text-neutral-400 truncate border-t border-slate-200 dark:border-neutral-800 pt-1">
                                    {slide.secondaryLabel}: {slide.secondaryText}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 hidden lg:flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => stepSlide(-1)}
                          disabled={
                            instantLive
                              ? clampedLiveIndex <= 0
                              : clampedPreviewIndex <= 0
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 disabled:opacity-35 text-xs font-semibold text-slate-800 dark:text-white border border-slate-200 dark:border-neutral-700"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={() => stepSlide(1)}
                          disabled={
                            instantLive
                              ? clampedLiveIndex >= liveSlides.length - 1
                              : clampedPreviewIndex >= previewSlides.length - 1
                          }
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-35 text-xs font-semibold text-white shadow-sm"
                        >
                          Next
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      {activeJumpItemIndex >= 0 &&
                        activeJumpItemIndex < flattenedLeaves.length - 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              selectServiceItem(
                                flattenedLeaves[activeJumpItemIndex + 1].item.id
                              )
                            }
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                          >
                            Next in Service:{" "}
                            {getServiceItemTitle(
                              flattenedLeaves[activeJumpItemIndex + 1].item,
                              songs
                            )}{" "}
                            →
                          </button>
                        )}
                    </div>
                  </SectionCard>
                </div>
              </div>
            )}

          {activeTab === "bible" && (
            <BiblePanel
              inputRef={bibleInputRef}
              folders={serviceFolders}
              targetFolderId={targetFolderId}
              onChangeTargetFolder={setTargetFolderId}
              onProjectNow={handleProjectBibleNow}
              onAddToService={handleAddBibleToService}
              hiddenSections={hiddenSections}
              onToggleSection={toggleSection}
            />
          )}

          {activeTab === "library" && (
            <LibraryPanel
              songs={songs}
              folders={serviceFolders}
              targetFolderId={targetFolderId}
              onChangeTargetFolder={setTargetFolderId}
              onCreateSong={() => setEditingSong("new")}
              onEditSong={(song) => setEditingSong(song)}
              onDuplicateSong={handleDuplicateSong}
              onDeleteSong={handleDeleteSong}
              onAddSongToService={handleAddSongToService}
              onCreateCustomDeck={() =>
                setEditingCustomDeck({
                  itemId: "new",
                  folderId: targetFolderId,
                  deck: null,
                })
              }
              onImportSongs={handleImportSongs}
              hiddenSections={hiddenSections}
              onToggleSection={toggleSection}
            />
          )}

          {activeTab === "tools" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <SectionCard
                sectionKey="tools.countdown"
                title="Pre-Service Countdown"
                icon={
                  <Clock className="w-4 h-4 text-current" />
                }
                headerActions={
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={countdown.active}
                      onChange={(e) =>
                        setCountdown((prev) => ({
                          ...prev,
                          active: e.target.checked,
                          updatedAt: Date.now(),
                        }))
                      }
                      className="rounded accent-blue-600"
                    />
                    Show on Output
                  </label>
                }
                isHidden={Boolean(hiddenSections["tools.countdown"])}
                onToggleHidden={toggleSection}
              >

                <div className="flex items-center justify-between bg-slate-50 dark:bg-neutral-950 rounded-xl px-4 py-3 border border-slate-200 dark:border-neutral-800">
                  <span className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatCountdown(countdown.remainingSeconds)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCountdown((prev) => ({
                          ...prev,
                          active: true,
                          running: !prev.running,
                          updatedAt: Date.now(),
                        }))
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
                        countdown.running
                          ? "bg-amber-500 text-neutral-950"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      }`}
                    >
                      {countdown.running ? "Pause" : "Start Timer"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCountdown((prev) => ({
                          ...prev,
                          running: false,
                          remainingSeconds: prev.totalSeconds,
                          updatedAt: Date.now(),
                        }))
                      }
                      className="p-2 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                      title="Reset timer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                  {[3, 5, 10].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        setCountdown((prev) => ({
                          ...prev,
                          active: true,
                          running: false,
                          totalSeconds: mins * 60,
                          remainingSeconds: mins * 60,
                          updatedAt: Date.now(),
                        }))
                      }
                      className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                        countdown.totalSeconds === mins * 60
                          ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                          : "text-slate-600 dark:text-neutral-400"
                      }`}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </SectionCard>

              <SectionCard
                sectionKey="tools.alert"
                title="Nursery / Urgent Alert Overlay"
                icon={
                  <Bell className="w-4 h-4 text-current" />
                }
                badge={
                  alert.active ? (
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40 text-[10px] font-bold uppercase">
                      On Air
                    </span>
                  ) : undefined
                }
                isHidden={Boolean(hiddenSections["tools.alert"])}
                onToggleHidden={toggleSection}
              >

                <input
                  type="text"
                  value={alertDraft}
                  onChange={(e) => setAlertDraft(e.target.value)}
                  placeholder="e.g. Parent #104 needed in Nursery"
                  className="w-full rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />

                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                    {(
                      [
                        { id: "urgent", label: "Urgent Amber" },
                        { id: "subtle", label: "Subtle Dark" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAlert((prev) => ({ ...prev, tone: opt.id }))
                        }
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                          alert.tone === opt.id
                            ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                            : "text-slate-600 dark:text-neutral-400"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setAlert((prev) => ({
                        ...prev,
                        active: !prev.active,
                        message: alertDraft.trim(),
                      }))
                    }
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                      alert.active
                        ? "bg-rose-600 hover:bg-rose-700 text-white"
                        : "bg-blue-600 hover:bg-blue-700 text-white"
                    }`}
                  >
                    {alert.active ? "Hide Alert" : "Show Alert"}
                  </button>
                </div>
              </SectionCard>

              <SectionCard
                sectionKey="tools.stage"
                title="Stage Confidence Monitor Chords"
                className="md:col-span-2"
                headerActions={
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stageShowChords}
                      onChange={(e) => setStageShowChords(e.target.checked)}
                      className="rounded accent-blue-600 w-4 h-4"
                    />
                    Show Chords on Stage
                  </label>
                }
                isHidden={Boolean(hiddenSections["tools.stage"])}
                onToggleHidden={toggleSection}
              >
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Show inline ChordPro tags ([G], [C], [D]) above lyrics on the{" "}
                  <code className="text-sky-600 dark:text-sky-400">/stage</code>{" "}
                  display while keeping Audience slides clean.
                </p>
              </SectionCard>
            </div>
          )}

          {activeTab === "themes" && (
            <ThemesSettingsPanel
              display={display}
              uiMode={uiMode}
              onChangeUiMode={setAndPersistUiMode}
              onUpdateDisplay={(patch) =>
                setDisplay((prev) => ({ ...prev, ...patch }))
              }
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetWorkspace={handleResetWorkspace}
              hiddenSections={hiddenSections}
              onToggleSection={toggleSection}
            />
          )}
        </div>
        </div>

        {/* STICKY MOBILE BOTTOM THUMB-BAR (min 44px tap targets) */}
        {activeTab === "slides" && (
          <div className="lg:hidden shrink-0 border-t border-slate-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 backdrop-blur px-2 py-2 grid grid-cols-4 gap-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              disabled={
                instantLive
                  ? clampedLiveIndex <= 0
                  : clampedPreviewIndex <= 0
              }
              className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 text-xs font-bold text-slate-900 dark:text-white disabled:opacity-35 active:scale-[0.98] transition"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => stepSlide(1)}
              disabled={
                instantLive
                  ? clampedLiveIndex >= liveSlides.length - 1
                  : clampedPreviewIndex >= previewSlides.length - 1
              }
              className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-35 active:scale-[0.98] transition shadow-sm"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => togglePanic("black")}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl text-xs font-bold border active:scale-[0.98] transition ${
                panicMode === "black"
                  ? "bg-rose-600 text-white border-rose-600"
                  : "bg-slate-50 text-slate-800 border-slate-200 dark:bg-neutral-950 dark:text-neutral-200 dark:border-neutral-700"
              }`}
            >
              <EyeOff className="w-4 h-4" />
              Black
            </button>
            <button
              type="button"
              onClick={() => togglePanic("clear")}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl text-xs font-bold border active:scale-[0.98] transition ${
                panicMode === "clear"
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-neutral-950 dark:border-white"
                  : "bg-slate-50 text-slate-800 border-slate-200 dark:bg-neutral-950 dark:text-neutral-200 dark:border-neutral-700"
              }`}
            >
              <Eye className="w-4 h-4 text-current" />
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Modals */}
      {editingSong && (
        <SongEditorModal
          song={editingSong === "new" ? null : editingSong}
          onSave={handleSaveSong}
          onClose={() => setEditingSong(null)}
        />
      )}

      {editingCustomDeck && (
        <CustomSlideEditorModal
          deck={editingCustomDeck.deck}
          onSave={handleSaveCustomDeck}
          onClose={() => setEditingCustomDeck(null)}
        />
      )}

      {editingFolder && (
        <FolderEditorModal
          folder={editingFolder.mode === "edit" ? editingFolder.folder : null}
          customThemes={display.customThemes}
          parentFolderName={
            editingFolder.mode === "create" && editingFolder.parentFolderId
              ? serviceFolders.find(
                  (f) => f.id === editingFolder.parentFolderId
                )?.name ?? null
              : null
          }
          onSave={handleSaveFolder}
          onClose={() => setEditingFolder(null)}
        />
      )}

      {showServiceModal && (
        <ServicePlanModal
          services={services}
          activeServiceId={activeService?.id ?? ""}
          onSelectService={switchActiveService}
          onCreateService={handleCreateService}
          onRenameService={handleRenameService}
          onDuplicateService={handleDuplicateService}
          onDeleteService={handleDeleteService}
          onClose={() => setShowServiceModal(false)}
        />
      )}

      {showCommandPalette && (
        <CommandPaletteModal
          songs={songs}
          folders={serviceFolders}
          defaultFolderId={targetFolderId}
          onProjectScriptureNow={handleProjectBibleNow}
          onAddScriptureToFolder={handleAddBibleToService}
          onJumpToSongNow={(songId) => {
            const existing = flattenedLeaves.find(
              (l) => l.item.type === "song" && l.item.songId === songId
            );
            if (existing) {
              selectServiceItem(existing.item.id);
              setActiveTab("slides");
            } else {
              handleAddSongToService(songId, targetFolderId);
              setActiveTab("slides");
            }
          }}
          onAddSongToFolder={handleAddSongToService}
          onClose={() => setShowCommandPalette(false)}
        />
      )}

      {showRunSheetModal && activeService && (
        <RunSheetModal
          service={activeService}
          songs={songs}
          onClose={() => setShowRunSheetModal(false)}
        />
      )}

      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="w-5 h-5 text-current" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Live Operator Shortcuts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ["→ / ↓ / Space", "Next slide"],
                ["← / ↑", "Previous slide"],
                ["1 – 9", "Jump directly to slide #1–9"],
                ["Enter", "Take previewed slide Live (in Staged mode)"],
                ["B", "Toggle Black Out screen"],
                ["C", "Toggle Clear Text (keep background)"],
                ["L", "Toggle Church Welcome / Logo slide"],
                ["Esc", "Clear active panic mode"],
                ["Cmd/Ctrl + K", "Focus instant Bible Lookup bar"],
              ].map(([key, desc]) => (
                <div
                  key={key}
                  className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-neutral-800"
                >
                  <span className="text-slate-600 dark:text-neutral-300">{desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 font-mono text-blue-700 dark:text-neutral-200">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white border border-neutral-700 dark:border-neutral-200 text-xs font-medium text-white dark:text-neutral-950 shadow-xl">
          <span>{toastMessage}</span>
          {undoAction && (
            <button
              type="button"
              onClick={() => {
                undoAction.restore();
                setUndoAction(null);
              }}
              className="px-2.5 py-0.5 rounded-full bg-amber-400 text-neutral-950 font-bold hover:bg-amber-300 transition"
            >
              {undoAction.label}
            </button>
          )}
          {blockedPopupPath && (
            <a
              href={blockedPopupPath}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-bold hover:bg-blue-500 transition"
            >
              Open {blockedPopupPath} ↗
            </a>
          )}
        </div>
      )}
    </div>
  );
}
