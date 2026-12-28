"use client";

import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { calculateSeason } from "@/lib/utils";
import { useStandings } from "@/services/football-api/standings";
import HomeFailToLoad from "./home-fail-to-load";
import SectionHeading from "./section-heading";

const LEAGUE_ID = 39;
const ROWS = 10;

export default function HomeRanking() {
  const t = useTranslations("home");
  const st = useTranslations("stats");
  const season = calculateSeason(LEAGUE_ID);
  const { data, isLoading, error, refetch } = useStandings(LEAGUE_ID, season);

  const league = data?.response?.[0]?.league;
  // Array of arrays: one per group, a single one for a league
  const standings = league?.standings.flat().slice(0, ROWS) ?? [];
  const leagueHref = `/stats/${LEAGUE_ID}?season=${season}`;

  if (isLoading) {
    // Same row height as the table, so nothing below it moves when the data arrives
    return (
      <div className="w-full">
        <Skeleton className="mb-3 h-6 w-40" />
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="h-[33px] border-b border-border bg-muted/50" />
          <div className="divide-y divide-border">
            {Array.from({ length: ROWS }).map((_, idx) => (
              <div key={idx} className="flex h-11 items-center gap-3 px-3 md:h-12">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-6 w-6 rounded-full" />
                <Skeleton className="h-4 max-w-[140px] flex-1" />
                <Skeleton className="ml-auto h-4 w-10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !league || standings.length === 0) {
    return (
      <div className="w-full">
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <HomeFailToLoad
            message={t("noStandingsAvailable")}
            onRetry={() => refetch()}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <SectionHeading title={league.name} href={leagueHref} />
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        {/* Header */}
        <div className="grid grid-cols-12 gap-2 px-3 py-2 bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground">
          <div className="col-span-1 text-center">{st("position")}</div>
          <div className="col-span-6">{st("team")}</div>
          <div className="col-span-2 text-center ">{st("played")}</div>
          <div className="col-span-3 text-right">{st("points")}</div>
        </div>
        {/* Standings List */}
        <div className="divide-y divide-border">
          {standings.map((standing) => {
            const isTopThree = standing.rank <= 3;
            const rankColor =
              standing.rank === 1
                ? "text-yellow-600 dark:text-yellow-400"
                : standing.rank === 2
                  ? "text-gray-500 dark:text-gray-400"
                  : standing.rank === 3
                    ? "text-orange-600 dark:text-orange-400"
                    : "text-muted-foreground";

            return (
              <Link
                key={standing.team.id}
                href={`/stats/${LEAGUE_ID}/${standing.team.id}?season=${season}`}
                className={`grid h-11 grid-cols-12 gap-2 px-3 md:h-12 hover:bg-muted/30 transition-colors group ${
                  isTopThree ? "bg-muted/20" : ""
                }`}
              >
                {/* Rank */}
                <div className="col-span-1 flex items-center justify-center">
                  <span
                    className={`font-bold text-xs md:text-sm ${rankColor} ${
                      isTopThree ? "text-base md:text-lg" : ""
                    }`}
                  >
                    {standing.rank}
                  </span>
                </div>
                {/* Team */}
                <div className="col-span-6 flex items-center gap-2 min-w-0">
                  {standing.team.logo && (
                    <div className="relative w-6 h-6 md:w-7 md:h-7 flex-shrink-0">
                      <Image
                        src={standing.team.logo}
                        alt={standing.team.name}
                        fill
                        className="object-contain"
                        sizes="(max-width: 768px) 18px, 20px"
                      />
                    </div>
                  )}
                  <span className="font-semibold text-xs md:text-sm text-foreground truncate group-hover:text-primary-font transition-colors">
                    {standing.team.name}
                  </span>
                </div>
                {/* Played */}
                <div className="col-span-2 text-center flex items-center justify-center">
                  <span className="text-xs text-muted-foreground">
                    {standing.all.played}
                  </span>
                </div>
                {/* Points */}
                <div className="col-span-3 flex items-center justify-end gap-1">
                  <span className="font-bold text-xs md:text-sm text-foreground">
                    {standing.points}
                  </span>
                  <span className="text-xs text-muted-foreground ">{t("pts")}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
