"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { calculateSeason, cn } from "@/lib/utils";
import { getZone, ZONES } from "@/lib/standing-zones";
import { useStandings } from "@/services/football-api/standings";
import HomeFailToLoad from "./home-fail-to-load";
import SectionHeading from "./section-heading";

const LEAGUE_ID = 39;
const ROWS = 8;
const numberCell = "w-10 text-center text-[13px] tabular-nums text-muted-foreground";

export default function HomeRanking() {
  const t = useTranslations("home");
  const st = useTranslations("stats");
  const season = calculateSeason(LEAGUE_ID);
  const { data, isLoading, error, refetch } = useStandings(LEAGUE_ID, season);

  const league = data?.response?.[0]?.league;
  // Array of arrays: one per group, a single one for a league
  const standings = league?.standings.flat().slice(0, ROWS) ?? [];

  if (isLoading) {
    // Same row height as the table, so nothing below it moves when the data arrives
    return (
      <div>
        <Skeleton className="mb-2 h-6 w-40" />
        <div className="divide-y divide-border">
          <div className="h-9" />
          {Array.from({ length: ROWS }).map((_, index) => (
            <div key={index} className="flex h-10 items-center gap-3">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-5 w-5 rounded-full" />
              <Skeleton className="h-4 max-w-[140px] flex-1" />
              <Skeleton className="ml-auto h-4 w-10" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error || !league || standings.length === 0) {
    return (
      <HomeFailToLoad
        message={t("noStandingsAvailable")}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div>
      <SectionHeading
        title={league.name}
        href={`/stats/${LEAGUE_ID}?season=${season}`}
      />
      <table className="w-full">
        <thead>
          <tr className="h-9 border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="w-8 pl-2.5 text-left font-medium">
              {st("position")}
            </th>
            <th scope="col" className="text-left font-medium">
              {st("team")}
            </th>
            {[st("played"), st("goalDifference"), st("points")].map((label) => (
              <th
                key={label}
                scope="col"
                className="w-10 whitespace-nowrap text-center font-medium"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {standings.map((standing) => {
            const zone = getZone(standing.description);
            return (
              <tr key={standing.team.id} className="h-10">
                <td className="relative w-8 pl-2.5 text-[13px] tabular-nums text-foreground">
                  {zone && (
                    <span
                      aria-hidden
                      className={cn("absolute inset-y-0 left-0 w-[3px]", ZONES[zone])}
                    />
                  )}
                  {standing.rank}
                  {zone && <span className="sr-only"> {st(`zones.${zone}`)}</span>}
                </td>
                <th scope="row" className="max-w-0 text-left font-medium">
                  <Link
                    href={`/stats/${LEAGUE_ID}/${standing.team.id}?season=${season}`}
                    className="flex h-10 items-center gap-2 text-sm text-foreground hover:underline"
                  >
                    {standing.team.logo && (
                      <Image
                        src={standing.team.logo}
                        alt=""
                        width={20}
                        height={20}
                        className="h-5 w-5 flex-shrink-0 object-contain"
                      />
                    )}
                    <span className="truncate">{standing.team.name}</span>
                  </Link>
                </th>
                <td className={numberCell}>{standing.all.played}</td>
                <td className={numberCell}>
                  {standing.goalsDiff > 0 ? "+" : ""}
                  {standing.goalsDiff}
                </td>
                <td className={cn(numberCell, "font-bold text-foreground")}>
                  {standing.points}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
