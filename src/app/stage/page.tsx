"use client";

import React, { useEffect, useState } from "react";
import { hasInlineChords, parseChordLine } from "@/lib/songs";
import {
  formatCountdown,
  getDefaultLiveSyncState,
  subscribeToLiveSyncState,
} from "@/lib/sync";
import type { LiveSyncState } from "@/types/presenter";

function StageChordLyrics({
  rawText,
  showChords,
}: {
  rawText: string;
  showChords: boolean;
}) {
  const lines = rawText.split("\n");
  const containsChords = hasInlineChords(rawText);

  if (!showChords || !containsChords) {
    return (
      <div className="whitespace-pre-line text-3xl sm:text-5xl font-bold leading-snug text-white">
        {lines.map((line) => line.replace(/\[[^\]]+\]/g, "")).join("\n")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {lines.map((line, lineIdx) => {
        const tokens = parseChordLine(line);
        return (
          <div
            key={lineIdx}
            className="flex flex-wrap items-end text-3xl sm:text-4xl font-bold leading-tight text-white"
          >
            {tokens.map((tok, tokIdx) => (
              <span key={tokIdx} className="inline-flex flex-col items-start">
                <span className="text-base sm:text-xl font-mono font-bold text-amber-400 min-h-[1.35em] pr-1">
                  {tok.chord ?? ""}
                </span>
                <span className="whitespace-pre">{tok.text}</span>
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export default function StageMonitorPage() {
  const [syncState, setSyncState] = useState<LiveSyncState>(
    getDefaultLiveSyncState
  );
  const [clockText, setClockText] = useState("");

  useEffect(() => {
    const unsubscribe = subscribeToLiveSyncState(setSyncState);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const updateClock = () => {
      setClockText(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const { currentSlide, nextSlide, panicMode, countdown, alert, stageShowChords } =
    syncState;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col justify-between p-6 sm:p-8 gap-6 select-none">
      {/* Top Confidence Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold uppercase tracking-wider">
            Stage Monitor
          </span>
          {syncState.remoteMeta?.folderName && (
            <span className="px-2.5 py-1 rounded-md bg-neutral-800 text-neutral-300 text-xs font-semibold">
              {syncState.remoteMeta.folderName}
            </span>
          )}
          <span className="text-lg font-semibold text-slate-200">
            {currentSlide?.itemTitle ?? "Idle / Welcome"}
          </span>
          {currentSlide?.sectionLabel && (
            <span className="px-2.5 py-1 rounded-md bg-slate-800 text-sky-300 text-sm font-bold">
              {currentSlide.sectionLabel}
            </span>
          )}
          {syncState.itemSlides.length > 0 && (
            <span className="px-2.5 py-1 rounded-md bg-neutral-900 border border-neutral-800 font-mono text-xs text-neutral-300">
              Slide {syncState.activeSlideIndex + 1} / {syncState.itemSlides.length}
            </span>
          )}
          {panicMode !== "none" && (
            <span className="px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-bold uppercase animate-pulse">
              Audience Screen: {panicMode}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {countdown.active && (
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-amber-500/40 font-mono text-xl font-bold text-amber-400 tabular-nums">
              ⏱ {formatCountdown(countdown.remainingSeconds)}
            </div>
          )}
          <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-300 tabular-nums">
            {clockText}
          </div>
        </div>
      </header>

      {/* Main Current Slide + Next Slide Split */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-950 p-6 sm:p-8 flex flex-col justify-center">
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-400 mb-3">
            Current Slide
          </div>

          {currentSlide ? (
            <div className="space-y-4">
              {currentSlide.heading && (
                <h1 className="text-2xl sm:text-3xl font-bold text-amber-300">
                  {currentSlide.heading}
                </h1>
              )}
              {currentSlide.reference && (
                <div className="text-lg font-semibold text-sky-300">
                  {currentSlide.reference}
                </div>
              )}
              <StageChordLyrics
                rawText={currentSlide.rawText}
                showChords={stageShowChords}
              />
              {currentSlide.secondaryText && (
                <p className="text-xl text-slate-300 border-t border-slate-800 pt-4 whitespace-pre-line">
                  <span className="text-sky-400 font-semibold mr-2">
                    {currentSlide.secondaryLabel}:
                  </span>
                  {currentSlide.secondaryText}
                </p>
              )}
            </div>
          ) : (
            <div className="text-2xl text-slate-500 font-medium">
              Waiting for slide from Operator Console...
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Up Next
              </span>
              {nextSlide?.sectionShortLabel && (
                <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 text-xs font-bold">
                  {nextSlide.sectionShortLabel}
                </span>
              )}
            </div>

            {nextSlide ? (
              <div className="space-y-2">
                {nextSlide.heading && (
                  <div className="text-base font-bold text-amber-200">
                    {nextSlide.heading}
                  </div>
                )}
                <p className="text-xl sm:text-2xl font-semibold text-slate-200 whitespace-pre-line leading-relaxed">
                  {nextSlide.text}
                </p>
              </div>
            ) : (
              <p className="text-lg text-slate-500 italic">
                End of current song / passage
              </p>
            )}
          </div>

          {currentSlide?.notes && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1">
                Cue Note
              </div>
              <p className="text-sm text-amber-100">{currentSlide.notes}</p>
            </div>
          )}
        </aside>
      </main>

      {/* Footer / Active Alert */}
      {alert.active && alert.message && (
        <footer className="rounded-xl bg-amber-500 text-slate-950 px-5 py-3 font-bold text-lg text-center">
          ALERT ON SCREEN: {alert.message}
        </footer>
      )}
    </div>
  );
}
