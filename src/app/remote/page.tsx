"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Radio,
  Tv,
} from "lucide-react";
import {
  createPresenterChannel,
  formatCountdown,
  getClientWindowId,
  getDefaultLiveSyncState,
  sendRemoteCommand,
  subscribeToLiveSyncState,
} from "@/lib/sync";
import type { LiveSyncState, PanicMode } from "@/types/presenter";

export default function MobileRemotePage() {
  const [syncState, setSyncState] = useState<LiveSyncState>(
    getDefaultLiveSyncState
  );
  const [connected, setConnected] = useState(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    channelRef.current = createPresenterChannel();
    const unsub = subscribeToLiveSyncState((next) => {
      setSyncState(next);
      setConnected(true);
    });
    return () => {
      unsub();
      channelRef.current?.close();
    };
  }, []);

  const issuePanic = (mode: Exclude<PanicMode, "none">) => {
    const nextMode: PanicMode = syncState.panicMode === mode ? "none" : mode;
    void sendRemoteCommand(
      {
        action: "panic",
        mode: nextMode,
        clientId: getClientWindowId(),
        sentAt: Date.now(),
      },
      channelRef.current
    );
  };

  const issueStep = (delta: -1 | 1) => {
    void sendRemoteCommand(
      {
        action: delta === 1 ? "next" : "prev",
        clientId: getClientWindowId(),
        sentAt: Date.now(),
      },
      channelRef.current
    );
  };

  const issueGoto = (index: number) => {
    void sendRemoteCommand(
      {
        action: "gotoSlide",
        index,
        clientId: getClientWindowId(),
        sentAt: Date.now(),
      },
      channelRef.current
    );
  };

  const { currentSlide, nextSlide, itemSlides, activeSlideIndex, panicMode, countdown } =
    syncState;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col justify-between p-4 sm:p-6 gap-4 max-w-2xl mx-auto">
      <header className="flex items-center justify-between gap-3 border-b border-neutral-800 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white text-neutral-950 flex items-center justify-center font-extrabold text-xs shrink-0">
            AP
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">
              Apostle Paul Remote
            </div>
            <div className="text-[11px] text-neutral-400 truncate">
              {syncState.remoteMeta?.serviceTitle ?? "Wi-Fi / LAN Companion"}
            </div>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
            connected
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
              : "bg-neutral-900 text-neutral-400 border-neutral-800"
          }`}
        >
          <Radio className="w-3 h-3" />
          {connected ? "Connected" : "Syncing"}
        </span>
      </header>

      <main className="flex-1 flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => issuePanic("black")}
            className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              panicMode === "black"
                ? "bg-rose-600 border-rose-500 text-white"
                : "bg-neutral-900 border-neutral-800 text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            Black
          </button>
          <button
            type="button"
            onClick={() => issuePanic("clear")}
            className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              panicMode === "clear"
                ? "bg-amber-500 border-amber-400 text-neutral-950"
                : "bg-neutral-900 border-neutral-800 text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={() => issuePanic("logo")}
            className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              panicMode === "logo"
                ? "bg-blue-600 border-slate-400 dark:border-neutral-400 text-white"
                : "bg-neutral-900 border-neutral-800 text-neutral-200 hover:bg-neutral-800"
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            Logo
          </button>
        </div>

        <section className="rounded-2xl border border-neutral-800 bg-neutral-900 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {currentSlide?.sectionShortLabel && (
                <span className="px-2 py-0.5 rounded-md bg-white text-neutral-950 text-xs font-bold">
                  {currentSlide.sectionShortLabel}
                </span>
              )}
              <span className="text-sm font-semibold text-white truncate">
                {currentSlide?.itemTitle ?? "Idle / Welcome Slide"}
              </span>
            </div>
            <span className="font-mono text-xs text-neutral-400">
              {itemSlides.length > 0
                ? `${activeSlideIndex + 1} / ${itemSlides.length}`
                : "—"}
            </span>
          </div>

          <div className="rounded-xl bg-neutral-950 border border-neutral-800 p-4 min-h-[140px] flex items-center justify-center text-center">
            <p className="text-base sm:text-lg font-medium text-neutral-100 whitespace-pre-line leading-relaxed">
              {currentSlide?.text || "Waiting for slide from Operator Console..."}
            </p>
          </div>

          {countdown.active && (
            <div className="text-xs font-mono text-amber-400 text-right">
              Countdown: {formatCountdown(countdown.remainingSeconds)}
            </div>
          )}

          {nextSlide && (
            <div className="pt-2 border-t border-neutral-800 text-xs text-neutral-400">
              <span className="font-semibold text-neutral-300 mr-1.5">
                Up Next ({nextSlide.sectionShortLabel ?? "Next"}):
              </span>
              {nextSlide.text.replace(/\n/g, " / ")}
            </div>
          )}
        </section>

        {itemSlides.length > 1 && (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">
              Jump to Slide
            </div>
            <div className="flex flex-wrap gap-1.5">
              {itemSlides.map((s, idx) => {
                const active = idx === activeSlideIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => issueGoto(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
                      active
                        ? "bg-white text-neutral-950 border-white"
                        : "bg-neutral-950 text-neutral-300 border-neutral-800 hover:border-neutral-600"
                    }`}
                  >
                    {s.sectionShortLabel ?? idx + 1}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <footer className="grid grid-cols-2 gap-3 pt-2">
        <button
          type="button"
          onClick={() => issueStep(-1)}
          disabled={itemSlides.length === 0 || activeSlideIndex <= 0}
          className="py-4 rounded-2xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-35 border border-neutral-700 text-white text-base font-bold flex items-center justify-center gap-2 transition active:scale-[0.98]"
        >
          <ChevronLeft className="w-5 h-5" />
          Previous
        </button>
        <button
          type="button"
          onClick={() => issueStep(1)}
          disabled={
            itemSlides.length === 0 || activeSlideIndex >= itemSlides.length - 1
          }
          className="py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-35 text-white text-base font-bold flex items-center justify-center gap-2 shadow-lg transition active:scale-[0.98]"
        >
          Next Slide
          <ChevronRight className="w-5 h-5" />
        </button>
      </footer>
    </div>
  );
}
