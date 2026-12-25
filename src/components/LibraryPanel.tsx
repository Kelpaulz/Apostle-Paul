"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Copy,
  Edit3,
  Eye,
  FileUp,
  Folder,
  Music,
  Plus,
  Presentation,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { parseChordProOrTextSong, stripChords } from "@/lib/songs";
import type { FolderOption } from "@/lib/serviceTree";
import type { Song } from "@/types/presenter";
import { AddToFolderButton } from "./AddToFolderButton";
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
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [previewSong, setPreviewSong] = useState<Song | null>(null);
  const [dbImporting, setDbImporting] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const songFileRef = useRef<HTMLInputElement>(null);

  const handleSongFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !onImportSongs) return;
    setDbError(null);
    const imported: Song[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const lower = f.name.toLowerCase();
      if (
        lower.endsWith(".db") ||
        lower.endsWith(".sqlite") ||
        lower.endsWith(".sqlite3")
      ) {
        setDbImporting(true);
        try {
          const form = new FormData();
          form.append("file", f);
          const res = await fetch("/api/songs/import-db", {
            method: "POST",
            body: form,
          });
          const data = (await res.json()) as {
            songs?: Song[];
            error?: string;
          };
          if (!res.ok || !Array.isArray(data.songs)) {
            setDbError(data.error ?? `Failed to import ${f.name}`);
          } else {
            imported.push(...data.songs);
          }
        } catch (err) {
          setDbError(
            err instanceof Error ? err.message : `Failed to import ${f.name}`
          );
        } finally {
          setDbImporting(false);
        }
        continue;
      }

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
    const numericMatch = q.match(/^#?\s*(\d+)$/);
    const exactNum = numericMatch ? Number(numericMatch[1]) : null;
    const numStr = numericMatch ? String(Number(numericMatch[1])) : null;

    const matches = songs.filter((s) => {
      if (exactNum !== null && s.songNumber === exactNum) return true;
      if (
        numStr &&
        s.songNumber !== undefined &&
        String(s.songNumber).startsWith(numStr)
      ) {
        return true;
      }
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

    if (exactNum !== null) {
      matches.sort((a, b) => {
        const aExact = a.songNumber === exactNum ? 0 : 1;
        const bExact = b.songNumber === exactNum ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
        return (a.songNumber ?? 999999) - (b.songNumber ?? 999999);
      });
    }
    return matches;
  }, [songs, search]);

  return (
    <div className="space-y-4">
      <SectionCard
        sectionKey="library.search"
        title={`Song & Hymn Search (${songs.length})`}
        icon={<Music className="w-4 h-4 text-current shrink-0" />}
        isHidden={Boolean(hiddenSections["library.search"])}
        onToggleHidden={onToggleSection}
        headerActions={
          <button
            type="button"
            onClick={onCreateSong}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-current" />
            New Song
          </button>
        }
      >
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleLimit(60);
            }}
            placeholder="Search by hymn number (e.g. #42), title, author, key, or lyrics..."
            className="w-full rounded-xl bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
          />
        </div>

        {dbError && (
          <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 text-xs text-rose-700 dark:text-rose-200">
            {dbError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-neutral-300 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 rounded-lg px-2.5 py-1.5">
            <Folder className="w-3.5 h-3.5 text-current shrink-0" />
            <span className="text-slate-500 dark:text-neutral-400 whitespace-nowrap">
              Default Folder:
            </span>
            <select
              value={targetFolderId ?? ""}
              onChange={(e) => onChangeTargetFolder(e.target.value || null)}
              aria-label="Default target folder"
              className="bg-transparent text-xs font-medium text-slate-900 dark:text-white focus:outline-none max-w-[160px]"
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
          {onImportSongs && (
            <>
              <button
                type="button"
                disabled={dbImporting}
                onClick={() => songFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-200 disabled:opacity-50"
              >
                <FileUp className="w-3.5 h-3.5 text-current" />
                {dbImporting ? "Importing DB..." : "Import .cho/.txt/.db"}
              </button>
              <input
                ref={songFileRef}
                type="file"
                multiple
                accept=".cho,.chopro,.crd,.txt,.pro,.db,.sqlite,.sqlite3"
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
            <Presentation className="w-3.5 h-3.5 text-current" />
            + Sermon / Slides
          </button>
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
          {filteredSongs.slice(0, visibleLimit).map((song) => {
            const previewLyrics = stripChords(song.sections[0]?.lyrics ?? "")
              .split("\n")
              .slice(0, 2)
              .join(" / ");
            const metaParts: string[] = [];
            if (song.key) metaParts.push(`Key ${song.key}`);
            if (song.tempo) metaParts.push(`${song.tempo} BPM`);
            if (song.author) metaParts.push(song.author);
            metaParts.push(`${song.sections.length} blocks`);
            metaParts.push(`${song.arrangement.length} in flow`);

            return (
              <div
                key={song.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-neutral-800/40 transition"
              >
                <div className="min-w-0 space-y-1">
                  <button
                    type="button"
                    onClick={() => setPreviewSong(song)}
                    className="text-left block w-full group focus:outline-none"
                    title="Preview full lyrics"
                  >
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:underline truncate">
                      {song.songNumber ? (
                        <span className="font-mono text-slate-500 dark:text-neutral-400 mr-1.5">
                          #{song.songNumber}
                        </span>
                      ) : null}
                      {song.title}
                    </h3>
                  </button>
                  <div className="text-xs text-slate-500 dark:text-neutral-400">
                    {metaParts.join(" · ")}
                  </div>
                  <p className="text-xs text-slate-400 dark:text-neutral-500 italic truncate">
                    &ldquo;{previewLyrics}&rdquo;
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-1.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-neutral-800 shrink-0 w-full sm:w-auto">
                  <AddToFolderButton
                    folders={folders}
                    selectedFolderId={targetFolderId}
                    onSelectFolder={(folderId) => {
                      onChangeTargetFolder(folderId);
                      onAddSongToService(song.id, folderId);
                    }}
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewSong(song)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 text-xs font-medium"
                      title="Preview Song Lyrics"
                    >
                      <Eye className="w-3.5 h-3.5 text-current" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditSong(song)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 text-xs font-medium"
                      title="Edit Song"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-current" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSong(song)}
                      className="p-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300"
                      title="Duplicate Song"
                    >
                      <Copy className="w-3.5 h-3.5 text-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSong(song.id)}
                      className="p-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-rose-50 dark:hover:bg-rose-500/20 border border-slate-200 dark:border-neutral-700 text-slate-500 hover:text-rose-600 dark:text-neutral-400 dark:hover:text-rose-300"
                      title="Delete Song"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-current" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredSongs.length > visibleLimit && (
            <div className="p-4 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 100)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-semibold text-slate-800 dark:text-neutral-200 transition"
              >
                Show more ({filteredSongs.length - visibleLimit} remaining)
              </button>
            </div>
          )}

          {filteredSongs.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-neutral-400">
              No songs match &ldquo;{search}&rdquo;. Click <strong>New Song</strong> above to create one!
            </div>
          )}
        </div>
      </SectionCard>

      {previewSong && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setPreviewSong(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-neutral-800 shrink-0">
              <div className="min-w-0 space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                  {previewSong.songNumber ? (
                    <span className="font-mono text-slate-500 dark:text-neutral-400 mr-1.5">
                      #{previewSong.songNumber}
                    </span>
                  ) : null}
                  {previewSong.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  {[
                    previewSong.key ? `Key ${previewSong.key}` : null,
                    previewSong.tempo ? `${previewSong.tempo} BPM` : null,
                    previewSong.author || null,
                    previewSong.ccli ? `CCLI ${previewSong.ccli}` : null,
                    `${previewSong.sections.length} blocks`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSong(null)}
                aria-label="Close song preview"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800 shrink-0"
              >
                <X className="w-4 h-4 text-current" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {previewSong.sections.map((section) => (
                <div
                  key={section.id}
                  className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 p-4 space-y-1.5"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                    {section.label}
                  </div>
                  <p className="text-sm text-slate-800 dark:text-neutral-100 whitespace-pre-line leading-relaxed">
                    {stripChords(section.lyrics)}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const s = previewSong;
                  setPreviewSong(null);
                  onEditSong(s);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100"
              >
                <Edit3 className="w-3.5 h-3.5 text-current" />
                Edit Song
              </button>
              <div className="flex items-center gap-2">
                <AddToFolderButton
                  folders={folders}
                  selectedFolderId={targetFolderId}
                  onSelectFolder={(folderId) => {
                    onChangeTargetFolder(folderId);
                    onAddSongToService(previewSong.id, folderId);
                    setPreviewSong(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setPreviewSong(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
