"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Copy,
  Edit3,
  FileUp,
  Folder,
  ListPlus,
  Music,
  Plus,
  Presentation,
  Search,
  Trash2,
} from "lucide-react";
import { parseChordProOrTextSong, stripChords } from "@/lib/songs";
import type { FolderOption } from "@/lib/serviceTree";
import type { Song } from "@/types/presenter";
import { SectionCard } from "./SectionCard";

interface LibraryPanelProps {
  songs: Song[];
  folders: FolderOption[];
  targetFolderId: string | null;
  onChangeTargetFolder: (folderId: string | null) => void;
  hiddenSections: Record<string, boolean>;
  onToggleSection: (key: string) => void;
  onCreateSong: () => void;
  onEditSong: (song: Song) => void;
  onDuplicateSong: (song: Song) => void;
  onDeleteSong: (songId: string) => void;
  onAddSongToService: (songId: string, folderId: string | null) => void;
  onCreateCustomDeck: () => void;
  onImportSongs?: (songs: Song[]) => void;
}

export function LibraryPanel({
  songs,
  folders,
  targetFolderId,
  onChangeTargetFolder,
  hiddenSections,
  onToggleSection,
  onCreateSong,
  onEditSong,
  onDuplicateSong,
  onDeleteSong,
  onAddSongToService,
  onCreateCustomDeck,
  onImportSongs,
}: LibraryPanelProps) {
  const [search, setSearch] = useState("");
  const songFileRef = useRef<HTMLInputElement>(null);

  const handleSongFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !onImportSongs) return;
    const imported: Song[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        const text = await f.text();
        imported.push(parseChordProOrTextSong(text, f.name));
      } catch {
        // Skip unreadable files
      }
    }
    if (imported.length > 0) {
      onImportSongs(imported);
    }
  };

  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter((s) => {
      if (
        s.title.toLowerCase().includes(q) ||
        s.author.toLowerCase().includes(q) ||
        (s.ccli && s.ccli.includes(q)) ||
        (s.key && s.key.toLowerCase() === q)
      ) {
        return true;
      }
      return s.sections.some((sec) =>
        stripChords(sec.lyrics).toLowerCase().includes(q)
      );
    });
  }, [songs, search]);

  return (
    <div className="space-y-5">
      <SectionCard
        sectionKey="library.search"
        title={`Song & Hymn Search (${songs.length})`}
        icon={<Music className="w-4 h-4 text-amber-500 dark:text-amber-400" />}
        isHidden={Boolean(hiddenSections["library.search"])}
        onToggleHidden={onToggleSection}
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            {folders.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 rounded-lg px-2.5 py-1.5">
                <Folder className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                <span className="text-slate-400">Into:</span>
                <select
                  value={targetFolderId ?? ""}
                  onChange={(e) =>
                    onChangeTargetFolder(e.target.value || null)
                  }
                  aria-label="Target Folder"
                  className="bg-transparent text-xs font-medium text-slate-900 dark:text-white focus:outline-none"
                >
                  {folders.map((f) => (
                    <option
                      key={f.id}
                      value={f.id}
                      className="bg-white dark:bg-neutral-900"
                    >
                      {"— ".repeat(f.depth)}
                      {f.name}
                    </option>
                  ))}
                  <option value="" className="bg-white dark:bg-neutral-900">
                    Service Root
                  </option>
                </select>
              </label>
            )}
            {onImportSongs && (
              <>
                <button
                  type="button"
                  onClick={() => songFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-200"
                >
                  <FileUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Import .cho/.txt
                </button>
                <input
                  ref={songFileRef}
                  type="file"
                  multiple
                  accept=".cho,.chopro,.crd,.txt,.pro"
                  className="hidden"
                  onChange={(e) => {
                    void handleSongFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </>
            )}
            <button
              type="button"
              onClick={onCreateCustomDeck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-200"
            >
              <Presentation className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              + Sermon / Slides
            </button>
            <button
              type="button"
              onClick={onCreateSong}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              New Song
            </button>
          </div>
        }
      >
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by song title, author, CCLI #, key, or lyrics..."
            className="w-full rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-blue-500"
          />
        </div>
      </SectionCard>

      <SectionCard
        sectionKey="library.list"
        title={`Songs & Hymns (${filteredSongs.length})`}
        isHidden={Boolean(hiddenSections["library.list"])}
        onToggleHidden={onToggleSection}
        noBodyPadding
      >
        <div className="divide-y divide-slate-100 dark:divide-neutral-800">
          {filteredSongs.map((song) => {
            const previewLyrics = stripChords(song.sections[0]?.lyrics ?? "")
              .split("\n")
              .slice(0, 2)
              .join(" / ");
            return (
              <div
                key={song.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-neutral-800/40 transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {song.title}
                    </h3>
                    {song.key && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35 text-[10px] font-semibold">
                        Key {song.key}
                      </span>
                    )}
                    {song.tempo && (
                      <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35 text-[10px] font-medium">
                        {song.tempo} BPM
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-neutral-400">
                    {song.author} · {song.sections.length} sections ·{" "}
                    {song.arrangement.length} in arrangement
                  </div>
                  <p className="text-xs text-slate-400 dark:text-neutral-500 italic truncate">
                    &ldquo;{previewLyrics}&rdquo;
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAddSongToService(song.id, targetFolderId)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:border-amber-500/40 dark:text-amber-300 text-xs font-semibold transition"
                  >
                    <ListPlus className="w-3.5 h-3.5" />
                    Add to Folder
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditSong(song)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 text-xs font-medium"
                    title="Edit Song"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateSong(song)}
                    className="p-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                    title="Duplicate Song"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSong(song.id)}
                    className="p-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-rose-50 dark:hover:bg-rose-500/20 border border-slate-200 dark:border-neutral-700 text-slate-400 hover:text-rose-600 dark:hover:text-rose-300"
                    title="Delete Song"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredSongs.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-neutral-400">
              No songs match &ldquo;{search}&rdquo;. Click <strong>New Song</strong> above to create one!
            </div>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
