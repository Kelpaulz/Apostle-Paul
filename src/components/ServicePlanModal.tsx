"use client";

import React, { useState } from "react";
import { Copy, Edit3, Plus, Trash2, X } from "lucide-react";
import type { ServicePlan } from "@/types/presenter";

interface ServicePlanModalProps {
  services: ServicePlan[];
  activeServiceId: string;
  onSelectService: (serviceId: string) => void;
  onCreateService: (title: string, dateLabel: string) => void;
  onRenameService: (serviceId: string, title: string, dateLabel: string) => void;
  onDuplicateService: (serviceId: string) => void;
  onDeleteService: (serviceId: string) => void;
  onClose: () => void;
}

export function ServicePlanModal({
  services,
  activeServiceId,
  onSelectService,
  onCreateService,
  onRenameService,
  onDuplicateService,
  onDeleteService,
  onClose,
}: ServicePlanModalProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newDateLabel, setNewDateLabel] = useState("Upcoming Service");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDateLabel, setEditDateLabel] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateService(newTitle.trim(), newDateLabel.trim() || "Upcoming Service");
    setNewTitle("");
    onClose();
  };

  const startEdit = (svc: ServicePlan) => {
    setEditingId(svc.id);
    setEditTitle(svc.title);
    setEditDateLabel(svc.dateLabel);
  };

  const saveEdit = (serviceId: string) => {
    if (!editTitle.trim()) return;
    onRenameService(
      serviceId,
      editTitle.trim(),
      editDateLabel.trim() || "Service"
    );
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-neutral-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Manage Service Plans
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Create, rename, duplicate, or remove services without losing folders.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-800"
            aria-label="Close service manager"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 p-4 space-y-3"
          >
            <div className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Create New Service Plan
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Sunday Evening Service"
                className="sm:col-span-2 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
              <input
                type="text"
                value={newDateLabel}
                onChange={(e) => setNewDateLabel(e.target.value)}
                placeholder="Date / Time label"
                className="rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 dark:focus:border-neutral-500"
              />
            </div>
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Create &amp; Switch to Service
            </button>
          </form>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Existing Services ({services.length})
            </div>
            <div className="space-y-2">
              {services.map((svc) => {
                const isActive = svc.id === activeServiceId;
                const isEditing = editingId === svc.id;
                return (
                  <div
                    key={svc.id}
                    className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isActive
                        ? "border-slate-400 dark:border-neutral-400 bg-blue-50/40 dark:border-white dark:bg-neutral-800"
                        : "border-slate-200 dark:border-neutral-800 bg-slate-50/60 dark:bg-neutral-950"
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="flex-1 min-w-[140px] rounded-lg bg-white dark:bg-neutral-900 border border-slate-300 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={editDateLabel}
                          onChange={(e) => setEditDateLabel(e.target.value)}
                          className="w-36 rounded-lg bg-white dark:bg-neutral-900 border border-slate-300 dark:border-neutral-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(svc.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2 py-1.5 rounded-lg text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectService(svc.id);
                            onClose();
                          }}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {svc.title}
                            </span>
                            {isActive && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 text-[10px] font-bold">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                            {svc.dateLabel} · {svc.items.length} top-level entries
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(svc)}
                            title="Rename service"
                            className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300 hover:text-blue-600"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateService(svc.id)}
                            title="Duplicate service"
                            className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 text-slate-600 dark:text-neutral-300 hover:text-blue-600"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteService(svc.id)}
                            disabled={services.length <= 1}
                            title="Delete service"
                            className="p-1.5 rounded-lg bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
