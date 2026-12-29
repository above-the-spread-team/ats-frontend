"use client";

import type { ReactNode } from "react";
import { Camera, Check, Share2, SlidersHorizontal, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getPathname } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useShare } from "@/components/common/share-button";
import UserIcon from "@/components/common/user-icon";
import { VoteDialog } from "@/components/common/vote-today-popup";
import { formatCount, formatMonthYear } from "@/lib/format";
import { recentForm } from "@/lib/prediction-summary";
import { cn } from "@/lib/utils";
import {
  useCurrentLeaderboard,
  usePredictionHistory,
  useUserStats,
} from "@/services/fastapi/predictions";
import type { User } from "@/type/fastapi/user";
import AccountSettings from "./account-settings";
import AvatarPicker from "./avatar-picker";

/** Settled predictions it takes to be ranked (the backend's _MIN_LEADERBOARD_GAMES). */
const MIN_RANKED_GAMES = 15;

const bandButton =
  "inline-flex h-11 w-11 flex-shrink-0 items-center justify-center gap-2 rounded-full border border-white/35 text-sm font-semibold text-white transition-colors hover:bg-white/10 md:w-auto md:px-4";

const unit = (chunks: ReactNode) => (
  <span className="ml-1 text-sm font-medium">{chunks}</span>
);

function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="border-t-2 border-white/25 pt-3">
      <dt className="text-[13px] text-white/75">{label}</dt>
      <dd>
        <span className="block py-0.5 text-[26px] font-bold leading-tight tabular-nums md:py-1 md:text-[38px]">
          {value}
        </span>
        <span className="block text-[13px] leading-normal text-white/75">{note}</span>
      </dd>
    </div>
  );
}

/** Rank on the current leaderboard, and what separates this player from the next one. */
function RankFigure({ userId, isSelf }: { userId: number; isSelf: boolean }) {
  const t = useTranslations("profile");
  const locale = useLocale();
  const { data: board, period } = useCurrentLeaderboard();
  const { data: stats } = useUserStats(userId);
  const { data: history } = usePredictionHistory(userId);

  // `user_entry` is the visitor's own row; somebody else is only known when in the top ten
  const entry = isSelf
    ? board?.user_entry
    : board?.top_10.find((row) => row.user_id === userId);
  const label = t(period === "monthly" ? "rankMonth" : "rankOverall");

  if (!entry) {
    if (!isSelf) {
      return (
        <Figure
          label={t("score")}
          value={stats?.score.toFixed(1) ?? "–"}
          note={t("scoreNote")}
        />
      );
    }
    const start = board?.period_start;
    const played = start
      ? (history?.pages[0].items ?? []).filter(
          (item) => new Date(item.match_date) >= new Date(start),
        ).length
      : (stats?.total_predictions ?? 0);
    const missing = MIN_RANKED_GAMES - played;
    return (
      <Figure
        label={label}
        value="–"
        note={board && missing > 0 && t("rankNeeds", { count: missing })}
      />
    );
  }

  const rival = board?.top_10.find((row) =>
    entry.rank === 1 ? row.rank === 2 : row.rank === entry.rank - 1,
  );
  const gap = rival ? Math.abs(rival.score - entry.score).toFixed(1) : null;
  return (
    <Figure
      label={label}
      value={t.rich("rankValue", {
        rank: entry.rank,
        // "6th" is one word; 名 and 位 are units and keep their gap
        u: (chunks) => (
          <span className={cn("text-sm font-medium", locale !== "en" && "ml-1")}>
            {chunks}
          </span>
        ),
      })}
      note={
        rival && gap
          ? t(entry.rank === 1 ? "rankAhead" : "rankBehind", {
              rank: rival.rank,
              points: gap,
            })
          : t("rankScore", { score: entry.score.toFixed(1) })
      }
    />
  );
}

/** Ticks and crosses of the last results, the newest on the right. */
function FormStrip({ results }: { results: boolean[] }) {
  return (
    <div className="grid w-full max-w-[286px] grid-cols-10 gap-1" aria-hidden>
      {results.map((correct, index) => (
        <span
          key={index}
          className={cn(
            "flex aspect-square items-center justify-center rounded-[5px]",
            correct ? "bg-white text-primary" : "border border-white/40 text-white/75",
          )}
        >
          {correct ? (
            <Check className="h-4 w-4" strokeWidth={3} />
          ) : (
            <X className="h-4 w-4" strokeWidth={2.5} />
          )}
        </span>
      ))}
    </div>
  );
}

function Record({ userId, isSelf }: { userId: number; isSelf: boolean }) {
  const t = useTranslations("profile");
  const tc = useTranslations("common");
  const th = useTranslations("home");
  const { data: stats, isLoading, refetch } = useUserStats(userId);
  const { data: history } = usePredictionHistory(userId);
  const form = recentForm(history?.pages[0].items ?? []);

  if (isLoading) {
    return (
      <div className="mt-5 grid grid-cols-2 gap-4 md:mt-7 md:grid-cols-4 md:gap-7" aria-hidden>
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-2.5 border-t-2 border-white/25 pb-1 pt-3">
            <Skeleton className="h-4 w-16 bg-white/15" />
            <Skeleton className="h-9 w-24 bg-white/15 md:h-11" />
            <Skeleton className="h-4 w-28 max-w-full bg-white/15" />
          </div>
        ))}
      </div>
    );
  }

  if (!stats) {
    return (
      <p className="mt-5 border-t-2 border-white/25 pt-4 text-sm text-white/75 md:mt-7">
        {t("couldNotLoadStats")}{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="min-h-11 font-semibold text-white underline underline-offset-4"
        >
          {tc("tryAgain")}
        </button>
      </p>
    );
  }

  if (stats.total_predictions === 0) {
    return (
      <div className="mt-5 flex flex-col items-start gap-4 border-t-2 border-white/25 pt-4 md:mt-7 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-lg font-bold">{t("noRecord")}</p>
          <p className="mt-1 text-sm text-white/75">
            {t(isSelf ? "noRecordSelf" : "noRecordOther")}
          </p>
        </div>
        {isSelf && (
          <VoteDialog>
            <button
              type="button"
              className="h-11 rounded-full bg-white px-6 text-sm font-bold text-primary transition-colors hover:bg-white/90"
            >
              {th("predictMatches")}
            </button>
          </VoteDialog>
        )}
      </div>
    );
  }

  return (
    <dl className="mt-5 grid grid-cols-2 gap-4 md:mt-7 md:grid-cols-[1.25fr_1fr_1fr_1.35fr] md:gap-7">
      <div className="col-span-2 border-t-2 border-white/25 pt-3 md:col-span-1">
        <dt className="text-[13px] text-white/75">{tc("accuracy")}</dt>
        <dd className="flex items-end justify-between gap-3 md:block">
          <span className="block text-[42px] font-bold leading-tight tabular-nums md:py-1 md:text-[38px]">
            {stats.user_accuracy.toFixed(1)}%
          </span>
          <span className="flex flex-col pb-1.5 text-right text-[13px] leading-normal text-white/75 md:flex-row md:flex-wrap md:gap-x-3 md:pb-0 md:text-left">
            <span>
              {t("accuracyNote", {
                correct: stats.correct_predictions,
                total: stats.total_predictions,
              })}
            </span>
            <span>
              {t("communityNote", { pct: stats.community_accuracy.toFixed(1) })}
            </span>
          </span>
        </dd>
      </div>
      <RankFigure userId={userId} isSelf={isSelf} />
      <Figure
        label={t("streak")}
        value={t.rich("streakValue", { count: stats.current_win_streak, u: unit })}
        note={t("streakBest", { count: stats.max_win_streak })}
      />
      {form.length > 0 && (
        <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1 md:block md:border-t-2 md:border-white/25 md:pt-3">
          <dt className="flex-shrink-0 text-[13px] text-white/75">
            {t("lastResults", { count: form.length })}
          </dt>
          <dd className="flex flex-1 flex-col items-end md:items-start">
            <span className="flex w-full justify-end md:h-[55px] md:items-center md:justify-start">
              <FormStrip results={form} />
            </span>
            <span className="sr-only text-[13px] leading-normal text-white/75 md:not-sr-only">
              {t("lastResultsNote", { count: form.filter(Boolean).length })}
            </span>
          </dd>
        </div>
      )}
    </dl>
  );
}

export interface ProfileHeaderProps {
  userId: number;
  username: string;
  avatarUrl: string | null;
  joinedAt: string;
  likes?: number;
  /** The signed-in user, when this is their own profile */
  account?: User;
}

/** Who this is and how well they predict, on the navy band the home page uses too. */
export default function ProfileHeader({
  userId,
  username,
  avatarUrl,
  joinedAt,
  likes = 0,
  account,
}: ProfileHeaderProps) {
  const t = useTranslations("profile");
  const locale = useLocale();
  const share = useShare();

  const avatar = (
    <UserIcon
      avatarUrl={avatarUrl}
      name={username}
      size="large"
      className="!h-14 !w-14 text-xl md:!h-[76px] md:!w-[76px] md:text-3xl"
    />
  );

  return (
    <section className="bg-primary text-white">
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-5 md:pb-8 md:pt-8">
        <div className="flex items-center gap-3.5 md:gap-5">
          {account ? (
            <AvatarPicker>
              {({ open, isPending }) => (
                <button
                  type="button"
                  onClick={open}
                  disabled={isPending}
                  aria-label={t("uploadPhoto")}
                  title={t("uploadPhoto")}
                  className={cn(
                    "relative flex-shrink-0 rounded-full",
                    isPending && "opacity-60",
                  )}
                >
                  {avatar}
                  <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary bg-white text-primary">
                    <Camera aria-hidden className="h-3.5 w-3.5" />
                  </span>
                </button>
              )}
            </AvatarPicker>
          ) : (
            avatar
          )}
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-2 break-words text-xl font-bold leading-tight md:text-[26px]">
              {username}
            </h1>
            <p className="mt-1 text-[13px] text-white/75 md:text-sm">
              {t("joinedOn", { date: formatMonthYear(joinedAt, locale) })}
              {likes > 0 && (
                <span className="hidden md:inline">
                  {" · "}
                  {t("likesCount", { count: formatCount(likes, locale) })}
                </span>
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label={t("shareRecord")}
              onClick={() =>
                share({
                  path: getPathname({ href: `/profile/${userId}`, locale }),
                  title: t("shareTitle", { name: username }),
                })
              }
              className={bandButton}
            >
              <Share2 aria-hidden className="h-[18px] w-[18px]" />
              <span className="hidden md:inline">{t("shareRecord")}</span>
            </button>
            {account && (
              <AccountSettings account={account}>
                <button
                  type="button"
                  aria-label={t("accountSettings")}
                  className={bandButton}
                >
                  <SlidersHorizontal aria-hidden className="h-[18px] w-[18px]" />
                  <span className="hidden md:inline">{t("accountSettings")}</span>
                </button>
              </AccountSettings>
            )}
          </div>
        </div>
        <Record userId={userId} isSelf={!!account} />
      </div>
    </section>
  );
}
