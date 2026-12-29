"use client";

import { Fragment, useState, type ReactNode } from "react";
import Image from "next/image";
import { Check, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/common/leaderboard";
import LoadError from "@/components/common/load-error";
import { formatMonthDay, formatShortDate } from "@/lib/format";
import { gamePath } from "@/lib/game-url";
import { groupByDay, leagueAccuracy } from "@/lib/prediction-summary";
import { shortTeamName } from "@/lib/team-name";
import { cn } from "@/lib/utils";
import {
  useCurrentLeaderboard,
  usePredictionHistory,
} from "@/services/fastapi/predictions";
import type { LeaderboardEntry, PredictionHistoryItem } from "@/type/fastapi/predictions";

const ROWS_STEP = 10;
const BOARD_ROWS = 7;

function Heading({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-bold leading-tight tracking-tight text-foreground md:text-xl">
        {title}
      </h2>
      {note && <span className="flex-shrink-0 text-[13px] text-muted-foreground">{note}</span>}
    </div>
  );
}

function RowsSkeleton({ rows, className }: { rows: number; className: string }) {
  return (
    <div className="divide-y divide-border border-t border-border" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className={cn("flex items-center gap-3", className)}>
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 max-w-[220px] flex-1" />
          <Skeleton className="ml-auto h-4 w-14" />
        </div>
      ))}
    </div>
  );
}

// ── predictions, one row per match ─────────────────────────────────────────

function Crest({ src, name }: { src: string | null; name: string }) {
  if (!src) {
    return (
      <span
        aria-hidden
        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground"
      >
        {name.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt=""
      width={28}
      height={28}
      className="h-7 w-7 flex-shrink-0 object-contain"
    />
  );
}

function PredictionRow({ item }: { item: PredictionHistoryItem }) {
  const t = useTranslations("profile");
  const dt = useTranslations("discuss");
  const home = shortTeamName(item.home_team);
  const away = shortTeamName(item.away_team);

  const pick =
    item.vote_choice === "draw"
      ? t("pickDraw")
      : t("pickTeam", { team: item.vote_choice === "home" ? home : away });
  const outcome =
    item.is_correct || !item.result
      ? null
      : item.result === "draw"
        ? t("resultDraw")
        : t("resultTeam", { team: item.result === "home" ? home : away });

  return (
    <li className="border-t border-border">
      <Link
        href={gamePath({
          id: item.fixture_id,
          home: item.home_team,
          away: item.away_team,
        })}
        className="group flex items-center gap-3 py-3 md:gap-4"
      >
        <span className="flex gap-1.5">
          <Crest src={item.home_team_logo} name={item.home_team} />
          <Crest src={item.away_team_logo} name={item.away_team} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-foreground group-hover:underline">
            {home} {dt("vs")} {away}
          </span>
          <span className="block text-[13px] leading-normal text-muted-foreground">
            {pick}
            {outcome && (
              <>
                {" · "}
                {outcome}
              </>
            )}
          </span>
        </span>
        {item.league_name && (
          <span className="hidden max-w-[150px] truncate text-[13px] text-muted-foreground md:block">
            {item.league_name}
          </span>
        )}
        <span
          className={cn(
            "flex flex-shrink-0 items-center gap-1 whitespace-nowrap text-[13px] font-bold",
            item.is_correct
              ? "text-green-700 dark:text-green-400"
              : "text-red-700 dark:text-red-400",
          )}
        >
          {item.is_correct ? (
            <Check aria-hidden className="h-4 w-4" strokeWidth={2.5} />
          ) : (
            <X aria-hidden className="h-4 w-4" strokeWidth={2.5} />
          )}
          {t(item.is_correct ? "hit" : "miss")}
        </span>
      </Link>
    </li>
  );
}

function PredictionList({ userId }: { userId: number }) {
  const t = useTranslations("profile");
  const locale = useLocale();
  const [shown, setShown] = useState(ROWS_STEP);
  const {
    data,
    isLoading,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = usePredictionHistory(userId);

  const items = data?.pages.flatMap((page) => page.items) ?? [];
  const total = data?.pages[0].total ?? 0;
  const thisYear = new Date().getFullYear();

  const showMore = () => {
    const next = shown + ROWS_STEP;
    setShown(next);
    if (next > items.length && hasNextPage) void fetchNextPage();
  };

  return (
    <section>
      <Heading
        title={t("history")}
        note={total > 0 && t("historyTotal", { count: total })}
      />
      {isLoading ? (
        <RowsSkeleton rows={6} className="h-[67px]" />
      ) : !data ? (
        <LoadError onRetry={() => refetch()} />
      ) : items.length === 0 ? (
        <p className="border-t border-border py-6 text-sm text-muted-foreground">
          {t("resultsAppearHere")}
        </p>
      ) : (
        <>
          <div className="space-y-4">
            {groupByDay(items.slice(0, shown)).map(({ day, items: matches }) => {
              const date = matches[0].match_date;
              return (
                <div key={day}>
                  <h3 className="mb-2 text-[13px] font-semibold text-muted-foreground">
                    {new Date(date).getFullYear() === thisYear
                      ? formatMonthDay(date, locale)
                      : formatShortDate(date, locale)}
                  </h3>
                  <ul>
                    {matches.map((item) => (
                      <PredictionRow key={item.fixture_id} item={item} />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          {shown < total && (
            <button
              type="button"
              onClick={showMore}
              disabled={isFetchingNextPage}
              className="mt-2 h-11 w-full rounded-full border border-border text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              {t("showMore")}
            </button>
          )}
        </>
      )}
    </section>
  );
}

// ── leaderboard ────────────────────────────────────────────────────────────

/**
 * The rows worth showing around one player: the top of the board and, further down, the
 * player's own row with its neighbours.
 */
function boardRows(top: LeaderboardEntry[], own: LeaderboardEntry | null) {
  if (!own || own.rank <= BOARD_ROWS) return top.slice(0, BOARD_ROWS);
  const lead = top.slice(0, 3);
  const near = top.filter(({ rank }) => rank > 3 && Math.abs(rank - own.rank) <= 2);
  return near.some(({ user_id }) => user_id === own.user_id)
    ? [...lead, ...near]
    : [...lead, ...near, own];
}

function RankBoard({ userId, isSelf }: { userId: number; isSelf: boolean }) {
  const t = useTranslations("profile");
  const tc = useTranslations("common");
  const { data, isLoading, refetch, period } = useCurrentLeaderboard();

  const own =
    (isSelf
      ? data?.user_entry
      : data?.top_10.find((entry) => entry.user_id === userId)) ?? null;
  const rows = data ? boardRows(data.top_10, own) : [];

  return (
    <section>
      <Heading
        title={t(period === "monthly" ? "boardMonth" : "boardOverall")}
        note={rows.length > 0 && t("boardColumns")}
      />
      {isLoading ? (
        <RowsSkeleton rows={5} className="h-12" />
      ) : !data ? (
        <LoadError onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <p className="border-t border-border py-6 text-sm text-muted-foreground">
          {t("noQualifiedPlayers")}
        </p>
      ) : (
        <ol>
          {rows.map((entry, index) => {
            const isOwn = entry.user_id === userId;
            const skipped = index > 0 && entry.rank - rows[index - 1].rank > 1;
            return (
              <Fragment key={entry.user_id}>
                {skipped && (
                  <li aria-hidden className="border-t border-border text-center leading-6 text-muted-foreground">
                    ⋯
                  </li>
                )}
                <li className={cn(!isOwn && "border-t border-border")}>
                  <Link
                    href={isOwn && isSelf ? "/profile" : `/profile/${entry.user_id}`}
                    aria-current={isOwn ? "true" : undefined}
                    className={cn(
                      "group flex h-12 items-center gap-3 text-sm",
                      isOwn
                        ? "-mx-3 rounded-lg bg-primary-solid px-3 font-bold text-white"
                        : "font-medium text-foreground",
                    )}
                  >
                    <span className="w-5 flex-shrink-0 font-bold tabular-nums">
                      {entry.rank}
                    </span>
                    <UserAvatar src={entry.avatar_url} name={entry.username} />
                    <span className="min-w-0 flex-1 truncate group-hover:underline">
                      {entry.username}
                      {isOwn && isSelf && <> {tc("you")}</>}
                    </span>
                    <span
                      className={cn(
                        "flex-shrink-0 text-[13px] font-normal tabular-nums",
                        isOwn ? "text-white/85" : "text-muted-foreground",
                      )}
                    >
                      {entry.accuracy.toFixed(1)}%
                    </span>
                    <span className="w-10 flex-shrink-0 text-right text-[15px] font-bold tabular-nums">
                      {entry.score.toFixed(1)}
                    </span>
                  </Link>
                </li>
              </Fragment>
            );
          })}
        </ol>
      )}
      <p className="mt-3 text-pretty text-[13px] leading-normal text-muted-foreground">
        {t("boardRule")}
      </p>
    </section>
  );
}

// ── accuracy per league ────────────────────────────────────────────────────

function LeagueBars({ userId }: { userId: number }) {
  const t = useTranslations("profile");
  const { data } = usePredictionHistory(userId);
  const recent = data?.pages[0].items ?? [];
  const leagues = leagueAccuracy(recent);
  if (leagues.length === 0) return null;

  return (
    <section>
      <Heading
        title={t("leagueAccuracy")}
        // The figures come from the newest page only: say so once there are older ones
        note={
          (data?.pages[0].total ?? 0) > recent.length &&
          t("lastResults", { count: recent.length })
        }
      />
      <ul className="space-y-3.5 border-t border-border pt-4">
        {leagues.map((league) => (
          <li key={league.name}>
            <div className="flex items-center gap-2.5 text-sm">
              {league.logo && (
                <Image
                  src={league.logo}
                  alt=""
                  width={20}
                  height={20}
                  className="h-5 w-5 flex-shrink-0 object-contain"
                />
              )}
              <span className="min-w-0 flex-1 truncate text-foreground">{league.name}</span>
              <span className="flex-shrink-0 text-[13px] tabular-nums text-muted-foreground">
                {league.correct}/{league.total}
              </span>
              <span className="w-12 flex-shrink-0 text-right font-bold tabular-nums text-foreground">
                {Math.round(league.accuracy)}%
              </span>
            </div>
            <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary-font"
                style={{ width: `${league.accuracy}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The predictions tab. The match-by-match list is shown to its owner only; everybody else sees
 * the totals, as before.
 */
export default function UserPredictions({
  userId,
  isSelf,
}: {
  userId: number;
  isSelf: boolean;
}) {
  if (!isSelf) {
    return (
      <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-2 lg:gap-14">
        <RankBoard userId={userId} isSelf={false} />
        <LeagueBars userId={userId} />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-14">
      <PredictionList userId={userId} />
      <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-2 lg:grid-cols-1">
        <RankBoard userId={userId} isSelf />
        <LeagueBars userId={userId} />
      </div>
    </div>
  );
}
