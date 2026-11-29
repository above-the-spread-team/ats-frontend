"use client";

import { Fragment, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface MorePagesProps {
  /** Pages the server reports for the list. Page 1 is rendered by the caller. */
  totalPages: number;
  /** Renders one further page (2, 3, …) — typically a component that runs that page's query. */
  renderPage: (page: number) => ReactNode;
  /** Button text, e.g. "Load more comments". */
  label: string;
  /**
   * Show at least this many pages without waiting for a click — pass a large number after
   * the visitor adds an item that lands on the last page, so they can see what they posted.
   */
  minPages?: number;
  className?: string;
}

/**
 * "Load more" for a paged list.
 *
 * Lists of comments and replies only ever requested page 1, so everything past the first 20
 * was unreachable. Every further page here is its own query with the same shape as page 1,
 * which keeps the mutation hooks' "patch every cached page" updates working unchanged.
 */
export function MorePages({
  totalPages,
  renderPage,
  label,
  minPages = 1,
  className,
}: MorePagesProps) {
  const [requested, setRequested] = useState(1);
  const shown = Math.min(Math.max(requested, minPages), Math.max(totalPages, 1));

  const pages: ReactNode[] = [];
  for (let page = 2; page <= shown; page += 1) {
    pages.push(<Fragment key={page}>{renderPage(page)}</Fragment>);
  }

  return (
    <>
      {pages}
      {shown < totalPages && (
        <button
          type="button"
          onClick={() => setRequested(shown + 1)}
          className={cn(
            "flex min-h-9 items-center gap-1 rounded-md text-xs font-semibold text-primary-font transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <ChevronDown className="h-4 w-4" aria-hidden />
          {label}
        </button>
      )}
    </>
  );
}

/** Placeholder rows while a page of comments loads. */
export function CommentListSkeleton({
  rows = 2,
  compact = false,
}: {
  rows?: number;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "space-y-2 pl-3" : "space-y-4"} aria-hidden>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex gap-3">
          <div
            className={cn(
              "rounded-full bg-muted animate-pulse",
              compact ? "h-6 w-6" : "h-8 w-8",
            )}
          />
          <div className="flex-1 space-y-2">
            <div
              className={cn(
                "w-24 rounded bg-muted animate-pulse",
                compact ? "h-3" : "h-4",
              )}
            />
            <div className="h-4 w-full rounded bg-muted animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
