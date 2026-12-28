"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useLeaderboard } from "@/services/fastapi/predictions";
import type { LeaderboardTimeRange } from "@/type/fastapi/predictions";
import {
  LeaderboardRow,
  LeaderboardSkeleton,
} from "@/components/common/leaderboard";
import HomeFailToLoad from "./home-fail-to-load";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TABS: {
  value: LeaderboardTimeRange;
  labelKey: "tabOverall" | "tabThisMonth" | "tabLastMonth";
}[] = [
  { value: "overall", labelKey: "tabOverall" },
  { value: "monthly", labelKey: "tabThisMonth" },
  { value: "last_month", labelKey: "tabLastMonth" },
];

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ColumnHeaders() {
  const lt = useTranslations("leaderboard");
  return (
    <div className="hidden sm:flex items-center gap-3 px-3 pb-2.5 border-b border-border/40 mb-1">
      <div className="w-7 flex-shrink-0" />
      <p className="flex-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {lt("player")}
      </p>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground text-right">
        {lt("scoreHeader")}
      </p>
    </div>
  );
}

function LeaderboardTable({ timeRange }: { timeRange: LeaderboardTimeRange }) {
  const { data, isLoading, error } = useLeaderboard(timeRange);
  const [showAll, setShowAll] = useState(false);
  const lt = useTranslations("leaderboard");

  if (isLoading) return <LeaderboardSkeleton rows={3} />;

  if (error || !data) {
    return <HomeFailToLoad message={lt("couldNotLoad")} />;
  }

  if (data.top_10.length === 0) {
    return (
      <div className="py-12 text-center space-y-1">
        <Trophy className="w-8 h-8 mx-auto text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground">
          {lt("noQualifiedPlayers")}
        </p>
        <p className="text-xs text-muted-foreground/60">
          {lt("needResolvedGames")}
        </p>
      </div>
    );
  }

  const visible = showAll ? data.top_10 : data.top_10.slice(0, 3);
  const remaining = data.top_10.length - 3;
  const currentUserId = data.user_entry?.user_id ?? null;
  // True when the authenticated user is already visible in the top-10 list
  // const currentUserInTop10 =
  //   currentUserId !== null &&
  //   data.top_10.some((e) => e.user_id === currentUserId);

  return (
    <div>
      <ColumnHeaders />
      <div className="space-y-1">
        {visible.map((entry) => (
          <LeaderboardRow
            key={entry.user_id}
            entry={entry}
            isCurrentUser={entry.user_id === currentUserId}
          />
        ))}
      </div>
      {data.top_10.length > 3 && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 w-full py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5"
        >
          {showAll ? (
            <>
              {lt("showLess")}
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4.5 15.75l7.5-7.5 7.5 7.5"
                />
              </svg>
            </>
          ) : (
            <>
              {lt("showMore", { n: remaining })}
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                />
              </svg>
            </>
          )}
        </button>
      )}

      {/* Authenticated user's rank — always shown, even when already in top 10 */}
      {data.user_entry && (
        <div className="border-t pt-2 border-border/80">
          <LeaderboardRow entry={data.user_entry} isCurrentUser />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab switcher
// ---------------------------------------------------------------------------

function TabBar({
  active,
  onChange,
}: {
  active: LeaderboardTimeRange;
  onChange: (v: LeaderboardTimeRange) => void;
}) {
  const lt = useTranslations("leaderboard");
  return (
    <div className="overflow-x-auto scrollbar-hide">
      <div className="flex gap-1 bg-muted dark:bg-muted/50 p-1 rounded-full w-max">
        {TABS.map(({ value, labelKey }) => {
          const isActive = active === value;
          return (
            <button
              key={value}
              onClick={() => onChange(value)}
              aria-pressed={isActive}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all flex items-center gap-1 whitespace-nowrap",
                isActive
                  ? "bg-primary-solid text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {lt(labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export default function Leaderboard() {
  const [timeRange, setTimeRange] = useState<LeaderboardTimeRange>("overall");
  const lt = useTranslations("leaderboard");

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg md:text-xl font-bold leading-tight tracking-tight text-foreground">
            {lt("title")}
          </h2>
          <p className="mt-0.5 text-xs md:text-sm text-muted-foreground leading-tight">
            {lt("top10Desc")}
          </p>
        </div>
        <TabBar active={timeRange} onChange={setTimeRange} />
      </div>

      <div className="bg-card border border-border/50 rounded-2xl shadow-sm overflow-hidden">
        <div className="py-2 md:py-3 px-2 md:px-3">
          <LeaderboardTable timeRange={timeRange} />
        </div>
      </div>
    </section>
  );
}
