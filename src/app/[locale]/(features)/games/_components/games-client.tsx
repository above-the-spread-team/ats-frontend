"use client";

import * as React from "react";
import { Eye, EyeClosed, Clock8, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import FullPage from "@/components/common/full-page";
import Loading from "@/components/common/loading";
import Datepicker from "./datepicker";
import NoData from "@/components/common/no-data";
import FixturesError from "./error";
import { useEffect, useMemo, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { gamePath } from "@/lib/game-url";
import { getFixtureStatus } from "@/data/fixture-status";
import type { FixtureResponseItem } from "@/type/footballapi/fixture";
import TeamInfo from "./team";
import { Switch } from "@/components/ui/switch";
import { useFixtures } from "@/services/football-api/fixtures";
import { useUserTimezone } from "@/hooks/use-user-timezone";
import {
  formatClockTime,
  formatShortDate,
  parseLocalDateParam,
  toLocalDateParam,
} from "@/lib/format";

interface LeagueGroup {
  leagueId: number;
  leagueName: string;
  country: string;
  logo: string | null;
  flag: string | null;
  season: number;
  round: string | null;
  fixtures: FixtureResponseItem[];
}

// Local calendar days on both sides: `new Date("2026-11-29")` is midnight UTC, which reads
// back as Nov 28 west of Greenwich — the page showed (and rewrote the URL to) the day before.
const formatDateParam = toLocalDateParam;
const parseDateParam = parseLocalDateParam;

function groupFixturesByLeague(fixtures: FixtureResponseItem[]): LeagueGroup[] {
  const map = new Map<number, LeagueGroup>();

  fixtures.forEach((fixture) => {
    const { league } = fixture;
    if (!map.has(league.id)) {
      map.set(league.id, {
        leagueId: league.id,
        leagueName: league.name,
        country: league.country,
        logo: league.logo,
        flag: league.flag,
        season: league.season,
        round: league.round,
        fixtures: [],
      });
    }
    map.get(league.id)?.fixtures.push(fixture);
  });

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      fixtures: [...group.fixtures].sort(
        (a, b) =>
          new Date(a.fixture.date).getTime() -
          new Date(b.fixture.date).getTime(),
      ),
    }))
    .sort((a, b) => a.leagueName.localeCompare(b.leagueName));
}

function formatGoals(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "–";
  }
  return value.toString();
}

function FixturesContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const t = useTranslations("games");
  const tc = useTranslations("common");
  const th = useTranslations("home");
  const locale = useLocale();
  const today = useMemo(() => new Date(), []);

  // Initialize date from URL or use today
  const dateParam = searchParams.get("date");
  const initialDate = useMemo(() => {
    const parsed = parseDateParam(dateParam);
    return parsed || today;
  }, [dateParam, today]);

  const [selectedDate, setSelectedDate] = useState<Date>(initialDate);
  // Spoiler-free mode. Read after mount: the server cannot know it, and a different first
  // render is a hydration mismatch.
  const [hideScores, setHideScores] = useState(false);
  useEffect(() => {
    setHideScores(localStorage.getItem("hideScores") === "true");
  }, []);
  const handleShowScoresChange = (show: boolean) => {
    setHideScores(!show);
    localStorage.setItem("hideScores", String(!show));
  };
  const timezone = useUserTimezone();

  // set the timezone to UTC
  // const timezone = "UTC";
  // Use React Query to fetch fixtures
  const {
    data: fixturesData,
    isLoading,
    error: queryError,
    refetch,
  } = useFixtures(selectedDate, timezone);

  const fixtures = useMemo(
    () => fixturesData?.response ?? [],
    [fixturesData?.response],
  );
  const meta = fixturesData
    ? {
        parameters: fixturesData.parameters,
        results: fixturesData.results,
      }
    : {};
  const error =
    queryError instanceof Error
      ? tc("somethingWentWrong")
      : fixturesData?.errors && fixturesData.errors.length > 0
        ? fixturesData.errors.join("\n")
        : null;

  // Track if we're updating URL to prevent loops
  const isUpdatingUrl = useRef(false);

  // Sync date from URL params (only when URL changes externally)
  useEffect(() => {
    if (isUpdatingUrl.current) {
      isUpdatingUrl.current = false;
      return;
    }

    const dateParam = searchParams.get("date");
    const parsed = parseDateParam(dateParam);
    if (parsed) {
      // Use a ref to track the current selectedDate to avoid dependency
      const currentDateStr = selectedDate.toDateString();
      const parsedDateStr = parsed.toDateString();
      if (parsedDateStr !== currentDateStr) {
        setSelectedDate(parsed);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Update URL when date changes (from user action)
  useEffect(() => {
    const dateStr = formatDateParam(selectedDate);
    const currentDateParam = searchParams.get("date");

    // Only update URL if it's different
    if (currentDateParam !== dateStr) {
      isUpdatingUrl.current = true;
      const params = new URLSearchParams(searchParams.toString());
      params.set("date", dateStr);
      router.replace(`/games?${params.toString()}`, { scroll: false });
    }
  }, [selectedDate, router, searchParams]);

  const groupedFixtures = useMemo(
    () => groupFixturesByLeague(fixtures),
    [fixtures],
  );

  return (
    <div className="container mx-auto  space-y-2 max-w-4xl">
      <Datepicker
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
      />
      {meta.parameters && (
        <div className="flex  mx-auto px-6 md:px-8 flex-row items-center justify-between text-xs md:text-sm font-bold dark:text-mygray text-primary-font">
          <div className="flex items-center gap-2">
            <Clock8 className="w-4 h-4" />{" "}
            <p>{meta.parameters.timezone ?? timezone}</p>
          </div>
          <div className="flex items-center gap-2">
            {hideScores ? (
              <EyeClosed className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
            <span className="text-xs font-medium">{t("scores")}</span>
            <Switch
              checked={!hideScores}
              onCheckedChange={handleShowScoresChange}
              aria-label={t("showScores")}
              className="data-[state=unchecked]:bg-primary-solid/50 data-[state=checked]:bg-primary-solid"
            />
          </div>
        </div>
      )}

      {isLoading && (
        <FullPage center>
          <Loading />
        </FullPage>
      )}

      {!isLoading && error && (
        <FullPage center>
          <FixturesError
            message={error}
            onRetry={() => refetch()}
          />
        </FullPage>
      )}

      {!isLoading && !error && groupedFixtures.length === 0 && (
        <FullPage center>
          <NoData
            icon="football"
            message={th("noFixturesAvailable")}
            helpText={formatShortDate(selectedDate, locale)}
          />
        </FullPage>
      )}

      {!isLoading && !error && groupedFixtures.length > 0 && (
        <FullPage>
          <div className="flex flex-col  justify-center  items-center pt-2 pb-10 md:pt-3 md:pb-12 space-y-5">
            {groupedFixtures.map((group) => (
              <div
                className="justify-center items-center flex flex-col space-y-2"
                key={group.leagueId}
              >
                <Link
                  className="flex ml-2   items-center gap-1 hover:text-primary-font"
                  href={`/stats/${group.leagueId}?season=${group.season}&tab=standings`}
                >
                  <p className="text-sm  md:text-base text-center font-semibold ">
                    {group.leagueName}
                  </p>
                  <ChevronRight className="w-5 h-5 text-bold mt-0.5  " />
                </Link>
                {group.fixtures.map((fixture) => {
                  const statusInfo = getFixtureStatus(
                    fixture.fixture.status.short,
                  );
                  const isInPlay = statusInfo.type === "In Play";
                  const hasStarted = isInPlay || statusInfo.type === "Finished";
                  const kickoffTime = formatClockTime(
                    fixture.fixture.date,
                    locale,
                    fixture.fixture.timezone,
                  );

                  // Status stripe on the row's left edge: live = pulsing, finished = navy,
                  // not started = grey. Drawn inside the row so the rounded corners clip it.
                  const stripeClass = isInPlay
                    ? "animate-pulse bg-gradient-to-b from-primary-font via-primary-font/80 to-primary-font/30"
                    : statusInfo.type === "Finished"
                      ? "bg-primary/80"
                      : "bg-mygray dark:bg-mygray/50";

                  // Preserve date parameter when linking to detail page
                  const currentDateStr = formatDateParam(selectedDate);
                  const detailUrl = `${gamePath({
                    id: fixture.fixture.id,
                    home: fixture.teams.home.name,
                    away: fixture.teams.away.name,
                  })}?date=${currentDateStr}`;

                  return (
                    <Link
                      key={fixture.fixture.id}
                      href={detailUrl}
                      className="relative flex flex-col items-center overflow-hidden rounded-2xl bg-card py-2 pl-[6px] hover:bg-card/80 transition-colors cursor-pointer"
                    >
                      <span
                        aria-hidden
                        className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-[6px] ${stripeClass}`}
                      />
                      {isInPlay && (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-[6px] bg-primary/50 blur-sm opacity-70 animate-pulse"
                          style={{ animationDelay: "0.4s" }}
                        />
                      )}
                      <div className="w-[90vw]  md:w-[700px] lg:w-[750px]  grid grid-cols-7">
                        <TeamInfo
                          team={fixture.teams.home}
                          orientation="home"
                          className="col-span-3"
                          nameClassName="text-xs md:text-sm font-medium"
                        />
                        <div className="col-span-1 flex  flex-col items-center justify-center   gap-1">
                          {hasStarted ? (
                            <div className="flex h-6 items-center justify-center gap-1.5 md:gap-2">
                              {hideScores ? (
                                <>
                                  <span className="text-base  font-bold md:text-base">
                                    –
                                  </span>
                                  <span className="h-6 w-[2px] bg-foreground/25" />
                                  <span className="text-base font-bold md:text-base">
                                    –
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="min-w-[1.5rem] text-center text-lg font-bold tabular-nums md:text-xl">
                                    {formatGoals(fixture.goals.home)}
                                  </span>
                                  <span className="h-6 w-[2px] bg-foreground/25" />
                                  <span className="min-w-[1.5rem] text-center text-lg font-bold tabular-nums md:text-xl">
                                    {formatGoals(fixture.goals.away)}
                                  </span>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="text-center">
                              <p className="text-md md:text-lg font-medium">
                                {kickoffTime}
                              </p>
                            </div>
                          )}
                          {statusInfo.type !== "Scheduled" && (
                            <p className="text-xs font-semibold uppercase tracking-wide">
                              {statusInfo.short}
                            </p>
                          )}
                        </div>
                        <TeamInfo
                          team={fixture.teams.away}
                          orientation="away"
                          className="col-span-3"
                          nameClassName="text-xs md:text-sm font-medium"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </FullPage>
      )}
    </div>
  );
}

export default function GamesClient() {
  return (
    <Suspense
      fallback={
        <FullPage center minusHeight={0}>
          <Loading />
        </FullPage>
      }
    >
      <FixturesContent />
    </Suspense>
  );
}
