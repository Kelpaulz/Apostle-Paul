"use client";

import React, { useRef, useState } from "react";
import {
  Copy,
  Database,
  Download,
  Edit3,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { isLiveTheme, THEME_PRESETS } from "@/data/themes";
import { saveMediaFile } from "@/lib/mediaStorage";
import { ResolvedImage, ResolvedVideo } from "@/lib/useResolvedMediaUrl";
import type { DisplaySettings, ThemePreset } from "@/types/presenter";
import { LiveBackdropEffect } from "./LiveBackdropEffect";
import { SectionCard } from "./SectionCard";
import { ThemeEditorModal } from "./ThemeEditorModal";

interface ThemesSettingsPanelProps {
  display: DisplaySettings;
  uiMode: "light" | "dark";
  onChangeUiMode: (mode: "light" | "dark") => void;
  hiddenSections: Record<string, boolean>;
  onToggleSection: (key: string) => void;
  onUpdateDisplay: (patch: Partial<DisplaySettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetWorkspace: () => void;
}

export function ThemesSettingsPanel({
  display,
  uiMode,
  onChangeUiMode,
  hiddenSections,
  onToggleSection,
  onUpdateDisplay,
  onExportBackup,
  onImportBackup,
  onResetWorkspace,
}: ThemesSettingsPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const logoFileRef = useRef<HTMLInputElement>(null);
  const [editingTheme, setEditingTheme] = useState<ThemePreset | null | "new">(
    null
  );
  const [cacheStatus, setCacheStatus] = useState<string | null>(null);
  const [cachingOffline, setCachingOffline] = useState(false);

  const handleCacheOffline = async () => {
    setCachingOffline(true);
    setCacheStatus("Caching app & Bible datasets...");
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        reg.active?.postMessage({ type: "WARM_CACHE" });
      }
      if ("caches" in window) {
        const cache = await caches.open("apostle-paul-booth-v1");
        await Promise.allSettled(
          [
            "/",
            "/projector",
            "/stage",
            "/lower-thirds",
            "/remote",
            "/icon.svg",
            "/bibles/kjv.json",
            "/bibles/lsg1910.json",
            "/songs/songbook.json",
          ].map((u) => cache.add(u))
        );
      }
      setCacheStatus("Ready for offline booth use");
    } catch {
      setCacheStatus("Offline cache unavailable in this browser context");
    } finally {
      setCachingOffline(false);
    }
  };

  const customThemes = display.customThemes ?? [];
  const livePresets = THEME_PRESETS.filter((t) => isLiveTheme(t));
  const staticPresets = THEME_PRESETS.filter((t) => !isLiveTheme(t));

  const handleSaveCustomTheme = (saved: ThemePreset) => {
    const exists = customThemes.some((t) => t.id === saved.id);
    const nextCustomThemes = exists
      ? customThemes.map((t) => (t.id === saved.id ? saved : t))
      : [saved, ...customThemes];

    onUpdateDisplay({
      customThemes: nextCustomThemes,
      themeId: saved.id,
    });
    setEditingTheme(null);
  };

  const handleDeleteCustomTheme = (themeId: string) => {
    const nextCustomThemes = customThemes.filter((t) => t.id !== themeId);
    onUpdateDisplay({
      customThemes: nextCustomThemes,
      themeId:
        display.themeId === themeId ? THEME_PRESETS[0].id : display.themeId,
    });
  };

  const renderThemeCard = (theme: ThemePreset) => {
    const active = display.themeId === theme.id;
    const live = isLiveTheme(theme);

    return (
      <div
        key={theme.id}
        onClick={() => onUpdateDisplay({ themeId: theme.id })}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onUpdateDisplay({ themeId: theme.id });
          }
        }}
        className={`group text-left rounded-xl p-3 border cursor-pointer transition ${
          active
            ? "border-2 border-slate-400 dark:border-neutral-400 ring-2 ring-slate-400/25 dark:ring-white/15 bg-blue-50/40 dark:border-white dark:ring-white/15 dark:bg-neutral-800"
            : "border-slate-200 hover:border-slate-300 bg-slate-50/70 dark:border-neutral-800 dark:hover:border-neutral-600 dark:bg-neutral-950"
        }`}
      >
        <div
          className="relative h-16 rounded-lg mb-2.5 flex items-center justify-center border border-slate-300/40 dark:border-white/10 overflow-hidden"
          style={{
            background: theme.backgroundCss,
            color: theme.textColor,
          }}
        >
          {theme.backgroundStyle === "video" && theme.mediaUrl && (
            <ResolvedVideo
              src={theme.mediaUrl}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          {theme.backgroundStyle === "image" &&
            (theme.mediaUrl || display.customBackgroundUrl) && (
              <ResolvedImage
                src={theme.mediaUrl || display.customBackgroundUrl}
                alt=""
                className="absolute inset-0 w-full h-full object-cover opacity-70"
              />
            )}
          {theme.liveEffect && theme.liveEffect !== "none" && (
            <LiveBackdropEffect
              effect={theme.liveEffect}
              accentColor={theme.accentColor}
            />
          )}

          <span className="relative z-10 text-xs font-semibold px-2 text-center drop-shadow">
            Amazing Grace
          </span>

          <div className="absolute top-1.5 left-1.5 z-10 flex items-center gap-1">
            {live && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/90 text-neutral-950 text-[9px] font-bold uppercase tracking-wider">
                ● Live
              </span>
            )}
            {theme.isCustom && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400/95 text-neutral-950 text-[9px] font-bold uppercase tracking-wider">
                Custom
              </span>
            )}
          </div>
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {theme.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-neutral-400 line-clamp-2 mt-0.5">
              {theme.description}
            </div>
          </div>

          <div
            className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {theme.isCustom ? (
              <>
                <button
                  type="button"
                  onClick={() => setEditingTheme(theme)}
                  className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-white"
                  title="Edit custom theme"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCustomTheme(theme.id)}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                  title="Delete custom theme"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setEditingTheme({
                    ...theme,
                    isCustom: false,
                  })
                }
                className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-white"
                title="Customize copy of this theme"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <SectionCard
        sectionKey="themes.presets"
        title="Live & Custom Sanctuary Themes"
        icon={<Palette className="w-4 h-4 text-current" />}
        isHidden={Boolean(hiddenSections["themes.presets"])}
        onToggleHidden={onToggleSection}
        headerActions={
          <button
            type="button"
            onClick={() => setEditingTheme("new")}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Custom Theme
          </button>
        }
      >
        {customThemes.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35 text-[11px] font-semibold">
                Your Custom Themes ({customThemes.length})
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {customThemes.map(renderThemeCard)}
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700 text-[11px] font-semibold">
              <Sparkles className="w-3 h-3 text-current" />
              Motion Presets ({livePresets.length})
            </span>
            <span className="text-[11px] text-slate-500 dark:text-neutral-400">
              Animated offline-ready backdrops
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {livePresets.map(renderThemeCard)}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700 text-[11px] font-semibold">
              Static Presets ({staticPresets.length})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {staticPresets.map(renderThemeCard)}
          </div>
        </div>

        {display.themeId === "custom-backdrop" && (
          <div className="pt-2 border-t border-slate-100 dark:border-neutral-800 space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300">
              Custom Image Backdrop (URL or Local File)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={display.customBackgroundUrl}
                onChange={(e) =>
                  onUpdateDisplay({ customBackgroundUrl: e.target.value })
                }
                placeholder="https://... or upload local image"
                className="flex-1 min-w-0 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
              <button
                type="button"
                onClick={() => bgFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100 shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-current" />
                Upload Image
              </button>
              <input
                ref={bgFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const refUrl = await saveMediaFile(f);
                    onUpdateDisplay({ customBackgroundUrl: refUrl });
                  }
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard
        sectionKey="themes.typography"
        title="Appearance, Typography & Display Options"
        icon={<Sliders className="w-4 h-4 text-current" />}
        isHidden={Boolean(hiddenSections["themes.typography"])}
        onToggleHidden={onToggleSection}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-neutral-800">
          <div>
            <div className="text-xs font-medium text-slate-700 dark:text-neutral-200">
              Operator Console Appearance
            </div>
            <div className="text-[11px] text-slate-500 dark:text-neutral-400">
              Dark booth mode is recommended for low-light sanctuaries.
            </div>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-950 p-1">
            <button
              type="button"
              onClick={() => onChangeUiMode("dark")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                uiMode === "dark"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-neutral-800 dark:text-white"
                  : "text-slate-600 dark:text-neutral-400"
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark Booth
            </button>
            <button
              type="button"
              onClick={() => onChangeUiMode("light")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                uiMode === "light"
                  ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                  : "text-slate-600 dark:text-neutral-400"
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-700 dark:text-neutral-300 font-medium">
                Text Size Scale
              </span>
              <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 text-slate-700 dark:text-neutral-300 font-mono text-[11px] font-semibold">
                {Math.round(display.fontScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={display.fontScale}
              onChange={(e) =>
                onUpdateDisplay({ fontScale: Number(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-700 dark:text-neutral-300 font-medium">
                Safe Margin (Overscan)
              </span>
              <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 text-slate-700 dark:text-neutral-300 font-mono text-[11px] font-semibold">
                {display.safeMarginPercent ?? (display.overscanPadding ? 5 : 2.5)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={0.5}
              value={display.safeMarginPercent ?? (display.overscanPadding ? 5 : 2.5)}
              onChange={(e) => {
                const v = Number(e.target.value);
                onUpdateDisplay({ safeMarginPercent: v, overscanPadding: v > 0 });
              }}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-700 dark:text-neutral-300 font-medium">
                Text Backdrop Scrim / Shadow
              </span>
              <span className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 text-slate-700 dark:text-neutral-300 font-mono text-[11px] font-semibold">
                {Math.round((display.scrimOpacity ?? 0.25) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={display.scrimOpacity ?? 0.25}
              onChange={(e) =>
                onUpdateDisplay({ scrimOpacity: Number(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div>
              <div className="text-xs text-slate-700 dark:text-neutral-300 font-medium mb-1">
                Text Alignment
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-950 p-1">
                {(["center", "left"] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => onUpdateDisplay({ textAlign: align })}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                      display.textAlign === align
                        ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-700 dark:text-neutral-300 font-medium mb-1">
                Slide Transition
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-neutral-700 bg-slate-100 dark:bg-neutral-950 p-1">
                {(
                  [
                    { id: "fade", label: "Fade" },
                    { id: "slide", label: "Slide" },
                    { id: "none", label: "Cut" },
                  ] as const
                ).map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() =>
                      onUpdateDisplay({ transitionStyle: tr.id })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      (display.transitionStyle ?? "fade") === tr.id
                        ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    {tr.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-700 dark:text-neutral-300 font-medium mb-1">
                Lower-Thirds (OBS)
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={display.lowerThirdBg}
                  onChange={(e) =>
                    onUpdateDisplay({
                      lowerThirdBg: e.target.value as DisplaySettings["lowerThirdBg"],
                    })
                  }
                  className="rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value="transparent">Transparent</option>
                  <option value="chroma">Chroma Green (#00FF00)</option>
                  <option value="dark">Dark Matte</option>
                </select>
                <select
                  value={display.lowerThirdPosition ?? "bottom"}
                  onChange={(e) =>
                    onUpdateDisplay({
                      lowerThirdPosition: e.target.value as "bottom" | "top",
                    })
                  }
                  aria-label="Lower-Thirds Vertical Position"
                  className="rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value="bottom">Bottom</option>
                  <option value="top">Top</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={display.overscanPadding}
              onChange={(e) =>
                onUpdateDisplay({ overscanPadding: e.target.checked })
              }
              className="rounded accent-blue-600"
            />
            Projector Safe Overscan Margins
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={display.showFooter}
              onChange={(e) =>
                onUpdateDisplay({ showFooter: e.target.checked })
              }
              className="rounded accent-blue-600"
            />
            Show CCLI & Translation Attribution Footer
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-neutral-800">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
              Logo Slide — Church Name
            </label>
            <input
              type="text"
              value={display.churchName}
              onChange={(e) =>
                onUpdateDisplay({ churchName: e.target.value })
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
              Logo Slide — Welcome Subtitle
            </label>
            <input
              type="text"
              value={display.churchSubtitle}
              onChange={(e) =>
                onUpdateDisplay({ churchSubtitle: e.target.value })
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            />
          </div>
          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              {display.customLogoUrl ? (
                <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-900 flex items-center justify-center overflow-hidden p-1">
                  <ResolvedImage
                    src={display.customLogoUrl}
                    alt="Uploaded Church Logo"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-900 text-white flex items-center justify-center font-extrabold text-xs">
                  AP
                </div>
              )}
              <div>
                <div className="text-xs font-medium text-slate-700 dark:text-neutral-300">
                  Logo Slide — Custom Congregation Emblem
                </div>
                <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Shown on Logo / Welcome standby screen (defaults to AP badge)
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => logoFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100"
              >
                <Upload className="w-3.5 h-3.5 text-current" />
                Upload Logo
              </button>
              <input
                ref={logoFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const refUrl = await saveMediaFile(f);
                    onUpdateDisplay({ customLogoUrl: refUrl });
                  }
                  e.target.value = "";
                }}
              />
              {display.customLogoUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateDisplay({ customLogoUrl: "" })}
                  className="px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-neutral-700"
                >
                  Use Default AP
                </button>
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        sectionKey="themes.backup"
        title="Offline Storage & Backup"
        icon={<Database className="w-4 h-4 text-current" />}
        isHidden={Boolean(hiddenSections["themes.backup"])}
        onToggleHidden={onToggleSection}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-neutral-800">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-slate-800 dark:text-neutral-200">
              Offline Booth Cache (PWA)
            </div>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">
              Pre-cache app routes and bundled Bibles (KJV, LSG1910) so the booth runs without internet.
            </p>
            {cacheStatus && (
              <p className="text-[11px] font-medium text-slate-700 dark:text-neutral-300 pt-0.5">
                Status: {cacheStatus}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={cachingOffline}
            onClick={() => void handleCacheOffline()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100 disabled:opacity-50 shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-current" />
            {cachingOffline ? "Caching..." : "Cache App & Bibles for Offline Booth Use"}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            All songs, folders, custom themes, services, and settings auto-save locally.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100"
            >
              <Download className="w-3.5 h-3.5 text-current" />
              Export Backup JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100"
            >
              <Upload className="w-3.5 h-3.5 text-current" />
              Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={onResetWorkspace}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200"
            >
              <RotateCcw className="w-3.5 h-3.5 text-current" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </SectionCard>

      {editingTheme && (
        <ThemeEditorModal
          theme={editingTheme === "new" ? null : editingTheme}
          onSave={handleSaveCustomTheme}
          onClose={() => setEditingTheme(null)}
        />
      )}
    </div>
  );
}
