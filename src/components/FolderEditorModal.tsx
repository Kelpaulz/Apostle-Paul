"use client";

import React, { useState } from "react";
import { Folder, Palette, X } from "lucide-react";
import { isLiveTheme, THEME_PRESETS } from "@/data/themes";
import type {
  FolderColor,
  ServiceFolderNode,
  ThemePreset,
} from "@/types/presenter";

interface FolderEditorModalProps {
  folder: ServiceFolderNode | null;
  parentFolderName?: string | null;
  customThemes?: ThemePreset[];
  onSave: (values: {
    name: string;
    color: FolderColor;
    themeOverrideId: string | null;
    notes?: string;
  }) => void;
  onClose: () => void;
}

const COLOR_OPTIONS: {
  id: FolderColor;
  label: string;
  dotClass: string;
  ringClass: string;
}[] = [
  {
    id: "amber",
    label: "Amber",
    dotClass: "bg-amber-500",
    ringClass:
      "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    id: "sky",
    label: "Sky",
    dotClass: "bg-sky-500",
    ringClass:
      "border-sky-400 bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  },
  {
    id: "emerald",
    label: "Emerald",
    dotClass: "bg-emerald-500",
    ringClass:
      "border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    id: "rose",
    label: "Rose",
    dotClass: "bg-rose-500",
    ringClass:
      "border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
  },
  {
    id: "violet",
    label: "Violet",
    dotClass: "bg-violet-500",
    ringClass:
      "border-violet-400 bg-violet-50 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  },
  {
    id: "slate",
    label: "Slate",
    dotClass: "bg-slate-500",
    ringClass:
      "border-slate-400 bg-slate-100 text-slate-800 dark:bg-neutral-500/15 dark:text-neutral-300",
  },
];

const QUICK_FOLDER_TEMPLATES = [
  "Song Service",
  "Pre-Service",
  "Scripture Reading",
  "Offering & Prayer",
  "Sermon",
  "Communion",
  "Closing",
];

export function FolderEditorModal({
  folder,
  parentFolderName,
  customThemes = [],
  onSave,
  onClose,
}: FolderEditorModalProps) {
  const [name, setName] = useState(folder?.name ?? "");
  const [color, setColor] = useState<FolderColor>(folder?.color ?? "amber");
  const [themeOverrideId, setThemeOverrideId] = useState<string>(
    folder?.themeOverrideId ?? ""
  );
  const [notes, setNotes] = useState(folder?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a folder name.");
      return;
    }
    onSave({
      name: name.trim(),
      color,
      themeOverrideId: themeOverrideId || null,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <Folder className="w-5 h-5 text-current" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {folder
                  ? `Customize Folder: ${folder.name}`
                  : parentFolderName
                    ? `New Subfolder inside "${parentFolderName}"`
                    : "Create Service Folder"}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Group songs, scriptures, and slides—and optionally assign a folder theme.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1.5">
              Folder Name *
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Song Service"
              className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            />
            {!folder && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_FOLDER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setName(tpl)}
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-[11px] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-neutral-700"
                  >
                    {tpl}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1.5">
              Tag Color
            </label>
            <div className="grid grid-cols-3 gap-2">
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setColor(opt.id)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                    color === opt.id
                      ? opt.ringClass
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400 dark:hover:border-neutral-700"
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${opt.dotClass}`} />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1.5">
              <Palette className="w-3.5 h-3.5 text-current" />
              Folder Backdrop Theme (Optional)
            </label>
            <select
              value={themeOverrideId}
              onChange={(e) => setThemeOverrideId(e.target.value)}
              className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            >
              <option value="">Use Global Sanctuary Theme</option>
              {customThemes.length > 0 && (
                <optgroup label="Custom Themes">
                  {customThemes.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.name}
                      {isLiveTheme(theme) ? " (Live)" : ""}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Live Motion Themes">
                {THEME_PRESETS.filter(isLiveTheme).map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.name} (Live)
                  </option>
                ))}
              </optgroup>
              <optgroup label="Static Themes">
                {THEME_PRESETS.filter((t) => !isLiveTheme(t)).map((theme) => (
                  <option key={theme.id} value={theme.id}>
                    {theme.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-neutral-300 mb-1">
              Folder Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Worship team flows through all 3 songs"
              className="w-full rounded-lg bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white"
            >
              {folder ? "Save Folder" : "Create Folder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
