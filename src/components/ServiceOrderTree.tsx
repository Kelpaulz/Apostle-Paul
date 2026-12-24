"use client";

import React from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Music,
  Palette,
  Pencil,
  Presentation,
  Trash2,
} from "lucide-react";
import { buildSlidesForServiceItem, getServiceItemTitle } from "@/lib/slides";
import { countLeafItems, isFolderNode } from "@/lib/serviceTree";
import type {
  FolderColor,
  ServiceFolderNode,
  ServiceLeafItem,
  ServiceNode,
  Song,
} from "@/types/presenter";

const FOLDER_COLOR_STYLES: Record<
  FolderColor,
  { icon: string; badge: string; borderActive: string }
> = {
  amber: {
    icon: "text-amber-500 dark:text-amber-400",
    badge:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35",
    borderActive:
      "border-amber-400 bg-amber-50/70 dark:border-neutral-500 dark:bg-neutral-800",
  },
  sky: {
    icon: "text-sky-600 dark:text-sky-400",
    badge:
      "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/35",
    borderActive:
      "border-sky-400 bg-sky-50/70 dark:border-neutral-500 dark:bg-neutral-800",
  },
  emerald: {
    icon: "text-emerald-600 dark:text-emerald-400",
    badge:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35",
    borderActive:
      "border-emerald-400 bg-emerald-50/70 dark:border-neutral-500 dark:bg-neutral-800",
  },
  rose: {
    icon: "text-rose-600 dark:text-rose-400",
    badge:
      "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35",
    borderActive:
      "border-rose-400 bg-rose-50/70 dark:border-neutral-500 dark:bg-neutral-800",
  },
  violet: {
    icon: "text-violet-600 dark:text-violet-400",
    badge:
      "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35",
    borderActive:
      "border-violet-400 bg-violet-50/70 dark:border-neutral-500 dark:bg-neutral-800",
  },
  slate: {
    icon: "text-slate-600 dark:text-neutral-300",
    badge:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-neutral-700/60 dark:text-neutral-300 dark:border-neutral-600",
    borderActive:
      "border-slate-400 bg-slate-100/80 dark:border-neutral-500 dark:bg-neutral-800",
  },
};

interface ServiceOrderTreeProps {
  nodes: ServiceNode[];
  songs: Song[];
  previewItemId: string | null;
  liveItemId: string | null;
  targetFolderId: string | null;
  draggedNodeId: string | null;
  onSelectTargetFolder: (folderId: string | null) => void;
  onToggleFolder: (folderId: string) => void;
  onSelectLeaf: (item: ServiceLeafItem, parentFolderId: string | null) => void;
  onEditFolder: (folder: ServiceFolderNode) => void;
  onCreateSubfolder: (parentFolderId: string) => void;
  onQuickAddInFolder: (
    folderId: string | null,
    kind: "song" | "bible" | "custom"
  ) => void;
  onMoveStep: (nodeId: string, delta: -1 | 1) => void;
  onDeleteNode: (nodeId: string, label: string) => void;
  onDragStartNode: (nodeId: string) => void;
  onDropOnNode: (targetId: string, mode: "inside" | "before") => void;
}

export function ServiceOrderTree({
  nodes,
  songs,
  previewItemId,
  liveItemId,
  targetFolderId,
  draggedNodeId,
  onSelectTargetFolder,
  onToggleFolder,
  onSelectLeaf,
  onEditFolder,
  onCreateSubfolder,
  onQuickAddInFolder,
  onMoveStep,
  onDeleteNode,
  onDragStartNode,
  onDropOnNode,
}: ServiceOrderTreeProps) {
  const renderNodes = (
    list: ServiceNode[],
    parentFolderId: string | null,
    depth: number
  ) => {
    return list.map((node, idx) => {
      if (isFolderNode(node)) {
        const colors = FOLDER_COLOR_STYLES[node.color] ?? FOLDER_COLOR_STYLES.amber;
        const isTarget = targetFolderId === node.id;
        const leafCount = countLeafItems(node);
        const isExpanded = !node.collapsed;

        return (
          <div key={node.id} className="space-y-1.5">
            <div
              draggable
              onDragStart={(e) => {
                e.stopPropagation();
                onDragStartNode(node.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (draggedNodeId && draggedNodeId !== node.id) {
                  onDropOnNode(node.id, "inside");
                }
              }}
              onClick={() => onSelectTargetFolder(node.id)}
              className={`group rounded-xl border px-2.5 py-2 cursor-pointer transition ${
                isTarget
                  ? colors.borderActive
                  : "bg-slate-50/70 border-slate-200 hover:border-slate-300 dark:bg-neutral-900 dark:border-neutral-800 dark:hover:border-neutral-700"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFolder(node.id);
                    }}
                    className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0"
                    title={isExpanded ? "Collapse folder" : "Expand folder"}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {isExpanded ? (
                    <FolderOpen className={`w-4 h-4 shrink-0 ${colors.icon}`} />
                  ) : (
                    <Folder className={`w-4 h-4 shrink-0 ${colors.icon}`} />
                  )}

                  <span className="text-xs font-semibold text-slate-900 dark:text-neutral-100 truncate">
                    {node.name}
                  </span>

                  <span
                    className={`px-1.5 py-0.2 rounded-full border text-[10px] font-semibold shrink-0 ${colors.badge}`}
                  >
                    {leafCount}
                  </span>

                  {node.themeOverrideId && (
                    <span
                      title="Custom folder backdrop theme applied"
                      className="text-blue-600 dark:text-blue-400 shrink-0"
                    >
                      <Palette className="w-3 h-3" />
                    </span>
                  )}
                </div>

                <div
                  className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onEditFolder(node)}
                    className="p-1 rounded text-slate-400 hover:text-blue-600 dark:hover:text-white"
                    title="Customize folder (rename, color, theme)"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  {depth < 2 && (
                    <button
                      type="button"
                      onClick={() => onCreateSubfolder(node.id)}
                      className="p-1 rounded text-slate-400 hover:text-blue-600 dark:hover:text-white"
                      title="Add subfolder"
                    >
                      <FolderPlus className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onMoveStep(node.id, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25"
                    title="Move folder up"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveStep(node.id, 1)}
                    disabled={idx === list.length - 1}
                    className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25"
                    title="Move folder down"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNode(node.id, node.name)}
                    className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                    title="Delete folder"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {isTarget && (
                <div
                  className="flex flex-wrap items-center gap-1 mt-2 pt-1.5 border-t border-slate-200/80 dark:border-neutral-700"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-[10px] text-slate-500 dark:text-neutral-400 mr-0.5">
                    Add:
                  </span>
                  <button
                    type="button"
                    onClick={() => onQuickAddInFolder(node.id, "song")}
                    className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 dark:border-amber-500/35 text-[10px] font-semibold transition"
                  >
                    + Song
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddInFolder(node.id, "bible")}
                    className="px-2 py-0.5 rounded-md bg-sky-100 hover:bg-sky-200 text-sky-800 border border-sky-200 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:text-sky-300 dark:border-sky-500/35 text-[10px] font-semibold transition"
                  >
                    + Bible
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickAddInFolder(node.id, "custom")}
                    className="px-2 py-0.5 rounded-md bg-emerald-100 hover:bg-emerald-200 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-300 dark:border-emerald-500/35 text-[10px] font-semibold transition"
                  >
                    + Slides
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditFolder(node)}
                    className="ml-auto px-2 py-0.5 rounded-md bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 dark:bg-neutral-900 dark:hover:bg-neutral-700 dark:text-neutral-200 dark:border-neutral-700 text-[10px] font-medium"
                  >
                    Edit
                  </button>
                </div>
              )}
            </div>

            {isExpanded && (
              <div className="ml-3 pl-2.5 border-l border-slate-200 dark:border-neutral-800 space-y-1">
                {node.children.length > 0 ? (
                  renderNodes(node.children, node.id, depth + 1)
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedNodeId && draggedNodeId !== node.id) {
                        onDropOnNode(node.id, "inside");
                      }
                    }}
                    className="rounded-lg border border-dashed border-slate-200 dark:border-neutral-800 px-2.5 py-2 text-[11px] text-slate-400 dark:text-neutral-500 flex items-center justify-between gap-2"
                  >
                    <span>Empty folder</span>
                    <button
                      type="button"
                      onClick={() => onQuickAddInFolder(node.id, "song")}
                      className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      + Add item
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      }

      const title = getServiceItemTitle(node, songs);
      const isSelected = previewItemId === node.id;
      const isLive = liveItemId === node.id;
      const slideCount = buildSlidesForServiceItem(node, songs).length;

      return (
        <div
          key={node.id}
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            onDragStartNode(node.id);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (draggedNodeId && draggedNodeId !== node.id) {
              onDropOnNode(node.id, "before");
            }
          }}
          onClick={() => onSelectLeaf(node, parentFolderId)}
          className={`group rounded-xl border px-2.5 py-2 cursor-pointer transition ${
            isLive
              ? "bg-blue-50/90 border-2 border-blue-600 dark:bg-neutral-800 dark:border-2 dark:border-white"
              : isSelected
                ? "bg-sky-50/80 border-2 border-sky-400 dark:bg-neutral-800/80 dark:border-2 dark:border-neutral-400"
                : "bg-white border-slate-200/80 hover:border-slate-300 dark:bg-neutral-950 dark:border-neutral-800 dark:hover:border-neutral-700"
          }`}
        >
          <div className="flex items-start justify-between gap-1.5">
            <div className="flex items-start gap-2 min-w-0">
              <div
                className={`mt-0.5 p-1 rounded-md shrink-0 ${
                  node.type === "song"
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                    : node.type === "bible"
                      ? "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
                      : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                }`}
              >
                {node.type === "song" ? (
                  <Music className="w-3 h-3" />
                ) : node.type === "bible" ? (
                  <BookOpen className="w-3 h-3" />
                ) : (
                  <Presentation className="w-3 h-3" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                    {title}
                  </span>
                  {isLive && (
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500 dark:text-neutral-950 dark:border-emerald-400 text-[9px] font-bold uppercase shrink-0">
                      Live
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5">
                  <span>
                    {slideCount} slide{slideCount === 1 ? "" : "s"}
                  </span>
                  {node.type === "song" &&
                    (() => {
                      const s = songs.find((x) => x.id === node.songId);
                      return s?.key ? (
                        <span className="px-1 rounded bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 font-medium">
                          {s.key}
                        </span>
                      ) : null;
                    })()}
                  {node.themeOverrideId && (
                    <span
                      title="Custom item theme"
                      className="inline-flex items-center text-violet-600 dark:text-violet-300"
                    >
                      <Palette className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div
              className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onMoveStep(node.id, -1)}
                disabled={idx === 0}
                className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25"
                title="Move up"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onMoveStep(node.id, 1)}
                disabled={idx === list.length - 1}
                className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25"
                title="Move down"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteNode(node.id, title)}
                className="p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                title="Remove from folder"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      );
    });
  };

  if (nodes.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-neutral-800 p-6 text-center space-y-2">
        <p className="text-xs text-slate-500 dark:text-neutral-400">
          This service has no folders yet.
        </p>
        <p className="text-[11px] text-slate-400 dark:text-neutral-500">
          Click <strong>+ Folder</strong> above to create groups like &ldquo;Song Service&rdquo;.
        </p>
      </div>
    );
  }

  return <div className="space-y-2">{renderNodes(nodes, null, 0)}</div>;
}
