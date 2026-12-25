"use client";

import React, { useMemo, useRef, useState } from "react";
import { Film, Image as ImageIcon, Palette, Sparkles, Upload, X } from "lucide-react";
import { saveMediaFile } from "@/lib/mediaStorage";
import { ResolvedImage, ResolvedVideo } from "@/lib/useResolvedMediaUrl";
import type { LiveThemeEffect, ThemePreset } from "@/types/presenter";
import { LiveBackdropEffect } from "./LiveBackdropEffect";

interface ThemeEditorModalProps {
  theme: ThemePreset | null;
  onSave: (theme: ThemePreset) => void;
  onClose: () => void;
}

type BuilderMode = "live" | "gradient" | "media";

const LIVE_EFFECTS: { id: LiveThemeEffect; label: string; desc: string }[] = [
  { id: "aurora", label: "Aurora Ribbons", desc: "Flowing sanctuary light wash" },
  { id: "embers", label: "Floating Embers", desc: "Rising warm bokeh particles" },
  { id: "stars", label: "Starlight Drift", desc: "Twinkling cosmos & soft glow" },
  { id: "beams", label: "Radiant Beams", desc: "Slow volumetric cathedral rays" },
  { id: "ripples", label: "Living Waters", desc: "Expanding calm light rings" },
  { id: "dust", label: "Golden Dust", desc: "Gentle drifting sanctuary motes" },
  { id: "snow", label: "Silent Snowfall", desc: "Slow falling soft light flakes" },
  { id: "horizon", label: "Sunset Horizon", desc: "Calm breathing horizon glow" },
];

const QUICK_PALETTES = [
  {
    name: "Midnight Gold",
    primary: "#0f172a",
    secondary: "#020617",
    text: "#f8fafc",
    accent: "#fbbf24",
  },
  {
    name: "Emerald Revival",
    primary: "#064e3b",
    secondary: "#022c22",
    text: "#ecfdf5",
    accent: "#34d399",
  },
  {
    name: "Royal Violet",
    primary: "#2e1065",
    secondary: "#090418",
    text: "#f5f3ff",
    accent: "#c4b5fd",
  },
  {
    name: "Crimson Grace",
    primary: "#4c0519",
    secondary: "#120309",
    text: "#fff1f2",
    accent: "#fda4af",
  },
  {
    name: "Warm Parchment",
    primary: "#fffbeb",
    secondary: "#e7dfd1",
    text: "#1c1917",
    accent: "#b45309",
  },
];

function extractFirstHex(css: string, fallback: string): string {
  const match = css.match(/#[0-9a-fA-F]{6}/g);
  return match?.[0] ?? fallback;
}

function extractSecondHex(css: string, fallback: string): string {
  const match = css.match(/#[0-9a-fA-F]{6}/g);
  return match?.[1] ?? match?.[0] ?? fallback;
}

export function ThemeEditorModal({
  theme,
  onSave,
  onClose,
}: ThemeEditorModalProps) {
  const isEditingExistingCustom = Boolean(theme?.isCustom);

  const initialMode: BuilderMode =
    theme?.backgroundStyle === "image" || theme?.backgroundStyle === "video"
      ? "media"
      : theme?.liveEffect && theme.liveEffect !== "none"
        ? "live"
        : theme?.backgroundStyle === "aurora"
          ? "live"
          : "gradient";

  const [name, setName] = useState(
    theme
      ? theme.isCustom
        ? theme.name
        : `${theme.name} (Custom)`
      : ""
  );
  const [description, setDescription] = useState(
    theme?.description ?? "Custom sanctuary worship backdrop"
  );
  const [mode, setMode] = useState<BuilderMode>(initialMode);
  const [liveEffect, setLiveEffect] = useState<LiveThemeEffect>(
    theme?.liveEffect && theme.liveEffect !== "none"
      ? theme.liveEffect
      : "aurora"
  );
  const [primaryColor, setPrimaryColor] = useState(() =>
    extractFirstHex(theme?.backgroundCss ?? "", "#0f172a")
  );
  const [secondaryColor, setSecondaryColor] = useState(() =>
    extractSecondHex(theme?.backgroundCss ?? "", "#020617")
  );
  const [textColor, setTextColor] = useState(theme?.textColor ?? "#f8fafc");
  const [accentColor, setAccentColor] = useState(
    theme?.accentColor ?? "#fbbf24"
  );
  const [fontFamily, setFontFamily] = useState<ThemePreset["fontFamily"]>(
    theme?.fontFamily ?? "display"
  );
  const [textShadow, setTextShadow] = useState<boolean>(
    theme?.textShadow ?? true
  );
  const [mediaKind, setMediaKind] = useState<"image" | "video">(
    theme?.backgroundStyle === "video" ? "video" : "image"
  );
  const [mediaUrl, setMediaUrl] = useState(theme?.mediaUrl ?? "");
  const [scrimOpacity, setScrimOpacity] = useState(
    theme?.scrimOpacity ?? 0.45
  );
  const mediaFileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const handleUploadLocalMedia = async (file: File) => {
    setUploadingMedia(true);
    setError(null);
    try {
      const refUrl = await saveMediaFile(file);
      setMediaUrl(refUrl);
      if (file.type.startsWith("video/")) {
        setMediaKind("video");
      } else if (file.type.startsWith("image/")) {
        setMediaKind("image");
      }
    } catch {
      setError("Could not store local media file in browser storage.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const builtBackgroundCss = useMemo(() => {
    if (mode === "live") {
      return `radial-gradient(ellipse at 50% 25%, ${primaryColor} 0%, ${secondaryColor} 100%)`;
    }
    if (mode === "media") {
      return `linear-gradient(180deg, ${primaryColor} 0%, ${secondaryColor} 100%)`;
    }
    if (primaryColor.toLowerCase() === secondaryColor.toLowerCase()) {
      return primaryColor;
    }
    return `radial-gradient(circle at 50% 24%, ${primaryColor} 0%, ${secondaryColor} 90%)`;
  }, [mode, primaryColor, secondaryColor]);

  const previewTheme: ThemePreset = useMemo(
    () => ({
      id: theme?.isCustom ? theme.id : "preview-temp",
      name: name.trim() || "Custom Theme",
      description: description.trim() || "Custom backdrop",
      backgroundCss: builtBackgroundCss,
      backgroundStyle:
        mode === "live"
          ? "aurora"
          : mode === "media"
            ? mediaKind
            : primaryColor === secondaryColor
              ? "solid"
              : "gradient",
      liveEffect: mode === "live" ? liveEffect : "none",
      mediaUrl: mode === "media" ? mediaUrl.trim() : undefined,
      isCustom: true,
      textColor,
      accentColor,
      secondaryColor: textColor,
      fontFamily,
      textShadow,
      scrimOpacity,
    }),
    [
      theme,
      name,
      description,
      builtBackgroundCss,
      mode,
      mediaKind,
      primaryColor,
      secondaryColor,
      liveEffect,
      mediaUrl,
      textColor,
      accentColor,
      fontFamily,
      textShadow,
      scrimOpacity,
    ]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a theme name.");
      return;
    }
    if (mode === "media" && !mediaUrl.trim()) {
      setError("Please enter an image or MP4/WebM video URL.");
      return;
    }
    onSave({
      ...previewTheme,
      id: isEditingExistingCustom && theme ? theme.id : `custom-theme-${Date.now()}`,
      name: name.trim(),
      description:
        description.trim() ||
        (mode === "live"
          ? `Custom live ${liveEffect} theme`
          : mode === "media"
            ? `Custom ${mediaKind} backdrop`
            : "Custom gradient theme"),
    });
  };

  const fontClass =
    fontFamily === "serif"
      ? "font-serif"
      : fontFamily === "display"
        ? "font-display"
        : "font-sans";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-current" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isEditingExistingCustom
                  ? `Edit Custom Theme: ${theme?.name}`
                  : "Create Custom Theme"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                Design static gradients, live motion backdrops, or custom image/video themes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-7 space-y-4">
            {error && (
              <div className="px-3.5 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                  Theme Name *
                </label>
                <input
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Easter Sunrise Live"
                  className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional note"
                  className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1.5">
                Backdrop Type
              </label>
              <div className="grid grid-cols-3 rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                {(
                  [
                    { id: "live", label: "Live Motion", icon: Sparkles },
                    { id: "gradient", label: "Gradient / Solid", icon: Palette },
                    { id: "media", label: "Image / Video", icon: Film },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = mode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setMode(item.id)}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                        active
                          ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                          : "text-slate-600 dark:text-neutral-400"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === "live" && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1.5">
                  Live Animation Effect
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {LIVE_EFFECTS.map((eff) => (
                    <button
                      key={eff.id}
                      type="button"
                      onClick={() => setLiveEffect(eff.id)}
                      className={`text-left p-2.5 rounded-xl border transition ${
                        liveEffect === eff.id
                          ? "border-slate-400 dark:border-neutral-400 bg-blue-50/70 text-blue-900 dark:border-white dark:bg-neutral-800 dark:text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300"
                      }`}
                    >
                      <div className="text-xs font-semibold">{eff.label}</div>
                      <div className="text-[10px] opacity-75 mt-0.5">
                        {eff.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === "media" && (
              <div className="space-y-3 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 p-3.5">
                <div className="grid grid-cols-2 rounded-lg bg-slate-200/70 dark:bg-neutral-900 p-1">
                  <button
                    type="button"
                    onClick={() => setMediaKind("image")}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold ${
                      mediaKind === "image"
                        ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Image URL
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaKind("video")}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold ${
                      mediaKind === "video"
                        ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    Looping Video (Live)
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                    {mediaKind === "video"
                      ? "MP4 / WebM Motion Background (URL or Local File) *"
                      : "Background Image (URL or Local File) *"}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      placeholder={
                        mediaKind === "video"
                          ? "https://.../motion-loop.mp4 or upload local file"
                          : "https://.../sanctuary-photo.jpg or upload local file"
                      }
                      className="flex-1 min-w-0 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                    />
                    <button
                      type="button"
                      disabled={uploadingMedia}
                      onClick={() => mediaFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100 shrink-0 disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5 text-current" />
                      {uploadingMedia ? "Saving..." : "Upload File"}
                    </button>
                    <input
                      ref={mediaFileRef}
                      type="file"
                      accept={
                        mediaKind === "video"
                          ? "video/mp4,video/webm,video/*"
                          : "image/*"
                      }
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadLocalMedia(f);
                        e.target.value = "";
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-600 dark:text-neutral-300">
                      Dark Readability Scrim
                    </span>
                    <span className="font-mono font-semibold text-blue-700 dark:text-neutral-200">
                      {Math.round(scrimOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.85}
                    step={0.05}
                    value={scrimOpacity}
                    onChange={(e) => setScrimOpacity(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1.5">
                Quick Color Palettes
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PALETTES.map((pal) => (
                  <button
                    key={pal.name}
                    type="button"
                    onClick={() => {
                      setPrimaryColor(pal.primary);
                      setSecondaryColor(pal.secondary);
                      setTextColor(pal.text);
                      setAccentColor(pal.accent);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-neutral-950 hover:border-slate-300 text-[11px] font-medium text-slate-700 dark:text-neutral-200"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/30"
                      style={{ background: pal.primary }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full -ml-2 border border-white/30"
                      style={{ background: pal.accent }}
                    />
                    {pal.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  label: "Bg Center",
                  value: primaryColor,
                  setter: setPrimaryColor,
                },
                {
                  label: "Bg Outer",
                  value: secondaryColor,
                  setter: setSecondaryColor,
                },
                {
                  label: "Lyric Text",
                  value: textColor,
                  setter: setTextColor,
                },
                {
                  label: "Accent / Glow",
                  value: accentColor,
                  setter: setAccentColor,
                },
              ].map((c) => (
                <label
                  key={c.label}
                  className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 p-2.5 flex flex-col gap-1.5 cursor-pointer"
                >
                  <span className="text-[11px] font-medium text-slate-600 dark:text-neutral-400">
                    {c.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={c.value}
                      onChange={(e) => c.setter(e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="text-[11px] font-mono text-slate-700 dark:text-neutral-200 uppercase">
                      {c.value}
                    </span>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800">
                {(["display", "sans", "serif"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFontFamily(f)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${
                      fontFamily === f
                        ? "bg-white text-blue-600 shadow-sm dark:bg-neutral-800 dark:text-white"
                        : "text-slate-600 dark:text-neutral-400"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-neutral-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={textShadow}
                  onChange={(e) => setTextShadow(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                Text Drop Shadow
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                Live Theme Preview
              </span>
              {(mode === "live" || (mode === "media" && mediaKind === "video")) && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35 text-[10px] font-bold uppercase">
                  ● Live Motion
                </span>
              )}
            </div>

            <div
              className={`relative aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-neutral-700 shadow-md flex flex-col justify-between p-5 ${fontClass}`}
              style={{
                background: builtBackgroundCss,
                color: textColor,
              }}
            >
              {mode === "live" && (
                <LiveBackdropEffect
                  effect={liveEffect}
                  accentColor={accentColor}
                />
              )}

              {mode === "media" && mediaUrl.trim() && mediaKind === "video" && (
                <>
                  <ResolvedVideo
                    src={mediaUrl.trim()}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundColor: `rgba(2, 6, 23, ${scrimOpacity})`,
                    }}
                  />
                </>
              )}

              {mode === "media" && mediaUrl.trim() && mediaKind === "image" && (
                <>
                  <ResolvedImage
                    src={mediaUrl.trim()}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundColor: `rgba(2, 6, 23, ${scrimOpacity})`,
                    }}
                  />
                </>
              )}

              <div className="relative z-10 flex items-center justify-between">
                <span
                  className="px-2.5 py-0.5 rounded-full border text-[10px] font-semibold backdrop-blur-sm"
                  style={{
                    color: accentColor,
                    borderColor: "rgba(255,255,255,0.2)",
                    backgroundColor: "rgba(0,0,0,0.35)",
                  }}
                >
                  John 3:16 · WEB
                </span>
              </div>

              <div
                className="relative z-10 text-center space-y-1 px-2"
                style={{
                  textShadow: textShadow
                    ? "0 2px 10px rgba(0,0,0,0.75)"
                    : undefined,
                }}
              >
                <div className="text-base sm:text-lg font-bold leading-snug">
                  Amazing grace, how sweet the sound
                  <br />
                  That saved a wretch like me
                </div>
              </div>

              <div className="relative z-10 text-center text-[10px] opacity-70">
                {name.trim() || "Custom Theme"} · Public Domain
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-relaxed">
              Saved custom themes appear in Settings, Folder Backdrop Theme selectors, and individual Item Theme overrides—and sync automatically to the Projector window.
            </p>
          </div>
        </form>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-neutral-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
          >
            {isEditingExistingCustom ? "Save Theme Changes" : "Save Custom Theme"}
          </button>
        </div>
      </div>
    </div>
  );
}
