"use client";

import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileUp,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { importDocumentToDeck } from "@/lib/documentImport";
import { saveMediaFile } from "@/lib/mediaStorage";
import type {
  CustomSlideDeck,
  CustomSlidePage,
  RichParagraph,
  RichSlideLayout,
} from "@/types/presenter";

function buildUpdatedRichParagraphs(
  text: string,
  templateParas: RichParagraph[] | undefined,
  isHeading: boolean
): RichParagraph[] {
  const samplePara = templateParas?.[0];
  const sampleRun = samplePara?.runs?.[0];
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const existing = templateParas?.[i];
    const baseRun = existing?.runs?.[0] ?? sampleRun;
    return {
      align: existing?.align ?? samplePara?.align ?? "left",
      isHeading,
      bullet: line.trimStart().startsWith("• ") ? true : existing?.bullet,
      backgroundCss: existing?.backgroundCss,
      runs: [
        {
          text: line.replace(/^•\s+/, ""),
          bold: baseRun?.bold ?? isHeading,
          italic: baseRun?.italic,
          underline: baseRun?.underline,
          color: baseRun?.color ?? "#111827",
          fontSizePt: baseRun?.fontSizePt ?? (isHeading ? 30 : 20),
          fontFamily: baseRun?.fontFamily,
        },
      ],
    };
  });
}

function syncTextPatchToRichLayout(
  slide: CustomSlidePage,
  patch: Partial<CustomSlidePage>
): CustomSlidePage {
  if (!slide.richLayout || ("richLayout" in patch && patch.richLayout === undefined)) {
    return { ...slide, ...patch };
  }

  const shouldSyncText =
    patch.heading !== undefined || patch.body !== undefined;
  const shouldSyncImage = patch.imageUrl !== undefined;
  if (!shouldSyncText && !shouldSyncImage) {
    return { ...slide, ...patch };
  }

  const nextLayout: RichSlideLayout = {
    ...slide.richLayout,
    elements: slide.richLayout.elements.map((el) => ({ ...el })),
  };

  if (shouldSyncText) {
    const textIndices = nextLayout.elements
      .map((el, idx) => ({ el, idx }))
      .filter(({ el }) => el.paragraphs && el.paragraphs.length > 0);

    if (patch.heading !== undefined) {
      const titleEntry = textIndices.find(({ el }) =>
        el.paragraphs?.some((p) => p.isHeading)
      );
      if (titleEntry) {
        nextLayout.elements[titleEntry.idx] = {
          ...titleEntry.el,
          paragraphs: buildUpdatedRichParagraphs(
            patch.heading,
            titleEntry.el.paragraphs,
            true
          ),
        };
      }
    }

    if (patch.body !== undefined) {
      const bodyEntries = textIndices.filter(
        ({ el }) => !el.paragraphs?.some((p) => p.isHeading)
      );
      const targetEntry = bodyEntries[0] ?? textIndices[0];
      if (targetEntry) {
        nextLayout.elements[targetEntry.idx] = {
          ...targetEntry.el,
          paragraphs: buildUpdatedRichParagraphs(
            patch.body,
            targetEntry.el.paragraphs,
            Boolean(targetEntry.el.paragraphs?.[0]?.isHeading)
          ),
        };
      }
    }
  }

  return {
    ...slide,
    ...patch,
    richLayout: nextLayout,
  };
}

interface CustomSlideEditorModalProps {
  deck: CustomSlideDeck | null;
  onSave: (deck: CustomSlideDeck) => void;
  onClose: () => void;
}

export function CustomSlideEditorModal({
  deck,
  onSave,
  onClose,
}: CustomSlideEditorModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(deck?.title ?? "");
  const [kind, setKind] = useState<CustomSlideDeck["kind"]>(
    deck?.kind ?? "sermon"
  );
  const [sourceFileName, setSourceFileName] = useState<string | undefined>(
    deck?.sourceFileName
  );
  const [autoAdvanceSeconds, setAutoAdvanceSeconds] = useState(
    deck?.autoAdvanceSeconds ? String(deck.autoAdvanceSeconds) : ""
  );
  const [slides, setSlides] = useState<CustomSlidePage[]>(() =>
    deck?.slides.length
      ? deck.slides
      : [
          {
            id: `cslide-${Date.now()}`,
            heading: "",
            body: "",
            notes: "",
            imageUrl: "",
          },
        ]
  );
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImportFile = async (file: File) => {
    setError(null);
    setImporting(true);
    try {
      const imported = await importDocumentToDeck(file);
      if (!title.trim()) {
        setTitle(imported.title);
      }
      setSourceFileName(imported.sourceFileName);
      setSlides(imported.slides);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to import .docx or .pptx file."
      );
    } finally {
      setImporting(false);
    }
  };

  const handleAddSlide = () => {
    setSlides((prev) => [
      ...prev,
      {
        id: `cslide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        heading: title || "",
        body: "",
        notes: "",
        imageUrl: "",
      },
    ]);
  };

  const handleUpdateSlide = (
    id: string,
    patch: Partial<CustomSlidePage>
  ) => {
    setSlides((prev) =>
      prev.map((s) =>
        s.id === id ? syncTextPatchToRichLayout(s, patch) : s
      )
    );
  };

  const handleMoveSlide = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDuplicateSlide = (idx: number) => {
    const src = slides[idx];
    if (!src) return;
    const copy: CustomSlidePage = {
      ...src,
      id: `cslide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      richLayout: src.richLayout
        ? {
            ...src.richLayout,
            elements: src.richLayout.elements.map((el) => ({ ...el })),
          }
        : undefined,
    };
    setSlides((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const handleUploadSlideImage = async (slideId: string, file: File) => {
    const url = await saveMediaFile(file);
    handleUpdateSlide(slideId, { imageUrl: url });
  };

  const handleDeleteSlide = (id: string) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a deck title.");
      return;
    }
    const validSlides = slides.filter(
      (s) =>
        s.body.trim().length > 0 ||
        Boolean(s.heading && s.heading.trim().length > 0) ||
        Boolean(s.richLayout)
    );
    if (validSlides.length === 0) {
      setError("Please enter text or import slides first.");
      return;
    }
    const sec = Number(autoAdvanceSeconds);
    onSave({
      id: deck?.id ?? `deck-${Date.now()}`,
      title: title.trim(),
      kind,
      sourceFileName,
      autoAdvanceSeconds: sec > 0 ? sec : undefined,
      slides: validSlides.map((s) => ({
        ...s,
        heading: s.heading?.trim() || undefined,
        body: s.body.trim(),
        notes: s.notes?.trim() || undefined,
        imageUrl: s.imageUrl?.trim() || undefined,
      })),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-neutral-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {deck ? `Edit Slides: ${deck.title}` : "New Sermon / Announcement Slides"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Create custom slides or import <strong>.docx</strong> (Word) /{" "}
              <strong>.pptx</strong> (Windows, Mac, Keynote) preserving original design.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="px-4 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-sm">
              {error}
            </div>
          )}

          {/* Import .docx / .pptx banner */}
          <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-neutral-100 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-current" />
                Import Word (.docx) or PowerPoint / Keynote (.pptx)
              </div>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Preserves slide backgrounds, gradients, colors, fonts, alignment, and images from Windows & Mac.
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.pptx,.ppsx"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm"
              >
                <FileUp className="w-3.5 h-3.5" />
                {importing ? "Importing..." : "Choose .docx / .pptx"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Deck Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sunday Announcements or Sermon Outline"
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Category
              </label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as CustomSlideDeck["kind"])}
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              >
                <option value="sermon">Sermon Notes</option>
                <option value="announcement">Announcement Loop</option>
                <option value="welcome">Welcome Slide</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
                Auto-Loop (sec)
              </label>
              <input
                type="number"
                min={0}
                value={autoAdvanceSeconds}
                onChange={(e) => setAutoAdvanceSeconds(e.target.value)}
                placeholder="Off"
                className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Slides ({slides.length})
              </h3>
              <button
                type="button"
                onClick={handleAddSlide}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 text-xs font-medium text-blue-700 dark:text-neutral-200 border border-slate-200 dark:border-neutral-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Slide
              </button>
            </div>

            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 text-xs font-semibold">
                      Slide {idx + 1}
                    </span>
                    {slide.richLayout && (
                      <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 border border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35 text-[10px] font-semibold uppercase">
                        Original {slide.richLayout.sourceFormat} Design Preserved
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {slide.richLayout && (
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateSlide(slide.id, { richLayout: undefined })
                        }
                        className="text-[11px] text-slate-500 hover:text-blue-600 dark:text-neutral-400 dark:hover:text-white underline mr-1"
                      >
                        Use Sanctuary Theme Instead
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, -1)}
                      disabled={idx === 0}
                      title="Move slide up"
                      className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, 1)}
                      disabled={idx === slides.length - 1}
                      title="Move slide down"
                      className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateSlide(idx)}
                      title="Duplicate slide"
                      className="p-1 rounded text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlide(slide.id)}
                      disabled={slides.length <= 1}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-30 ml-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={slide.heading ?? ""}
                  onChange={(e) =>
                    handleUpdateSlide(slide.id, { heading: e.target.value })
                  }
                  placeholder="Optional Slide Heading"
                  className="w-full rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />
                <textarea
                  rows={3}
                  value={slide.body}
                  onChange={(e) =>
                    handleUpdateSlide(slide.id, { body: e.target.value })
                  }
                  placeholder="Main slide text or sermon bullet points..."
                  className="w-full rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 p-3 text-sm text-slate-900 dark:text-neutral-100 focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={slide.notes ?? ""}
                    onChange={(e) =>
                      handleUpdateSlide(slide.id, { notes: e.target.value })
                    }
                    placeholder="Operator / Speaker cue note"
                    className="w-full rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 px-3 py-1.5 text-xs text-slate-800 dark:text-neutral-200 focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={slide.imageUrl ?? ""}
                      onChange={(e) =>
                        handleUpdateSlide(slide.id, { imageUrl: e.target.value })
                      }
                      placeholder="Optional backdrop image URL or uploaded file"
                      className="flex-1 min-w-0 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 px-3 py-1.5 text-xs text-slate-800 dark:text-neutral-200 focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 border border-slate-200 dark:border-neutral-700 text-xs font-medium text-slate-700 dark:text-neutral-200 cursor-pointer shrink-0">
                      <ImageIcon className="w-3.5 h-3.5 text-current" />
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadSlideImage(slide.id, f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            ))}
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
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white"
          >
            Save Slide Deck
          </button>
        </div>
      </div>
    </div>
  );
}
