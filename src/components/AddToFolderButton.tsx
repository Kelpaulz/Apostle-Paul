"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Folder, ListPlus } from "lucide-react";
import type { FolderOption } from "@/lib/serviceTree";

interface AddToFolderButtonProps {
  folders: FolderOption[];
  selectedFolderId: string | null;
  onSelectFolder: (folderId: string | null) => void;
  label?: string;
  className?: string;
}

export function AddToFolderButton({
  folders,
  selectedFolderId,
  onSelectFolder,
  label = "Add to Folder",
  className = "",
}: AddToFolderButtonProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const updatePos = () => {
      const btn = buttonRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = 224;
      const estimatedHeight = Math.min(280, (folders.length + 2) * 36 + 16);
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
      const left = Math.max(
        8,
        Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)
      );
      setCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        left,
        openUp,
      });
    };

    updatePos();

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open, folders.length]);

  const menu =
    open && coords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Choose Service Order folder"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: 224,
              transform: coords.openUp ? "translateY(-100%)" : undefined,
            }}
            className="z-50 rounded-xl border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-2xl p-1.5"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 border-b border-slate-100 dark:border-neutral-800 mb-1">
              Select Service Folder
            </div>
            <div className="max-h-60 overflow-y-auto space-y-0.5">
              {folders.map((f) => {
                const isDefault = selectedFolderId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectFolder(f.id);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition ${
                      isDefault
                        ? "bg-slate-100 dark:bg-neutral-800 text-slate-900 dark:text-white font-semibold"
                        : "text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800"
                    }`}
                    style={{ paddingLeft: `${10 + f.depth * 12}px` }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Folder className="w-3.5 h-3.5 text-current shrink-0" />
                      <span className="truncate">{f.name}</span>
                    </span>
                    {isDefault && (
                      <span className="text-[10px] font-mono text-slate-500 dark:text-neutral-400 shrink-0">
                        Active
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onSelectFolder(null);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs text-left transition border-t border-slate-100 dark:border-neutral-800 mt-1 pt-2 ${
                  selectedFolderId === null
                    ? "bg-slate-100 dark:bg-neutral-800 text-slate-900 dark:text-white font-semibold"
                    : "text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Folder className="w-3.5 h-3.5 text-current shrink-0 opacity-70" />
                  <span className="truncate">Service Root</span>
                </span>
                {selectedFolderId === null && (
                  <span className="text-[10px] font-mono text-slate-500 dark:text-neutral-400 shrink-0">
                    Active
                  </span>
                )}
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-semibold text-slate-900 dark:text-white transition ${className}`}
      >
        <ListPlus className="w-3.5 h-3.5 text-current" />
        <span>{label}</span>
        <ChevronDown
          className={`w-3 h-3 text-current transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {menu}
    </>
  );
}
