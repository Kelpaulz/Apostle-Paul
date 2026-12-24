"use client";

import React from "react";
import { ChevronDown } from "lucide-react";

interface SectionCardProps {
  sectionKey: string;
  title: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  headerActions?: React.ReactNode;
  isHidden: boolean;
  onToggleHidden: (key: string) => void;
  children: React.ReactNode;
  className?: string;
  noBodyPadding?: boolean;
}

export function SectionCard({
  sectionKey,
  title,
  icon,
  badge,
  headerActions,
  isHidden,
  onToggleHidden,
  children,
  className = "",
  noBodyPadding = false,
}: SectionCardProps) {
  return (
    <section
      className={`rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm transition-colors duration-200 ${
        className.includes("overflow-visible") ? "" : "overflow-hidden"
      } ${className}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b transition-colors duration-200 ${
          isHidden
            ? "border-transparent"
            : noBodyPadding
              ? "border-slate-100 dark:border-neutral-800"
              : "border-transparent"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {icon}
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap truncate">
            {title}
          </h2>
          {badge}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 max-w-full">
          {headerActions && (
            <div
              aria-hidden={isHidden}
              className={`flex flex-wrap items-center gap-1.5 transition-opacity duration-200 ${
                isHidden
                  ? "opacity-0 invisible pointer-events-none select-none"
                  : "opacity-100"
              }`}
            >
              {headerActions}
            </div>
          )}
          <button
            type="button"
            onClick={() => onToggleHidden(sectionKey)}
            aria-expanded={!isHidden}
            aria-label={isHidden ? `Expand ${title}` : `Collapse ${title}`}
            title={isHidden ? `Expand ${title}` : `Collapse ${title}`}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-800 border border-transparent hover:border-slate-200 dark:hover:border-neutral-700 shrink-0 transition"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ease-out ${
                isHidden ? "rotate-0" : "rotate-180"
              }`}
            />
          </button>
        </div>
      </div>

      <div
        aria-hidden={isHidden}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          isHidden
            ? "grid-rows-[0fr] opacity-0 pointer-events-none"
            : `grid-rows-[1fr] opacity-100 ${className.includes("flex-1") ? "flex-1" : ""}`
        }`}
      >
        <div className="overflow-hidden min-h-0 flex flex-col">
          <div
            className={`transition-transform duration-200 ease-out ${
              isHidden ? "-translate-y-1.5" : "translate-y-0"
            } ${
              noBodyPadding
                ? ""
                : `px-4 sm:px-5 pb-4 sm:pb-5 pt-1 space-y-4 ${
                    className.includes("flex-1") ? "flex-1 flex flex-col" : ""
                  }`
            }`}
          >
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
