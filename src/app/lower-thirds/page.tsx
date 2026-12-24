"use client";

import React, { useEffect, useState } from "react";
import {
  getDefaultLiveSyncState,
  subscribeToLiveSyncState,
} from "@/lib/sync";
import type { DisplaySettings, LiveSyncState } from "@/types/presenter";

export default function LowerThirdsPage() {
  const [syncState, setSyncState] = useState<LiveSyncState>(
    getDefaultLiveSyncState
  );
  const [localBgOverride, setLocalBgOverride] = useState<
    DisplaySettings["lowerThirdBg"] | null
  >(null);
  const [localPosOverride, setLocalPosOverride] = useState<
    "bottom" | "top" | null
  >(null);

  useEffect(() => {
    const unsubscribe = subscribeToLiveSyncState(setSyncState);
    return unsubscribe;
  }, []);

  const bgMode = localBgOverride ?? syncState.display.lowerThirdBg;
  const positionMode =
    localPosOverride ?? syncState.display.lowerThirdPosition ?? "bottom";
  const bgClass =
    bgMode === "chroma"
      ? "bg-[#00ff00]"
      : bgMode === "dark"
        ? "bg-slate-950"
        : "bg-transparent";

  const showContent =
    syncState.panicMode === "none" && Boolean(syncState.currentSlide);

  const slide = syncState.currentSlide;

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden flex flex-col ${
        positionMode === "top" ? "justify-start" : "justify-end"
      } p-6 sm:p-10 ${bgClass}`}
    >
      {/* Subtle hover-only OBS mode & position switcher */}
      <div
        className={`fixed ${
          positionMode === "top" ? "bottom-3" : "top-3"
        } right-3 opacity-20 hover:opacity-100 transition-opacity flex flex-wrap items-center gap-1 rounded-full bg-slate-900/90 border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200`}
      >
        <span>OBS Bg:</span>
        {(["transparent", "chroma", "dark"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setLocalBgOverride(mode)}
            className={`px-2 py-0.5 rounded-full capitalize ${
              bgMode === mode
                ? "bg-amber-500 text-slate-950 font-semibold"
                : "hover:bg-slate-800"
            }`}
          >
            {mode}
          </button>
        ))}
        <span className="text-slate-600 px-1">|</span>
        {(["bottom", "top"] as const).map((pos) => (
          <button
            key={pos}
            type="button"
            onClick={() => setLocalPosOverride(pos)}
            className={`px-2 py-0.5 rounded-full capitalize ${
              positionMode === pos
                ? "bg-sky-400 text-slate-950 font-semibold"
                : "hover:bg-slate-800"
            }`}
          >
            {pos}
          </button>
        ))}
      </div>

      {syncState.alert.active && syncState.alert.message.trim() && (
        <div className="w-full max-w-4xl mx-auto mb-3">
          <div className="rounded-xl bg-amber-500/95 text-slate-950 px-5 py-2 text-sm font-bold text-center shadow-lg">
            {syncState.alert.message}
          </div>
        </div>
      )}

      {showContent && slide && (
        <div className="w-full max-w-5xl mx-auto animate-slide-in">
          <div className="rounded-2xl bg-slate-950/90 backdrop-blur-md border border-white/15 px-7 py-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                {slide.reference ?? slide.heading ?? slide.itemTitle}
              </span>
              {slide.sectionLabel && !slide.reference && (
                <span className="text-[11px] font-medium text-slate-400">
                  {slide.sectionLabel}
                </span>
              )}
            </div>

            <div className="text-2xl sm:text-3xl font-bold text-white whitespace-pre-line leading-snug">
              {slide.text}
            </div>

            {slide.secondaryText && (
              <div className="mt-2 pt-2 border-t border-white/15 text-lg sm:text-xl font-medium text-sky-200 whitespace-pre-line leading-snug">
                <span className="text-xs uppercase tracking-wider text-sky-400 mr-2">
                  {slide.secondaryLabel}
                </span>
                {slide.secondaryText}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
