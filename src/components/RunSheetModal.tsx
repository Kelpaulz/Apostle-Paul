"use client";

import React, { useMemo, useState } from "react";
import { Check, Copy, Printer, X } from "lucide-react";
import { flattenLeafItems } from "@/lib/serviceTree";
import { getServiceItemTitle } from "@/lib/slides";
import type { ServicePlan, Song } from "@/types/presenter";

interface RunSheetModalProps {
  service: ServicePlan;
  songs: Song[];
  onClose: () => void;
}

export function RunSheetModal({ service, songs, onClose }: RunSheetModalProps) {
  const [copied, setCopied] = useState(false);

  const leaves = useMemo(() => flattenLeafItems(service.items), [service.items]);

  const rows = useMemo(
    () =>
      leaves.map((leaf, idx) => {
        const title = getServiceItemTitle(leaf.item, songs);
        const songItem = leaf.item.type === "song" ? leaf.item : null;
        const song = songItem
          ? songs.find((s) => s.id === songItem.songId)
          : undefined;
        return {
          index: idx + 1,
          folder: leaf.parentFolderName ?? "Root",
          type: leaf.item.type,
          title,
          key: song?.key ?? "—",
          bpm: song?.tempo ? `${song.tempo}` : "—",
          ccli: song?.ccli ?? "—",
          author: song?.author ?? "",
        };
      }),
    [leaves, songs]
  );

  const ccliSongs = useMemo(() => rows.filter((r) => r.type === "song"), [rows]);

  const markdownSummary = useMemo(() => {
    const lines = [
      `# ${service.title}`,
      service.dateLabel ? `Date: ${service.dateLabel}` : "",
      "",
      "## Service Run Sheet",
      "",
      "| # | Section | Item | Type | Key | BPM | CCLI |",
      "|---|---------|------|------|-----|-----|------|",
      ...rows.map(
        (r) =>
          `| ${r.index} | ${r.folder} | ${r.title} | ${r.type} | ${r.key} | ${r.bpm} | ${r.ccli} |`
      ),
      "",
      `## CCLI Reporting Summary (${ccliSongs.length} songs)`,
      "",
      ...ccliSongs.map(
        (r) =>
          `- ${r.title}${r.author ? ` (${r.author})` : ""} — CCLI: ${r.ccli}`
      ),
    ];
    return lines.filter((l) => l !== undefined).join("\n");
  }, [service, rows, ccliSongs]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdownSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-neutral-800 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              Service Run Sheet & CCLI Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
              {service.title}
              {service.dateLabel ? ` · ${service.dateLabel}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 bg-slate-50 hover:bg-slate-100 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-medium text-slate-800 dark:text-neutral-100"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-current" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-current" />
              )}
              {copied ? "Copied" : "Copy Markdown"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5 text-current" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close run sheet"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <X className="w-4 h-4 text-current" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-neutral-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-neutral-950 border-b border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-400 font-semibold">
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Section</th>
                  <th className="py-2 px-3">Item</th>
                  <th className="py-2 px-3">Key</th>
                  <th className="py-2 px-3">BPM</th>
                  <th className="py-2 px-3">CCLI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800 text-slate-800 dark:text-neutral-200">
                {rows.map((r) => (
                  <tr key={`${r.index}-${r.title}`}>
                    <td className="py-2 px-3 font-mono text-slate-500 dark:text-neutral-400">
                      {r.index}
                    </td>
                    <td className="py-2 px-3 text-slate-500 dark:text-neutral-400">
                      {r.folder}
                    </td>
                    <td className="py-2 px-3 font-medium">{r.title}</td>
                    <td className="py-2 px-3 font-mono">{r.key}</td>
                    <td className="py-2 px-3 font-mono">{r.bpm}</td>
                    <td className="py-2 px-3 font-mono">{r.ccli}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 text-center text-slate-500 dark:text-neutral-400"
                    >
                      This service plan has no items yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Copyable Markdown Summary
            </div>
            <pre className="rounded-lg border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 p-3 text-[11px] font-mono text-slate-700 dark:text-neutral-300 overflow-x-auto whitespace-pre-wrap">
              {markdownSummary}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
