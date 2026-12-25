"use client";

import React, { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { ProjectionCanvas } from "@/components/ProjectionCanvas";
import {
  getDefaultLiveSyncState,
  loadLiveSyncState,
  subscribeToLiveSyncState,
} from "@/lib/sync";
import type { LiveSyncState } from "@/types/presenter";

export default function ProjectorPage() {
  const [syncState, setSyncState] = useState<LiveSyncState>(
    getDefaultLiveSyncState
  );
  const [ready, setReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHud, setShowHud] = useState(true);

  useEffect(() => {
    setSyncState(loadLiveSyncState());
    setReady(true);
    const unsubscribe = subscribeToLiveSyncState(setSyncState);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    if (!showHud) return;
    const t = setTimeout(() => setShowHud(false), 2600);
    return () => clearTimeout(t);
  }, [showHud]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  return (
    <div
      className="relative w-screen h-screen bg-black overflow-hidden"
      onMouseMove={() => setShowHud(true)}
      onDoubleClick={toggleFullscreen}
    >
      {ready && (
        <ProjectionCanvas
          slide={syncState.currentSlide}
          panicMode={syncState.panicMode}
          display={syncState.display}
          countdown={syncState.countdown}
          alert={syncState.alert}
        />
      )}

      {/* Auto-hiding Audience Window Controls */}
      <div
        className={`fixed top-4 right-4 z-50 flex items-center gap-2 transition-opacity duration-300 ${
          showHud ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <span className="px-2.5 py-1 rounded-full bg-slate-900/80 border border-white/15 text-[11px] text-slate-300 backdrop-blur-md">
          Audience Output · Double-click for Fullscreen
        </span>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-lg"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              Exit Fullscreen
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              Fullscreen
            </>
          )}
        </button>
      </div>
    </div>
  );
}
