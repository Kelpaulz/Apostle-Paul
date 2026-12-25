"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ClipboardPaste,
  FileUp,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  autoSplitLyricsText,
  inferSectionMeta,
  parseChordProOrTextSong,
  parseLyricsToSections,
  transposeChord,
  transposeLyrics,
} from "@/lib/songs";
import type { SectionType, Song, SongSection } from "@/types/presenter";

interface SongEditorModalProps {
  song: Song | null;
  onSave: (song: Song) => void;
  onClose: () => void;
}

const SECTION_TYPE_OPTIONS: { type: SectionType; label: string; short: string }[] = [
  { type: "verse", label: "Verse", short: "V" },
  { type: "chorus", label: "Chorus", short: "C" },
  { type: "pre-chorus", label: "Pre-Chorus", short: "PC" },
  { type: "bridge", label: "Bridge", short: "B" },
  { type: "tag", label: "Tag", short: "Tag" },
  { type: "intro", label: "Intro", short: "In" },
  { type: "ending", label: "Ending", short: "End" },
];

export function SongEditorModal({ song, onSave, onClose }: SongEditorModalProps) {
  const isNew = !song;
  const [title, setTitle] = useState(song?.title ?? "");
  const [author, setAuthor] = useState(song?.author ?? "");
  const [ccli, setCcli] = useState(song?.ccli ?? "");
  const [keySignature, setKeySignature] = useState(song?.key ?? "G");
  const [tempo, setTempo] = useState(song?.tempo ? String(song.tempo) : "80");
  const [copyright, setCopyright] = useState(song?.copyright ?? "Public Domain");
  const [notes, setNotes] = useState(song?.notes ?? "");

  const [sections, setSections] = useState<SongSection[]>(() =>
    song?.sections.length
      ? song.sections
      : [
          {
            id: `sec-${Date.now()}-0`,
            type: "verse",
            label: "Verse 1",
            shortLabel: "V1",
            lyrics: "",
          },
        ]
  );

  const [arrangement, setArrangement] = useState<string[]>(() =>
    song?.arrangement.length
      ? song.arrangement
      : sections.map((s) => s.id)
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showPasteImporter, setShowPasteImporter] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const sectionMap = useMemo(
    () => new Map(sections.map((s) => [s.id, s])),
    [sections]
  );

  const totalSlideCount = useMemo(() => {
    return arrangement.reduce((count, id) => {
      const sec = sectionMap.get(id);
      if (!sec) return count;
      const parts = sec.lyrics
        .split(/\n\s*---\s*\n/g)
        .map((p) => p.trim())
        .filter(Boolean);
      return count + Math.max(1, parts.length);
    }, 0);
  }, [arrangement, sectionMap]);

  const handleAddSection = (type: SectionType) => {
    const existingOfType = sections.filter((s) => s.type === type).length + 1;
    const option = SECTION_TYPE_OPTIONS.find((o) => o.type === type)!;
    const needsNumber = type === "verse" || existingOfType > 1;
    const label = needsNumber ? `${option.label} ${existingOfType}` : option.label;
    const shortLabel =
      type === "verse" || existingOfType > 1
        ? `${option.short}${existingOfType}`
        : option.short;

    const newSec: SongSection = {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      label,
      shortLabel,
      lyrics: "",
    };
    setSections((prev) => [...prev, newSec]);
    setArrangement((prev) => [...prev, newSec.id]);
  };

  const handleUpdateSection = (
    id: string,
    patch: Partial<Pick<SongSection, "label" | "shortLabel" | "lyrics" | "type">>
  ) => {
    setSections((prev) =>
      prev.map((sec) => (sec.id === id ? { ...sec, ...patch } : sec))
    );
  };

  const handleDeleteSection = (id: string) => {
    if (sections.length <= 1) return;
    setSections((prev) => prev.filter((s) => s.id !== id));
    setArrangement((prev) => prev.filter((arrId) => arrId !== id));
  };

  const handleParsePaste = () => {
    if (!pasteText.trim()) return;
    const parsed = parseLyricsToSections(pasteText);
    setSections(parsed.sections);
    setArrangement(parsed.arrangement);
    setPasteText("");
    setShowPasteImporter(false);
  };

  const handleImportChordProFile = async (file: File) => {
    try {
      const content = await file.text();
      const imported = parseChordProOrTextSong(content, file.name);
      if (imported.title && !title.trim()) setTitle(imported.title);
      if (imported.author && !author.trim()) setAuthor(imported.author);
      if (imported.key) setKeySignature(imported.key);
      if (imported.tempo) setTempo(String(imported.tempo));
      if (imported.ccli && !ccli.trim()) setCcli(imported.ccli);
      if (imported.copyright && !copyright.trim()) {
        setCopyright(imported.copyright);
      }
      if (imported.notes && !notes.trim()) setNotes(imported.notes);
      setSections(imported.sections);
      setArrangement(imported.arrangement);
      setShowPasteImporter(false);
      setError(null);
    } catch {
      setError("Could not read this song file (.cho / .txt).");
    }
  };

  const handleTranspose = (delta: -1 | 1) => {
    const nextKey = keySignature.trim()
      ? transposeChord(keySignature.trim(), delta)
      : "";
    const preferFlats = /^(F|Bb|Eb|Ab|Db|Gb|Dm|Gm|Cm)\b/.test(nextKey);
    if (nextKey) {
      setKeySignature(nextKey);
    }
    setSections((prev) =>
      prev.map((sec) => ({
        ...sec,
        lyrics: transposeLyrics(sec.lyrics, delta, preferFlats),
      }))
    );
  };

  const handleAutoSplitAllSections = () => {
    setSections((prev) =>
      prev.map((sec) => ({
        ...sec,
        lyrics: autoSplitLyricsText(sec.lyrics, 4),
      }))
    );
  };

  const moveArrangementItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= arrangement.length) return;
    setArrangement((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeArrangementAt = (index: number) => {
    setArrangement((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a song title.");
      return;
    }
    const validSections = sections.filter((s) => s.lyrics.trim().length > 0);
    if (validSections.length === 0) {
      setError("Please add lyrics to at least one section.");
      return;
    }
    const validIds = new Set(validSections.map((s) => s.id));
    const cleanedArrangement = arrangement.filter((id) => validIds.has(id));
    const finalArrangement =
      cleanedArrangement.length > 0
        ? cleanedArrangement
        : validSections.map((s) => s.id);

    const normalizedSections = validSections.map((sec, idx) => {
      if (!sec.label.trim()) {
        const meta = inferSectionMeta(sec.type, idx);
        return { ...sec, label: meta.label, shortLabel: meta.shortLabel };
      }
      return sec;
    });

    onSave({
      id: song?.id ?? `song-${Date.now()}`,
      title: title.trim(),
      author: author.trim() || "Unknown Author",
      ccli: ccli.trim() || undefined,
      key: keySignature.trim() || undefined,
      tempo: Number(tempo) > 0 ? Number(tempo) : undefined,
      copyright: copyright.trim() || "Public Domain",
      notes: notes.trim() || undefined,
      sections: normalizedSections,
      arrangement: finalArrangement,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-neutral-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {isNew ? "Create New Song / Hymn" : `Edit Song: ${song.title}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Supports inline ChordPro chords like{" "}
              <code className="text-amber-700 dark:text-amber-300">[G]</code> (shown on Stage
              Monitor, hidden on Audience screen) and{" "}
              <code className="text-amber-700 dark:text-amber-300">---</code> for slide breaks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-800"
            aria-label="Close song editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Song Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Praise to the Lord, the Almighty"
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Author / Composer
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. Joachim Neander"
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
            <div className="md:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Key &amp; Transpose
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleTranspose(-1)}
                  title="Transpose down 1 semitone"
                  className="px-2 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-bold text-slate-700 dark:text-neutral-200"
                >
                  −1
                </button>
                <input
                  type="text"
                  value={keySignature}
                  onChange={(e) => setKeySignature(e.target.value)}
                  placeholder="G"
                  className="w-full min-w-0 rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-2 py-2 text-center text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />
                <button
                  type="button"
                  onClick={() => handleTranspose(1)}
                  title="Transpose up 1 semitone"
                  className="px-2 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-bold text-slate-700 dark:text-neutral-200"
                >
                  +1
                </button>
              </div>
            </div>
            <div className="md:col-span-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                BPM
              </label>
              <input
                type="number"
                value={tempo}
                onChange={(e) => setTempo(e.target.value)}
                placeholder="80"
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                CCLI Song #
              </label>
              <input
                type="text"
                value={ccli}
                onChange={(e) => setCcli(e.target.value)}
                placeholder="Optional CCLI #"
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Copyright Footer
              </label>
              <input
                type="text"
                value={copyright}
                onChange={(e) => setCopyright(e.target.value)}
                placeholder="Public Domain"
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-neutral-300">
                <ClipboardPaste className="w-4 h-4 text-current shrink-0" />
                <span>
                  Have lyrics or ChordPro text ready? Auto-split paragraphs &{" "}
                  <code>[Chorus]</code> headings into sections.
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-100"
                >
                  <FileUp className="w-3.5 h-3.5 text-current" />
                  Import .cho / .txt
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".cho,.chopro,.crd,.txt,.pro"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportChordProFile(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPasteImporter((v) => !v)}
                  className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-blue-600 dark:text-neutral-100"
                >
                  {showPasteImporter ? "Hide Importer" : "Paste & Auto-Parse"}
                </button>
              </div>
            </div>
            {showPasteImporter && (
              <div className="mt-3 space-y-2.5">
                <textarea
                  rows={6}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={`[Verse 1]\n[G]Praise to the Lord, the [D]Almighty\n\n[Chorus]\nLet everything that has breath praise the Lord`}
                  className="w-full rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 p-3 text-sm font-mono text-slate-900 dark:text-neutral-100 focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleParsePaste}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Parse into Sections
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Playback Arrangement Order
                </h3>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Reuse Chorus or Bridge sections without retyping lyrics ({totalSlideCount} projected slides total).
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setArrangement((prev) => [...prev, sec.id])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200"
                  >
                    <Plus className="w-3 h-3" />
                    {sec.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {arrangement.map((secId, idx) => {
                const sec = sectionMap.get(secId);
                if (!sec) return null;
                return (
                  <div
                    key={`${secId}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      {sec.shortLabel}
                    </span>
                    <span className="text-slate-500 dark:text-neutral-400 hidden sm:inline">
                      ({sec.label})
                    </span>
                    <button
                      type="button"
                      onClick={() => moveArrangementItem(idx, -1)}
                      disabled={idx === 0}
                      className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
                      title="Move earlier"
                    >
                      <ArrowUp className="w-3 h-3 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveArrangementItem(idx, 1)}
                      disabled={idx === arrangement.length - 1}
                      className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
                      title="Move later"
                    >
                      <ArrowDown className="w-3 h-3 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeArrangementAt(idx)}
                      className="p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                      title="Remove from arrangement"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
              {arrangement.length === 0 && (
                <span className="text-xs text-slate-400 italic">
                  Click a section chip above to build your arrangement order.
                </span>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Song Sections
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={handleAutoSplitAllSections}
                  title="Split dense sections into 4-line slides using ---"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-xs font-medium text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                >
                  <Scissors className="w-3 h-3" />
                  Auto-Split 4 Lines
                </button>
                {SECTION_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => handleAddSection(opt.type)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-neutral-800 hover:bg-slate-100 dark:hover:bg-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 border border-slate-200 dark:border-neutral-700"
                  >
                    <Plus className="w-3 h-3 text-current" />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {sections.map((sec) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.shortLabel}
                        onChange={(e) =>
                          handleUpdateSection(sec.id, { shortLabel: e.target.value })
                        }
                        aria-label="Short badge label"
                        className="w-14 rounded-md bg-amber-100 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 px-2 py-1 text-center text-xs font-bold text-amber-800 dark:text-amber-300 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={sec.label}
                        onChange={(e) =>
                          handleUpdateSection(sec.id, { label: e.target.value })
                        }
                        aria-label="Section label"
                        className="rounded-md bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSection(sec.id)}
                      disabled={sections.length <= 1}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={sec.lyrics}
                    onChange={(e) =>
                      handleUpdateSection(sec.id, { lyrics: e.target.value })
                    }
                    placeholder="Enter lyrics... (put --- on its own line to split into two slides)"
                    className="w-full rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-3 text-sm text-slate-900 dark:text-neutral-100 leading-relaxed focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
              Band / Operator Cue Notes (visible on Operator & Stage Monitor only)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Acoustic intro 4 bars; repeat Chorus softly at end"
              className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            />
          </div>
        </form>

        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-900">
          <span className="text-xs text-slate-500 dark:text-neutral-400">
            {sections.length} section{sections.length === 1 ? "" : "s"} ·{" "}
            {totalSlideCount} slide{totalSlideCount === 1 ? "" : "s"} in arrangement
          </span>
          <div className="flex items-center gap-2.5">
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
              {isNew ? "Save Song to Library" : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
