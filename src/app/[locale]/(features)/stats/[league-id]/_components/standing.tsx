"use client";

import { Fragment, useMemo } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import FullPage from "@/components/common/full-page";
import NoDate from "@/components/common/no-data";
import LoadError from "@/components/common/load-error";
import { cn } from "@/lib/utils";
import { useStandings } from "@/services/football-api/standings";
import type { StandingEntry } from "@/type/footballapi/standing";

function getFormColor(result: string): string {
  const char = result.toUpperCase();
  if (char === "W") return "bg-green-500/20 text-green-700 dark:text-green-400";
  if (char === "D")
    return "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400";
  if (char === "L") return "bg-red-500/20 text-red-700 dark:text-red-400";
  return "bg-muted text-muted-foreground";
}

const ZONES = {
  roundOf16: "bg-blue-600",
  knockoutPlayoff: "bg-sky-400",
  championsLeague: "bg-blue-600",
  europaLeague: "bg-orange-500",
  conferenceLeague: "bg-emerald-500",
  relegationPlayoff: "bg-rose-300",
  relegation: "bg-red-600",
} as const;

type Zone = keyof typeof ZONES;

/**
 * What finishing in this place means, from the API's free-text `description`, e.g.
 * "Promotion - Champions League (League phase)", "Relegation Playoffs",
 * "Promotion - Champions League (Play Offs: 1/8-finals)" (inside the Champions League itself).
 */
function getZone(description: string | null): Zone | null {
  const text = description?.toLowerCase();
  if (!text) return null;
  if (text.includes("relegation")) {
    return /play.?off/.test(text) ? "relegationPlayoff" : "relegation";
  }
  if (text.includes("1/8-finals")) return "roundOf16";
  if (text.includes("1/16-finals")) return "knockoutPlayoff";
  if (text.includes("champions league")) return "championsLeague";
  if (text.includes("europa league")) return "europaLeague";
  if (text.includes("conference league")) return "conferenceLeague";
  return null;
}

interface StandingsProps {
  leagueId: string;
  season: number;
}

const cell = "px-1 md:px-4 py-1.5 md:py-2";
const statCell = `${cell} text-center text-xs md:text-sm tabular-nums text-muted-foreground`;
// Goals for / against are already summed up in the difference; on a phone they pushed points
// and form off the screen
const wideOnly = "hidden sm:table-cell";

export default function Standings({ leagueId, season }: StandingsProps) {
  const t = useTranslations("stats");
  const th = useTranslations("home");
  const { data, isLoading, isError, refetch } = useStandings(
    Number(leagueId),
    season,
  );

  // One table per group: cups and split seasons (J1 2026 East / West) send several, and
  // merging them showed two teams in every position
  const groups = useMemo(
    () =>
      (data?.response?.[0]?.league.standings ?? [])
        .filter((group) => group.length > 0)
        .map((group) => [...group].sort((a, b) => a.rank - b.rank)),
    [data],
  );

  const zones = useMemo(() => {
    const present = new Set(
      groups.flat().map((entry) => getZone(entry.description)),
    );
    return (Object.keys(ZONES) as Zone[]).filter((zone) => present.has(zone));
  }, [groups]);

  if (isError) return <LoadError onRetry={() => refetch()} />;

  if (!isLoading && groups.length === 0) {
    return (
      <FullPage center minusHeight={300}>
        <NoDate
          message={th("noStandingsAvailable")}
          helpText={t("standings.emptyHelp")}
        />
      </FullPage>
    );
  }

  const header = (
    <TableHeader className="bg-card">
      <TableRow>
        {[
          { label: t("position"), className: "text-left pl-3" },
          { label: t("team"), className: "text-left" },
          { label: t("played") },
          { label: t("won") },
          { label: t("drawn") },
          { label: t("lost") },
          { label: t("goalsFor"), className: wideOnly },
          { label: t("goalsAgainst"), className: wideOnly },
          { label: t("goalDifference") },
          { label: t("points") },
          { label: t("form") },
        ].map((column) => (
          <TableHead
            key={column.label}
            className={cn(
              "whitespace-nowrap px-1 text-center text-[11px] font-semibold text-muted-foreground md:px-4 md:text-xs",
              column.className,
            )}
          >
            {column.label}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );

  if (isLoading) {
    return (
      <Table>
        {header}
        <TableBody>
          {Array.from({ length: 12 }).map((_, idx) => (
            <TableRow key={idx}>
              <TableCell className={cell} colSpan={11}>
                <Skeleton className="h-6 w-full md:h-8" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  const renderRow = (standing: StandingEntry) => {
    const zone = getZone(standing.description);
    return (
      <TableRow key={standing.team.id}>
        <TableCell className={cn(cell, "relative pl-3")}>
          {zone && (
            <span
              aria-hidden
              className={cn("absolute inset-y-1 left-0 w-1 rounded-r", ZONES[zone])}
            />
          )}
          <span className="text-xs font-bold tabular-nums text-foreground md:text-sm">
            {standing.rank}
          </span>
          {zone && <span className="sr-only">{t(`zones.${zone}`)}</span>}
        </TableCell>
        <TableCell className={cell}>
          <Link
            href={`/stats/${leagueId}/${standing.team.id}?season=${season}`}
            className="flex items-center gap-1.5 transition-opacity hover:opacity-80 md:gap-3"
          >
            {standing.team.logo && (
              <span className="relative h-5 w-5 flex-shrink-0 md:h-7 md:w-7">
                <Image
                  src={standing.team.logo}
                  alt=""
                  fill
                  className="object-contain"
                  sizes="(max-width: 768px) 20px, 28px"
                />
              </span>
            )}
            <span className="line-clamp-2 max-w-[84px] text-xs font-semibold leading-tight text-foreground sm:max-w-none md:text-sm">
              {standing.team.name}
            </span>
          </Link>
        </TableCell>
        <TableCell className={statCell}>{standing.all.played}</TableCell>
        <TableCell className={statCell}>{standing.all.win}</TableCell>
        <TableCell className={statCell}>{standing.all.draw}</TableCell>
        <TableCell className={statCell}>{standing.all.lose}</TableCell>
        <TableCell className={cn(statCell, wideOnly)}>
          {standing.all.goals.for}
        </TableCell>
        <TableCell className={cn(statCell, wideOnly)}>
          {standing.all.goals.against}
        </TableCell>
        <TableCell className={statCell}>
          {standing.goalsDiff > 0 ? "+" : ""}
          {standing.goalsDiff}
        </TableCell>
        <TableCell className={cn(cell, "text-center")}>
          <span className="text-sm font-bold tabular-nums text-foreground md:text-base">
            {standing.points}
          </span>
        </TableCell>
        <TableCell className={cell}>
          {standing.form && (
            <div className="flex items-center justify-center gap-px sm:gap-0.5 md:gap-1">
              {/* The API lists the latest match first; readers expect it on the right.
                  The narrowest phones show the last three. */}
              {[...standing.form].reverse().map((result, idx, all) => (
                <span
                  key={idx}
                  className={cn(
                    "flex h-4 w-3.5 items-center justify-center rounded-sm text-[10px] font-bold sm:w-4 md:rounded md:h-6 md:w-6 md:text-xs",
                    getFormColor(result),
                    idx < all.length - 3 && "max-[389px]:hidden",
                  )}
                >
                  {result}
                </span>
              ))}
            </div>
          )}
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="space-y-4">
      {groups.map((group, index) => (
        <Fragment key={group[0].group ?? index}>
          {groups.length > 1 && (
            <h2 className="px-3 text-sm font-bold text-foreground md:text-base">
              {group[0].group}
            </h2>
          )}
          <Table>
            {header}
            <TableBody>{group.map(renderRow)}</TableBody>
          </Table>
        </Fragment>
      ))}

      {zones.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-3 text-xs text-muted-foreground">
          {zones.map((zone) => (
            <li key={zone} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("h-3 w-1 rounded", ZONES[zone])} />
              {t(`zones.${zone}`)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
