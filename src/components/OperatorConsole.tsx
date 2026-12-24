"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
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
  Moon,
  Music,
  Pause,
  Play,
  Plus,
  Presentation,
  Radio,
  RotateCcw,
  Settings,
  Sliders,
  Smartphone,
  Sun,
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
import { CustomSlideEditorModal } from "./CustomSlideEditorModal";
import { FolderEditorModal } from "./FolderEditorModal";
import { LibraryPanel } from "./LibraryPanel";
import { ProjectionCanvas } from "./ProjectionCanvas";
import { SectionCard } from "./SectionCard";
import { ServiceOrderTree } from "./ServiceOrderTree";
import { ServicePlanModal } from "./ServicePlanModal";
import { SongEditorModal } from "./SongEditorModal";
import { ThemesSettingsPanel } from "./ThemesSettingsPanel";

type NavSection = "slides" | "bible" | "library" | "tools" | "themes";
type UiColorMode = "light" | "dark";

const UI_THEME_STORAGE_KEY = "church-presenter:ui-mode:v1";
const HIDDEN_SECTIONS_STORAGE_KEY = "apostle-paul:hidden-sections:v1";

const SECTION_META: Record<
  NavSection,
  { title: string; subtitle: string }
> = {
  slides: {
    title: "Live Service",
    subtitle:
      "Organize folders, jump directly to song sections or scripture, import Word/PowerPoint decks, and control the audience screen.",
  },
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
      "Customize sanctuary projection themes, live motion backdrops, typography, welcome slides, and JSON backups.",
  },
};

export function OperatorConsole() {
  const [hydrated, setHydrated] = useState(false);
  const [uiMode, setUiMode] = useState<UiColorMode>("light");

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
  const latestSyncStateRef = useRef<LiveSyncState | null>(null);
  const quotaWarnedRef = useRef(false);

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
      document.documentElement.classList.remove("dark");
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
    const activeDeck =
      liveServiceItem?.type === "custom" ? liveServiceItem.deck : null;
    const delaySec = activeDeck?.autoAdvanceSeconds || 8;
    if (liveSlides.length <= 1) return;

    const interval = setInterval(() => {
      setLiveSlideIndex((prev) => (prev + 1) % liveSlides.length);
      if (instantLive) {
        setPreviewSlideIndex((prev) => (prev + 1) % liveSlides.length);
      }
    }, delaySec * 1000);

    return () => clearInterval(interval);
  }, [autoLoopActive, liveServiceItem, liveSlides.length, instantLive]);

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
        setActiveTab("bible");
        setTimeout(() => bibleInputRef.current?.focus(), 40);
        return;
      }

      if (
        isEditing ||
        editingSong ||
        editingCustomDeck ||
        editingFolder ||
        showServiceModal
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
      return [saved, ...prev];
    });
    setEditingSong(null);
    showToast(`Saved "${saved.title}"`);
  };

  const handleDuplicateSong = (song: Song) => {
    const copy: Song = {
      ...song,
      id: `song-${Date.now()}`,
      title: `${song.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setSongs((prev) => [copy, ...prev]);
    showToast(`Duplicated "${song.title}"`);
  };

  const handleImportSongs = (imported: Song[]) => {
    setSongs((prev) => [...imported, ...prev]);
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

  const sectionMeta = SECTION_META[activeTab];

  return (
    <div className="h-screen flex bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-neutral-100 overflow-hidden">
      {/* LEFT NAVIGATION RAIL */}
      <aside className="w-60 shrink-0 border-r border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-col justify-between p-4">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2 pt-1">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-neutral-950 border border-slate-900 dark:border-white flex items-center justify-center shadow-sm font-extrabold text-xs tracking-tight shrink-0">
              AP
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Apostle Paul
            </span>
          </div>

          <nav className="space-y-1">
            {(
              [
                { id: "slides", label: "Live Service", icon: Presentation },
                { id: "bible", label: "Bible Lookup", icon: BookOpen },
                { id: "library", label: "Song Library", icon: Music },
                { id: "tools", label: "Service Tools", icon: Sliders },
                { id: "themes", label: "Settings & Themes", icon: Settings },
              ] as const
            ).map((item) => {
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
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.id === "tools" && (countdown.active || alert.active) && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-neutral-800">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => openDisplayWindow("/projector", "ChurchProjector")}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white transition"
            >
              <span className="flex items-center gap-2.5">
                <Monitor className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                Projector Window
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => openDisplayWindow("/stage", "ChurchStageMonitor")}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white transition"
            >
              <span className="flex items-center gap-2.5">
                <Presentation className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                Stage Monitor
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => openDisplayWindow("/lower-thirds", "ChurchLowerThirds")}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white transition"
            >
              <span className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                OBS Lower-3rds
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => openDisplayWindow("/remote", "ApostlePaulRemote")}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white transition"
            >
              <span className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-violet-500 dark:text-violet-400" />
                LAN Remote
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800/60 dark:hover:text-white transition"
            >
              <span className="flex items-center gap-2.5">
                <HelpCircle className="w-4 h-4 text-slate-400" />
                Shortcuts
              </span>
              <kbd className="text-[10px] text-slate-400 font-mono">?</kbd>
            </button>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setAndPersistUiMode("light")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                uiMode === "light"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setAndPersistUiMode("dark")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                uiMode === "dark"
                  ? "bg-neutral-800 text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-neutral-300" />
              Dark
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT CANVAS */}
      <div
        className="flex-1 min-w-0 overflow-y-auto"
        style={{ overflowAnchor: "none", scrollbarGutter: "stable" }}
      >
        <div className="max-w-[1360px] mx-auto px-6 pt-6 pb-28 space-y-5">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {sectionMeta.title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1">
                {sectionMeta.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-1 shadow-sm">
                <select
                  value={activeService?.id ?? ""}
                  onChange={(e) => switchActiveService(e.target.value)}
                  aria-label="Active Service Plan"
                  className="bg-transparent px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none"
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
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-neutral-800 text-xs font-medium text-slate-600 dark:text-neutral-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Manage</span>
                </button>
              </div>

              <div className="inline-flex items-center rounded-xl bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-1 gap-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => togglePanic("black")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    panicMode === "black"
                      ? "bg-rose-600 text-white"
                      : "text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  }`}
                  title="Black Out Screen (B)"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  Black
                </button>
                <button
                  type="button"
                  onClick={() => togglePanic("clear")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    panicMode === "clear"
                      ? "bg-amber-500 text-neutral-950"
                      : "text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  }`}
                  title="Clear Text / Keep Background (C)"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => togglePanic("logo")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                    panicMode === "logo"
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  }`}
                  title="Welcome / Church Logo Slide (L)"
                >
                  <Tv className="w-3.5 h-3.5" />
                  Logo
                </button>
              </div>

              <button
                type="button"
                onClick={() => setInstantLive((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border shadow-sm transition ${
                  instantLive
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/40"
                    : "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/40"
                }`}
                title="Toggle Instant Live vs Staged Preview"
              >
                <Radio className="w-3.5 h-3.5" />
                {instantLive ? "Instant Live" : "Staged Preview"}
              </button>
            </div>
          </header>

          {activeTab === "slides" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* LEFT CARD: Folder-Based Service Order */}
              <SectionCard
                sectionKey="live.serviceOrder"
                title="Service Order"
                noBodyPadding
                badge={
                  <span
                    title={`${serviceFolders.length} folders · ${flattenedLeaves.length} items`}
                    className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300 text-[11px] font-medium whitespace-nowrap shrink-0"
                  >
                    {flattenedLeaves.length} item
                    {flattenedLeaves.length === 1 ? "" : "s"}
                  </span>
                }
                headerActions={
                  <button
                    type="button"
                    onClick={() =>
                      setEditingFolder({ mode: "create", parentFolderId: null })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-white dark:border-neutral-700 text-xs font-semibold transition"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    + Folder
                  </button>
                }
                isHidden={Boolean(hiddenSections["live.serviceOrder"])}
                onToggleHidden={toggleSection}
                className="xl:col-span-4"
              >
                <div className="max-h-[calc(100vh-305px)] overflow-y-auto p-3">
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

                <div className="p-3 border-t border-slate-100 dark:border-neutral-800 space-y-2 bg-slate-50/70 dark:bg-neutral-950 rounded-b-2xl">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500 dark:text-neutral-400 inline-flex items-center gap-1 shrink-0">
                      <Folder className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                      Adding into:
                    </span>
                    <select
                      value={targetFolderId ?? ""}
                      onChange={(e) => setTargetFolderId(e.target.value || null)}
                      aria-label="Target folder for new items"
                      className="min-w-0 flex-1 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-2 py-1 text-[11px] font-medium text-slate-800 dark:text-white focus:outline-none focus:border-blue-500"
                    >
                      {serviceFolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {"— ".repeat(f.depth)}
                          {f.name}
                        </option>
                      ))}
                      <option value="">Service Root</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab("library")}
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-amber-300 text-[11px] font-medium"
                    >
                      <Music className="w-3 h-3" />
                      Song
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("bible")}
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-sky-300 text-[11px] font-medium"
                    >
                      <BookOpen className="w-3 h-3" />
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
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:border-neutral-700 dark:text-emerald-300 text-[11px] font-medium"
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
              </SectionCard>

              {/* RIGHT AREA: Calm Stacked Cards */}
              <div className="xl:col-span-8 space-y-5">
                <SectionCard
                  sectionKey="live.activeOutput"
                  title="Active Item & Output"
                  isHidden={Boolean(hiddenSections["live.activeOutput"])}
                  onToggleHidden={toggleSection}
                >
                  <div className="flex flex-col md:flex-row gap-5 items-stretch">
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {previewLeafCtx?.parentFolderName && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35 text-[11px] font-semibold">
                              <Folder className="w-3 h-3" />
                              {previewLeafCtx.parentFolderName}
                            </span>
                          )}
                          {previewItemId === "adhoc-bible" && (
                            <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/35 text-[11px] font-semibold">
                              Spontaneous Lookup
                            </span>
                          )}
                          {activeSongObj?.key && (
                            <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35 text-[11px] font-semibold">
                              Key {activeSongObj.key}
                            </span>
                          )}
                          {previewServiceItem?.type === "custom" &&
                            previewServiceItem.deck.sourceFileName && (
                              <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35 text-[11px] font-semibold">
                                Imported: {previewServiceItem.deck.sourceFileName}
                              </span>
                            )}
                        </div>

                        <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                          {previewItemId === "adhoc-bible" && adhocBible
                            ? `Quick Scripture: ${adhocBible.reference}`
                            : previewServiceItem
                              ? getServiceItemTitle(previewServiceItem, songs)
                              : "Select an item from Service Order"}
                        </h2>

                        {activeSongObj && (
                          <p className="text-xs text-slate-500 dark:text-neutral-400">
                            {activeSongObj.author}
                            {activeSongObj.tempo ? ` · ${activeSongObj.tempo} BPM` : ""}
                            {activeSongObj.notes
                              ? ` · Cue: ${activeSongObj.notes}`
                              : ""}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {previewServiceItem && (
                          <>
                            {serviceFolders.length > 0 && (
                              <select
                                value={previewLeafCtx?.parentFolderId ?? ""}
                                onChange={(e) =>
                                  handleMoveActiveItemToFolder(
                                    e.target.value || null
                                  )
                                }
                                title="Move item to folder"
                                aria-label="Move item to folder"
                                className="rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-neutral-200 focus:outline-none focus:border-blue-500"
                              >
                                {serviceFolders.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    Folder: {f.name}
                                  </option>
                                ))}
                                <option value="">Service Root</option>
                              </select>
                            )}
                            <select
                              value={previewServiceItem.themeOverrideId ?? ""}
                              onChange={(e) =>
                                handleSetActiveItemTheme(e.target.value || null)
                              }
                              title="Customize theme for this item"
                              aria-label="Item theme override"
                              className="rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-700 dark:text-neutral-200 focus:outline-none focus:border-blue-500"
                            >
                              <option value="">
                                {previewSlides.some((s) => s.richLayout)
                                  ? "Theme: Original Slide Design"
                                  : "Theme: Inherit"}
                              </option>
                              {getAllThemes(display.customThemes).map((t) => (
                                <option key={t.id} value={t.id}>
                                  Theme: {t.name}
                                  {isLiveTheme(t) ? " (Live)" : ""}
                                </option>
                              ))}
                            </select>
                          </>
                        )}

                        {activeSongObj && (
                          <>
                            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 p-0.5">
                              <button
                                type="button"
                                onClick={() => handleTransposeActiveSong(-1)}
                                title="Transpose song key down 1 semitone"
                                className="px-2 py-1 rounded text-xs font-bold text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800"
                              >
                                −1 Key
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTransposeActiveSong(1)}
                                title="Transpose song key up 1 semitone"
                                className="px-2 py-1 rounded text-xs font-bold text-slate-700 dark:text-neutral-200 hover:bg-slate-200 dark:hover:bg-neutral-800"
                              >
                                +1 Key
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditingSong(activeSongObj)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100 border border-slate-200 dark:border-neutral-700"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100 border border-slate-200 dark:border-neutral-700"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit Slides
                            </button>
                            {previewSlides.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setAutoLoopActive((v) => !v)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                                  autoLoopActive
                                    ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40"
                                    : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700"
                                }`}
                              >
                                {autoLoopActive ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                                {autoLoopActive ? "Looping" : "Auto-Loop"}
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      {uniqueSongSectionJumps.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-neutral-800">
                          <span className="text-[11px] text-slate-500 dark:text-neutral-400 mr-1">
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
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                                  activeJump
                                    ? "bg-blue-600 text-white border-blue-600 dark:bg-white dark:text-neutral-950 dark:border-white shadow-sm"
                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300 dark:bg-neutral-950 dark:text-neutral-200 dark:border-neutral-700 dark:hover:border-neutral-500"
                                }`}
                              >
                                {jump.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {activeBiblePassage && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-neutral-800">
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
                            <Languages className="w-3.5 h-3.5 text-sky-500" />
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

                    <div className="w-full md:w-72 shrink-0 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                          Audience Output
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            panicMode === "black"
                              ? "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/35"
                              : panicMode !== "none"
                                ? "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/35"
                                : "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/35"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              panicMode === "black"
                                ? "bg-rose-500"
                                : panicMode !== "none"
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                          />
                          {panicMode === "none" ? "Live" : `Panic: ${panicMode}`}
                        </span>
                      </div>

                      <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-neutral-700 shadow-sm bg-black">
                        <ProjectionCanvas
                          slide={currentLiveSlide}
                          panicMode={panicMode}
                          display={display}
                          countdown={countdown}
                          alert={alert}
                        />
                      </div>

                      <div className="rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200/80 dark:border-neutral-800 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-neutral-300 truncate">
                        <span className="font-semibold text-slate-400 mr-1">
                          Next:
                        </span>
                        {nextLiveSlide
                          ? `[${nextLiveSlide.sectionShortLabel ?? nextLiveSlide.reference}] ${nextLiveSlide.text}`
                          : "End of current item"}
                      </div>

                      {(countdown.active || alert.active) && (
                        <div className="flex flex-wrap gap-1.5">
                          {countdown.active && (
                            <button
                              type="button"
                              onClick={() => setActiveTab("tools")}
                              className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35 text-[10px] font-mono font-semibold"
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
                              className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35 text-[10px] font-semibold"
                            >
                              Alert On Air (Click to Hide)
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </SectionCard>

                {/* CARD 2: Slides Grid & Transport (High-contrast selection in Dark & Light modes) */}
                <SectionCard
                  sectionKey="live.slidesGrid"
                  title="Slides"
                  badge={
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300 text-[11px] font-mono">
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
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Take Live (Enter)
                      </button>
                    ) : undefined
                  }
                  isHidden={Boolean(hiddenSections["live.slidesGrid"])}
                  onToggleHidden={toggleSection}
                >

                  {previewSlides.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-neutral-800 p-10 text-center space-y-2">
                      <p className="text-sm text-slate-700 dark:text-neutral-300 font-medium">
                        No slides selected
                      </p>
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Pick a song, scripture, or presentation from Service Order on the left, or import a .docx / .pptx deck.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {previewSlides.map((slide, idx) => {
                        const isPreviewActive = idx === clampedPreviewIndex;
                        const isLiveActive =
                          liveItemId === previewItemId &&
                          idx === clampedLiveIndex;

                        return (
                          <button
                            key={slide.id}
                            type="button"
                            onClick={() => selectSlideAt(idx)}
                            className={`text-left rounded-xl p-3.5 transition flex flex-col justify-between gap-2 min-h-[118px] ${
                              isLiveActive
                                ? "bg-blue-50/80 border-2 border-blue-600 ring-2 ring-blue-500/20 dark:bg-neutral-800 dark:border-2 dark:border-white dark:ring-4 dark:ring-white/15 shadow-md"
                                : isPreviewActive
                                  ? "bg-sky-50/70 border-2 border-sky-400 ring-2 ring-sky-400/15 dark:bg-neutral-800/80 dark:border-2 dark:border-blue-400 dark:ring-4 dark:ring-blue-400/20"
                                  : "border border-slate-200/90 bg-slate-50/60 hover:border-slate-300 dark:bg-neutral-950 dark:border-neutral-800 dark:hover:border-neutral-600"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 w-full">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    isLiveActive
                                      ? "bg-blue-600 text-white dark:bg-white dark:text-neutral-950"
                                      : "bg-white dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <span
                                  className={`text-xs font-semibold ${
                                    isLiveActive
                                      ? "text-slate-900 dark:text-white"
                                      : "text-amber-700 dark:text-amber-300"
                                  }`}
                                >
                                  {slide.sectionLabel ?? slide.reference ?? "Slide"}
                                </span>
                                {slide.richLayout && (
                                  <span
                                    className="w-3.5 h-3.5 rounded-sm border border-slate-300 dark:border-neutral-600 inline-block shrink-0"
                                    style={{
                                      background:
                                        slide.richLayout.backgroundCss ?? "#fff",
                                    }}
                                    title={`Preserved ${slide.richLayout.sourceFormat?.toUpperCase()} layout`}
                                  />
                                )}
                              </div>
                              {isLiveActive ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500 dark:text-neutral-950 dark:border-emerald-400 text-[10px] font-bold uppercase">
                                  Live
                                </span>
                              ) : isPreviewActive ? (
                                <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200 dark:bg-blue-500 dark:text-white dark:border-blue-400 text-[10px] font-bold uppercase">
                                  Preview
                                </span>
                              ) : null}
                            </div>

                            {slide.heading && (
                              <div className="text-xs font-semibold text-blue-700 dark:text-sky-300 line-clamp-1">
                                {slide.heading}
                              </div>
                            )}

                            <p
                              className={`text-xs whitespace-pre-line line-clamp-4 leading-relaxed ${
                                isLiveActive
                                  ? "text-slate-900 dark:text-white font-medium"
                                  : "text-slate-700 dark:text-neutral-300"
                              }`}
                            >
                              {slide.text}
                            </p>

                            {slide.secondaryText && (
                              <p className="text-[11px] text-slate-500 dark:text-neutral-400 border-t border-slate-200 dark:border-neutral-800 pt-1.5 line-clamp-2">
                                {slide.secondaryLabel}: {slide.secondaryText}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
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
                  <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400" />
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
                  <Bell className="w-4 h-4 text-rose-500 dark:text-rose-400" />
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
                  className="w-full rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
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

      {showShortcutsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Keyboard className="w-5 h-5 text-blue-600 dark:text-blue-400" />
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
