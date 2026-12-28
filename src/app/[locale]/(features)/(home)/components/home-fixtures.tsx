"use client";

import { useEffect, useState, useMemo } from "react";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { getFixtureStatus } from "@/data/fixture-status";
import { gamePath } from "@/lib/game-url";
import { shortTeamName } from "@/lib/team-name";
import { formatMonthDay, toLocalDateParam } from "@/lib/format";
import { LEAGUE_IDS } from "@/data/league-ids";
import {
  useFixturesLive,
  useFixturesNextLast,
} from "@/services/football-api/fixtures";
import { IoFootball } from "react-icons/io5";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function getInitials(text: string | null | undefined, fallback = "??") {
  if (!text) return fallback;
  const trimmed = text.trim();
  if (!trimmed) return fallback;
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function formatGoals(value: number | null): string {
  if (value === null || value === undefined) {
    return "–";
  }
  return value.toString();
}


export default function Fixtures() {
  const [api, setApi] = useState<CarouselApi>();
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const locale = useLocale();
  const t = useTranslations("home");
  const tg = useTranslations("games");
  const tc = useTranslations("common");

  const MAX_FIXTURES = 20;

  // Live fixtures (configured leagues); best-effort, do not block on error
  const { data: liveData } = useFixturesLive({ enabled: true });

  // Most recent finished results (FT/AET/PEN) across all configured leagues
  const {
    data: lastData,
    isLoading,
    error: queryError,
  } = useFixturesNextLast("last", MAX_FIXTURES, LEAGUE_IDS, "FT-AET-PEN");

  // Live pinned first (earliest kickoff first), then finished results
  // newest→oldest, filling up to MAX_FIXTURES total.
  const fixtures = useMemo(() => {
    const live = [...(liveData?.response ?? [])]
      .sort(
        (a, b) =>
          new Date(a.fixture.date).getTime() -
          new Date(b.fixture.date).getTime(),
      )
      .slice(0, MAX_FIXTURES);
    const liveIds = new Set(live.map((f) => f.fixture.id));
    const results = (lastData?.response ?? [])
      .filter((f) => !liveIds.has(f.fixture.id))
      .sort(
        (a, b) =>
          new Date(b.fixture.date).getTime() -
          new Date(a.fixture.date).getTime(),
      )
      .slice(0, Math.max(0, MAX_FIXTURES - live.length));
    return [...live, ...results];
  }, [liveData?.response, lastData?.response]);

  const error =
    queryError instanceof Error
      ? tg("error.unableToLoad")
      : lastData?.errors && lastData.errors.length > 0
        ? lastData.errors.join("\n")
        : null;

  useEffect(() => {
    if (!api) {
      return;
    }

    const updateScrollState = () => {
      setCanScrollPrev(api.canScrollPrev());
      setCanScrollNext(api.canScrollNext());
    };

    updateScrollState();
    api.on("reInit", updateScrollState);
    api.on("select", updateScrollState);

    return () => {
      api.off("reInit", updateScrollState);
      api.off("select", updateScrollState);
    };
  }, [api]);

  if (isLoading) {
    return (
      <div className="border-b border-border">
        <Carousel
          opts={{
            align: "start",
            loop: false,
            dragFree: true,
          }}
          className="mx-auto w-full max-w-6xl px-4"
        >
          <CarouselContent className="ml-0">
            {Array.from({ length: 8 }).map((_, idx) => (
              <CarouselItem
                key={idx}
                className="basis-[44%] sm:basis-1/3 md:basis-[23%] lg:basis-[18%] pl-0 [&:first-child>*]:pl-0"
              >
                <div className="group relative block border-r border-border px-4 py-2.5">
                  {/* Teams & Score */}
                  <div className="space-y-1.5">
                    {/* Home Team */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Skeleton className="w-6 h-6 rounded-full flex-shrink-0" />
                        <Skeleton className="h-[12px] md:h-[14px] flex-1 max-w-[100px]" />
                      </div>
                      <Skeleton className="h-[16px] w-6 ml-2" />
                    </div>

                    {/* Away Team */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Skeleton className="w-6 h-6 rounded-full flex-shrink-0" />
                        <Skeleton className="h-[12px] md:h-[14px] flex-1 max-w-[100px]" />
                      </div>
                      <Skeleton className="h-[16px] w-6 ml-2" />
                    </div>
                  </div>

                  {/* Status */}
                  <div className="mt-1.5">
                    <div className="flex items-center justify-start">
                      <Skeleton className="h-5 w-12 rounded px-2" />
                    </div>
                  </div>
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
    );
  }

  if (error || !lastData) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">
          {error || t("noFixturesAvailable")}
        </p>
      </div>
    );
  }

  if (fixtures.length === 0) {
    return (
      <div className="w-full">
        <Link href="/games" className="group">
          <div className="flex min-h-[90px] items-center justify-center gap-3 transition-colors">
            <IoFootball className="w-6 h-6 md:w-8 md:h-8 text-primary-font" />
            <span className="text-muted-foreground group-hover:text-primary-font text-sm md:text-base font-medium transition-colors">
              {t("noFixturesAvailable")}
            </span>
          </div>
        </Link>
      </div>
    );
  }

  return (
    <div className="border-b border-border">
    <Carousel
      opts={{
        align: "start",
        loop: false,
        dragFree: true,
      }}
      setApi={setApi}
      className="mx-auto w-full max-w-6xl px-4"
    >
      <CarouselContent className="ml-0">
        {fixtures.map((fixture) => {
          const statusInfo = getFixtureStatus(fixture.fixture.status.short);
          const isInPlay = statusInfo.type === "In Play";
          const hasStarted = isInPlay || statusInfo.type === "Finished";
          // Machine-readable day for the match page's "back to that day" link. This used to
          // be a display string ("Nov 29, 2026" / "2026年11月29日") that the games page
          // could not parse outside English.
          const currentDateStr = toLocalDateParam(
            new Date(fixture.fixture.date),
          );
          const detailUrl = `${gamePath({
            id: fixture.fixture.id,
            home: fixture.teams.home.name,
            away: fixture.teams.away.name,
          })}?date=${currentDateStr}`;

          return (
            <CarouselItem
              key={fixture.fixture.id}
              className=" basis-[44%] sm:basis-1/3 md:basis-[23%] lg:basis-[18%] pl-0 [&:first-child>*]:pl-0"
            >
              <Link
                href={detailUrl}
                className="group relative block border-r border-border px-4 py-2.5"
              >
                {isInPlay && (
                  <div className="absolute bottom-2.5 right-4">
                    <span className="flex items-center p-1 rounded-full bg-red-500/20 text-red-600 dark:text-red-400 text-xs font-semibold animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                    </span>
                  </div>
                )}

                {/* Teams & Score */}
                <div className="space-y-1.5">
                  {/* Home Team */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {fixture.teams.home.logo ? (
                        <Image
                          src={fixture.teams.home.logo}
                          alt={fixture.teams.home.name}
                          width={20}
                          height={20}
                          className="h-5 w-5 flex-shrink-0 object-contain"
                        />
                      ) : (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary/40 text-[8px] font-semibold uppercase text-muted-foreground flex-shrink-0">
                          {getInitials(fixture.teams.home.name)}
                        </div>
                      )}
                      <p className="truncate text-[13px] font-medium group-hover:underline">
                        {shortTeamName(fixture.teams.home.name)}
                      </p>
                    </div>
                    {hasStarted && (
                      <span className="ml-2 text-sm font-bold tabular-nums">
                        {formatGoals(fixture.goals.home)}
                      </span>
                    )}
                  </div>

                  {/* Away Team */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {fixture.teams.away.logo ? (
                        <Image
                          src={fixture.teams.away.logo}
                          alt={fixture.teams.away.name}
                          width={24}
                          height={24}
                          className="h-5 w-5 flex-shrink-0 object-contain"
                        />
                      ) : (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary/40 text-[8px] font-semibold uppercase text-muted-foreground flex-shrink-0">
                          {getInitials(fixture.teams.away.name)}
                        </div>
                      )}
                      <p className="truncate text-[13px] font-medium group-hover:underline">
                        {shortTeamName(fixture.teams.away.name)}
                      </p>
                    </div>
                    {hasStarted && (
                      <span className="ml-2 text-sm font-bold tabular-nums">
                        {formatGoals(fixture.goals.away)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Status */}
                <div className="mt-1.5">
                  <div className="flex items-center justify-start">
                    <span
                      className={cn(
                        "mr-1.5 text-xs font-semibold",
                        isInPlay
                          ? "text-red-600 dark:text-red-400"
                          : "text-foreground",
                      )}
                    >
                      {statusInfo.short}
                    </span>
                    {/* "FT 90'" said the same thing twice; the day tells results apart */}
                    {!isInPlay ? (
                      <time
                        dateTime={fixture.fixture.date}
                        className="text-xs text-muted-foreground"
                      >
                        {formatMonthDay(fixture.fixture.date, locale)}
                      </time>
                    ) : fixture.fixture.status.elapsed !== null && (
                      <span className="text-xs text-muted-foreground">
                        {fixture.fixture.status.elapsed}&apos;
                        {fixture.fixture.status.extra !== null &&
                          fixture.fixture.status.extra > 0 &&
                          `+${fixture.fixture.status.extra}`}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </CarouselItem>
          );
        })}
      </CarouselContent>
      {/* The cell under an arrow fades out, so the button never sits on a score */}
      {canScrollPrev && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-24 bg-gradient-to-r from-white from-50% dark:from-background md:block" />
      )}
      {canScrollNext && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-24 bg-gradient-to-l from-white from-50% dark:from-background md:block" />
      )}
      {canScrollPrev && (
        <CarouselPrevious aria-label={tc("previousSlide")} className="absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-primary-solid shadow-lg hover:bg-primary-solid/90 md:flex [&_svg]:!text-white" />
      )}
      {canScrollNext && (
        <CarouselNext aria-label={tc("nextSlide")} className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-primary-solid shadow-lg hover:bg-primary-solid/90 md:flex [&_svg]:!text-white" />
      )}
    </Carousel>
    </div>
  );
}
