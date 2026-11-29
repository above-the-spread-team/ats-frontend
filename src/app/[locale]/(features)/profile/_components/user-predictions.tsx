"use client";

import { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { formatShortDate } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Target,
  Users,
  Flame,
  Trophy,
  CheckCircle2,
  XCircle,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { gamePath } from "@/lib/game-url";
import {
  useMyStats,
  useMyHistory,
  useLeaderboard,
  useUserStats,
} from "@/services/fastapi/predictions";
import type { PredictionHistoryItem } from "@/type/fastapi/predictions";
import {
  LeaderboardRow,
  LeaderboardSkeleton,
} from "@/components/common/leaderboard";

const PAGE_SIZE = 10;

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function TeamLogo({ src, name }: { src: string | null; name: string }) {
  if (src) {
    return (
      <Image
        src={src}
        alt={name}
        width={20}
        height={20}
        quality={50}
        className="w-5 h-5 object-contain flex-shrink-0"
      />
    );
  }
  return (
    <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[9px] font-bold text-muted-foreground flex-shrink-0">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Card 1 — Stats
// ---------------------------------------------------------------------------

function StatCell({
  icon: Icon,
  label,
  value,
  accent,
  hero,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  accent?: string;
  hero?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl px-4 py-3",
        hero ? "flex-row justify-between" : "flex-col justify-center py-4",
        accent ?? "bg-muted/40",
      )}
    >
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-background/50",
          )}
        >
          <Icon className="h-4 w-4 text-foreground/80" />
        </div>
        {hero && (
          <p className="text-sm font-semibold text-foreground">{label}</p>
        )}
      </div>
      <div
        className={cn(
          "flex flex-col",
          hero ? "items-end" : "items-center gap-1",
        )}
      >
        <p
          className={cn(
            "font-bold tabular-nums text-foreground",
            hero ? "text-2xl" : "text-xl",
          )}
        >
          {value}
        </p>
        {!hero && (
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground text-center leading-tight">
            {label}
          </p>
        )}
      </div>
    </div>
  );
}

function StatsCard() {
  const { data, isLoading, error } = useMyStats();
  const t = useTranslations("profile");
  const tc = useTranslations("common");

  if (isLoading) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-2">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {t("couldNotLoadStats")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 bg-card shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("myStats")}
          </p>
          <span className="text-[11px] text-muted-foreground/70">
            {data.correct_predictions}/{data.total_predictions}
          </span>
        </div>
        <div className="space-y-2">
          {/* Hero: Score */}
          <StatCell
            icon={Star}
            label={tc("score")}
            value={data.score.toFixed(1)}
            accent="bg-violet-500/10 border border-violet-500/20"
            hero
          />
          {/* 2-col grid */}
          <div className="grid grid-cols-2 gap-2">
            <StatCell
              icon={Target}
              label={t("myAccuracy")}
              value={`${data.user_accuracy.toFixed(1)}%`}
              accent="bg-primary/10"
            />
            <StatCell
              icon={Users}
              label={t("communityAvg")}
              value={`${data.community_accuracy.toFixed(1)}%`}
              accent="bg-blue-500/10"
            />
            <StatCell
              icon={Flame}
              label={t("winStreak")}
              value={data.current_win_streak}
              accent={
                data.current_win_streak > 0 ? "bg-orange-500/10" : "bg-muted/40"
              }
            />
            <StatCell
              icon={Trophy}
              label={t("bestStreak")}
              value={data.max_win_streak}
              accent="bg-yellow-500/10"
            />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground/60 mt-3">
          {t("playersWithPredictions", { count: data.total_players })}
        </p>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Card 2 — History
// ---------------------------------------------------------------------------

function voteChoiceLabel(choice: PredictionHistoryItem["vote_choice"], tc: (key: string) => string) {
  switch (choice) {
    case "home":
      return tc("home");
    case "away":
      return tc("away");
    case "draw":
      return tc("draw");
    default:
      return choice;
  }
}

function HistoryRow({ item, tc }: { item: PredictionHistoryItem; tc: (key: string) => string }) {
  const t = useTranslations("profile");
  const locale = useLocale();
  const choiceLabel =
    item.vote_choice === "home"
      ? item.home_team
      : item.vote_choice === "away"
        ? item.away_team
        : tc("draw");

  return (
    <Link
      href={gamePath({
        id: item.fixture_id,
        home: item.home_team,
        away: item.away_team,
      })}
      className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 -mx-1 px-1 rounded-md transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      aria-label={t("viewMatch", {
        home: item.home_team,
        away: item.away_team,
        pick: voteChoiceLabel(item.vote_choice, tc),
      })}
    >
      {/* Result icon */}
      {item.is_correct ? (
        <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-green-500" />
      ) : (
        <XCircle className="h-4 w-4 flex-shrink-0 text-red-500" />
      )}

      {/* Teams */}
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <TeamLogo src={item.home_team_logo} name={item.home_team} />
        <span className="text-sm truncate font-medium hidden md:block">
          {item.home_team}
        </span>
        <span className="text-xs text-muted-foreground flex-shrink-0">vs</span>
        <TeamLogo src={item.away_team_logo} name={item.away_team} />
        <span className="text-sm truncate font-medium hidden md:block">
          {item.away_team}
        </span>
      </div>

      {/* Right: vote_choice + pick label + date */}
      <div className="flex flex-col items-end gap-0.5 flex-shrink-0 text-right">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {voteChoiceLabel(item.vote_choice, tc)}
        </span>
        <span
          className={cn(
            "text-xs font-semibold px-2 py-0.5 rounded-full max-w-[10rem] sm:max-w-[14rem] truncate",
            item.is_correct
              ? "bg-green-500/10 text-green-700 dark:text-green-400"
              : "bg-red-500/10 text-red-700 dark:text-red-400",
          )}
          title={choiceLabel}
        >
          {choiceLabel}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {formatShortDate(item.match_date, locale)}
        </span>
      </div>
    </Link>
  );
}

function HistoryCard() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useMyHistory(page, PAGE_SIZE);
  const t = useTranslations("profile");
  const tc = useTranslations("common");

  if (isLoading) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-5 w-40" />
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-4 w-4 rounded-full flex-shrink-0" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {t("couldNotLoadHistory")}
        </CardContent>
      </Card>
    );
  }

  if (data.items.length === 0 && page === 1) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="py-10 text-center">
          <Target className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">
            {t("noResolvedPredictions")}
          </p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            {t("resultsAppearHere")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 bg-card shadow-sm ">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("predictionHistory")}
          </p>
          <span className="text-xs text-muted-foreground">
            {t("totalPredictions", { count: data.total })}
          </span>
        </div>
        <div className="divide-y divide-border/50">
          {data.items.map((item) => (
            <HistoryRow
              key={`${item.fixture_id}-${item.vote_choice}`}
              item={item}
              tc={tc}
            />
          ))}
        </div>
        {data.total_pages > 1 && (
          <div className="flex justify-center pt-4">
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    aria-label={tc("previousPage")}
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      if (page > 1) setPage((p) => p - 1);
                    }}
                    className={
                      page <= 1
                        ? "pointer-events-none opacity-50"
                        : "cursor-pointer"
                    }
                  />
                </PaginationItem>
                <PaginationItem>
                  <span className="px-2 text-sm text-muted-foreground">
                    {tc("pageOf", { page, total: data.total_pages })}
                  </span>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    aria-label={tc("nextPage")}
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      if (page < data.total_pages) setPage((p) => p + 1);
                    }}
                    className={
                      page >= data.total_pages
                        ? "pointer-events-none opacity-50"
                        : "cursor-pointer"
                    }
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Card 3 — Leaderboard
// ---------------------------------------------------------------------------

function LeaderboardCard() {
  const { data: stats } = useMyStats();
  const { data, isLoading, error } = useLeaderboard();
  const t = useTranslations("profile");
  const tl = useTranslations("leaderboard");

  if (isLoading) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="p-4">
          <LeaderboardSkeleton rows={5} />
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {t("couldNotLoadLeaderboard")}
        </CardContent>
      </Card>
    );
  }

  const myEntry = data.user_entry;
  const myTotalPredictions = stats?.total_predictions ?? 0;

  return (
    <Card className="border-border/50 bg-card shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {tl("title")}
          </p>
          <span className="text-xs text-muted-foreground">
            {t("scoreMinGames")}
          </span>
        </div>

        {data.top_10.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            {t("noQualifiedPlayers")}
          </p>
        ) : (
          <div className="space-y-0.5">
            {data.top_10.map((entry) => (
              <LeaderboardRow
                key={entry.user_id}
                entry={entry}
                isCurrentUser={entry.user_id === myEntry?.user_id}
              />
            ))}
          </div>
        )}

        {/* Current user rank footer */}
        {myEntry !== null && myEntry !== undefined ? (
          <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
            <span>{t("yourRank")}</span>
            <span className="font-bold text-foreground tabular-nums">
              #{myEntry.rank}
            </span>
          </div>
        ) : myTotalPredictions < 15 ? (
          <p className="mt-4 pt-3 border-t border-border/50 text-xs text-muted-foreground text-center">
            {t("needMorePredictions", { count: 15 - myTotalPredictions })}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Card — Public stats for another user
// ---------------------------------------------------------------------------

function PublicStatsCard({ userId }: { userId: number }) {
  const { data, isLoading, error } = useUserStats(userId);
  const t = useTranslations("profile");
  const tc = useTranslations("common");

  if (isLoading) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="p-4 space-y-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-2">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-border/50 bg-card shadow-sm">
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {t("couldNotLoadStats")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 bg-card shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("predictionStats")}
          </p>
          <span className="text-[11px] text-muted-foreground/70">
            {t("correctOfTotal", {
              correct: data.correct_predictions,
              total: data.total_predictions,
            })}
          </span>
        </div>
        <div className="space-y-2">
          {/* Hero: Score */}
          <StatCell
            icon={Star}
            label={tc("score")}
            value={data.score.toFixed(1)}
            accent="bg-primary-hero/10 border border-violet-500/20"
            hero
          />
          {/* 2-col grid */}
          <div className="grid grid-cols-2 gap-2">
            <StatCell
              icon={Target}
              label={tc("accuracy")}
              value={`${data.user_accuracy.toFixed(1)}%`}
              accent="bg-primary/10"
            />
            <StatCell
              icon={Users}
              label={t("communityAvg")}
              value={`${data.community_accuracy.toFixed(1)}%`}
              accent="bg-blue-500/10"
            />
            <StatCell
              icon={Flame}
              label={t("winStreak")}
              value={data.current_win_streak}
              accent={
                data.current_win_streak > 0 ? "bg-orange-500/10" : "bg-muted/40"
              }
            />
            <StatCell
              icon={Trophy}
              label={t("bestStreak")}
              value={data.max_win_streak}
              accent="bg-yellow-500/10"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Exported component
// ---------------------------------------------------------------------------

export default function UserPredictions({ userId }: { userId?: number }) {
  // Viewing another user: show their stats + overall leaderboard
  if (userId !== undefined) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-1">
          <PublicStatsCard userId={userId} />
        </div>
        <div className="md:col-span-1">
          <LeaderboardCard />
        </div>
      </div>
    );
  }

  // Viewing own profile: show my stats, leaderboard, and history
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-1">
        <StatsCard />
      </div>
      <div className="md:col-span-1">
        <LeaderboardCard />
      </div>
      <div className="md:col-span-2">
        <HistoryCard />
      </div>
    </div>
  );
}
