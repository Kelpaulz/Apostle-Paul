"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, CornerDownLeft, Folder, Music, Search, X } from "lucide-react";
import { parseBibleReference } from "@/lib/bible";
import type { FolderOption } from "@/lib/serviceTree";
import type { BiblePassageConfig, BibleVersionId, Song } from "@/types/presenter";

interface CommandPaletteModalProps {
  songs: Song[];
  folders: FolderOption[];
  defaultFolderId: string | null;
  defaultVersionId?: BibleVersionId;
  onProjectScriptureNow: (config: BiblePassageConfig) => void;
  onAddScriptureToFolder: (
    config: BiblePassageConfig,
    folderId: string | null
  ) => void;
  onJumpToSongNow: (songId: string) => void;
  onAddSongToFolder: (songId: string, folderId: string | null) => void;
  onClose: () => void;
}

export function CommandPaletteModal({
  songs,
  folders,
  defaultFolderId,
  defaultVersionId = "KJV",
  onProjectScriptureNow,
  onAddScriptureToFolder,
  onJumpToSongNow,
  onAddSongToFolder,
  onClose,
}: CommandPaletteModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [targetFolderId, setTargetFolderId] = useState<string | null>(
    defaultFolderId
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const parsedRef = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return null;
    return parseBibleReference(trimmed);
  }, [query]);

  const matchingSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return songs.slice(0, 6);
    const numericMatch = q.match(/^#?\s*(\d+)$/);
    const exactNum = numericMatch ? Number(numericMatch[1]) : null;
    const numStr = numericMatch ? String(Number(numericMatch[1])) : null;

    const list = songs.filter((s) => {
      if (exactNum !== null && s.songNumber === exactNum) return true;
      if (
        numStr &&
        s.songNumber !== undefined &&
        String(s.songNumber).startsWith(numStr)
      ) {
        return true;
      }
      return (
        s.title.toLowerCase().includes(q) ||
        s.author.toLowerCase().includes(q) ||
        (s.ccli && s.ccli.includes(q)) ||
        (s.key && s.key.toLowerCase() === q)
      );
    });

    if (exactNum !== null) {
      list.sort((a, b) => {
        const aExact = a.songNumber === exactNum ? 0 : 1;
        const bExact = b.songNumber === exactNum ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        return (a.songNumber ?? 999999) - (b.songNumber ?? 999999);
      });
    }
    return list.slice(0, 8);
  }, [songs, query]);

  const results = useMemo(() => {
    const items: Array<
      | { kind: "scripture"; ref: NonNullable<typeof parsedRef> }
      | { kind: "song"; song: Song }
    > = [];
    if (parsedRef) {
      items.push({ kind: "scripture", ref: parsedRef });
    }
    for (const song of matchingSongs) {
      items.push({ kind: "song", song });
    }
    return items;
  }, [parsedRef, matchingSongs]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const executeItem = (
    item: (typeof results)[number],
    appendToFolder: boolean
  ) => {
    if (item.kind === "scripture") {
      const startV = item.ref.startVerse ?? 1;
      const endV = item.ref.endVerse ?? item.ref.startVerse ?? 3;
      const formattedRef =
        startV === endV
          ? `${item.ref.book} ${item.ref.chapter}:${startV}`
          : `${item.ref.book} ${item.ref.chapter}:${startV}-${endV}`;
      const cfg: BiblePassageConfig = {
        reference: formattedRef,
        book: item.ref.book,
        chapter: item.ref.chapter,
        startVerse: startV,
        endVerse: endV,
        versionId: defaultVersionId,
        versesPerSlide: 2,
      };
      if (appendToFolder) {
        onAddScriptureToFolder(cfg, targetFolderId);
      } else {
        onProjectScriptureNow(cfg);
      }
      onClose();
      return;
    }

    if (appendToFolder) {
      onAddSongToFolder(item.song.id, targetFolderId);
    } else {
      onJumpToSongNow(item.song.id);
    }
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(results.length - 1, i + 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === "Enter" && results[selectedIdx]) {
      e.preventDefault();
      executeItem(results[selectedIdx], e.shiftKey);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-neutral-800">
          <Search className="w-4 h-4 text-slate-500 dark:text-neutral-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type hymn # (e.g. #42), scripture (Romans 8:28), or song title..."
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick jump"
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-neutral-400">
              No matching scripture reference or song found.
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === selectedIdx;
              if (item.kind === "scripture") {
                const startV = item.ref.startVerse ?? 1;
                const endV = item.ref.endVerse ?? item.ref.startVerse ?? 3;
                const formattedRef =
                  startV === endV
                    ? `${item.ref.book} ${item.ref.chapter}:${startV}`
                    : `${item.ref.book} ${item.ref.chapter}:${startV}-${endV}`;
                return (
                  <button
                    key={`scr-${formattedRef}`}
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={(e) => executeItem(item, e.shiftKey)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition ${
                      active
                        ? "bg-blue-600 text-white"
                        : "text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <BookOpen className="w-4 h-4 shrink-0 text-current" />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold truncate">
                          {formattedRef} ({defaultVersionId})
                        </span>
                        <span
                          className={`block text-[11px] truncate ${
                            active
                              ? "text-blue-100"
                              : "text-slate-500 dark:text-neutral-400"
                          }`}
                        >
                          Project instant scripture
                        </span>
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono shrink-0 opacity-80">
                      <CornerDownLeft className="w-3 h-3" />
                      Live
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={item.song.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={(e) => executeItem(item, e.shiftKey)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition ${
                    active
                      ? "bg-blue-600 text-white"
                      : "text-slate-800 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Music className="w-4 h-4 shrink-0 text-current" />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold truncate">
                        {item.song.songNumber ? (
                          <span className="font-mono opacity-75 mr-1.5">
                            #{item.song.songNumber}
                          </span>
                        ) : null}
                        {item.song.title}
                      </span>
                      <span
                        className={`block text-[11px] truncate ${
                          active
                            ? "text-blue-100"
                            : "text-slate-500 dark:text-neutral-400"
                        }`}
                      >
                        {item.song.author}
                        {item.song.key ? ` · Key ${item.song.key}` : ""}
                        {item.song.ccli ? ` · CCLI ${item.song.ccli}` : ""}
                      </span>
                    </span>
                  </span>
                  <span className="text-[10px] font-mono shrink-0 opacity-80">
                    Song
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-neutral-700 font-mono text-[10px]">
                Enter
              </kbd>{" "}
              Project Live
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-neutral-700 font-mono text-[10px]">
                Shift+Enter
              </kbd>{" "}
              Add to Folder
            </span>
          </div>

          {folders.length > 0 && (
            <label className="inline-flex items-center gap-1.5">
              <Folder className="w-3 h-3 text-current" />
              <select
                value={targetFolderId ?? ""}
                onChange={(e) => setTargetFolderId(e.target.value || null)}
                aria-label="Target folder for Shift+Enter"
                className="bg-transparent text-[11px] font-medium text-slate-800 dark:text-neutral-200 focus:outline-none"
              >
                {folders.map((f) => (
                  <option
                    key={f.id}
                    value={f.id}
                    className="bg-white dark:bg-neutral-900"
                  >
                    {f.name}
                  </option>
                ))}
                <option value="" className="bg-white dark:bg-neutral-900">
                  Service Root
                </option>
              </select>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
