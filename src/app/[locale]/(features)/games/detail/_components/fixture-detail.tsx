"use client";

import Image from "next/image";
import type { FixtureResponseItem } from "@/type/footballapi/fixture";
import { getFixtureStatus } from "@/data/fixture-status";
import TeamInfo from "../../_components/team";
import { useUserTimezone } from "@/hooks/use-user-timezone";
import { useLocale, useTranslations } from "next-intl";
import { toIntlLocale } from "@/lib/intl-locale";

function formatGoals(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "–";
  }
  return value.toString();
}

// timeZone is explicit so the server render (UTC until the browser zone resolves)
// and the first client render agree — the header is now part of the SSR output.
function formatDate(
  dateString: string,
  timezone: string,
  dateLocale: string,
): string {
  const date = new Date(dateString);
  return date.toLocaleDateString(dateLocale, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: timezone,
  });
}

function formatTime(
  dateString: string,
  timezone: string,
  dateLocale: string,
): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString(dateLocale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone,
  });
}

interface FixtureDetailProps {
  fixture: FixtureResponseItem;
}

export default function FixtureDetail({ fixture }: FixtureDetailProps) {
  const t = useTranslations("games");
  const locale = useLocale();
  const dateLocale = toIntlLocale(locale);
  const statusInfo = getFixtureStatus(fixture.fixture.status.short);
  const isInPlay = statusInfo.type === "In Play";
  const isFinished = statusInfo.type === "Finished";
  const hasStarted = isInPlay || isFinished;

  const userTimezone = useUserTimezone() ?? "UTC";

  return (
    <div className="space-y-0 flex flex-col items-center justify-center gap-1 md:gap-2">
      <div className="space-y-1 mb-1 -mt-2 md:-mt-4">
        {/* League Header */}
        {fixture.league && (
          <div className="flex items-start justify-center gap-3">
            {fixture.league.logo && (
              <Image
                src={fixture.league.logo}
                alt={fixture.league.name}
                width={20}
                height={20}
                className="crest-on-dark h-6 w-6 object-contain"
              />
            )}
            <h2 className="text-base md:text-lg font-bold text-white">
              {fixture.league.name}
            </h2>
          </div>
        )}

        {/* Match Date & Time */}
        <div className="text-center  space-y-1">
          <p className="text-xs md:text-sm text-gray-300">
            {formatDate(fixture.fixture.date, userTimezone, dateLocale)}
          </p>
          {!hasStarted && (
            <p className="text-base md:text-lg font-semibold text-white">
              {formatTime(fixture.fixture.date, userTimezone, dateLocale)}
            </p>
          )}
        </div>
      </div>

      {/* Teams & Score */}
      <div className="w-full max-w-2xl grid grid-cols-7 gap-4 mb-4">
        <TeamInfo
          isDetail={true}
          team={fixture.teams.home}
          orientation="home"
          className="col-span-3 md:gap-4"
          nameClassName="text-xs md:text-sm lg:text-base font-semibold text-white"
          logoClassName="crest-on-dark w-10 h-10 md:w-12 md:h-12 object-contain"
        />
        <div className="col-span-1 flex flex-col items-center justify-center gap-2">
          {hasStarted ? (
            <div className="flex items-center justify-center gap-3">
              <span className="text-2xl md:text-3xl font-bold text-white">
                {formatGoals(fixture.goals.home)}
              </span>
              <span className="h-8 w-[2px] bg-white/40" />
              <span className="text-2xl md:text-3xl font-bold text-white">
                {formatGoals(fixture.goals.away)}
              </span>
            </div>
          ) : (
            <div className="text-center">
              <p className="text-base md:text-lg font-medium text-white">VS</p>
            </div>
          )}
          {statusInfo.type !== "Scheduled" && (
            <p className="text-xs font-semibold uppercase tracking-wide text-white">
              {statusInfo.short}
            </p>
          )}
        </div>
        <TeamInfo
          isDetail={true}
          team={fixture.teams.away}
          orientation="away"
          className="col-span-3  md:gap-4"
          nameClassName="text-xs md:text-sm lg:text-base font-semibold text-white"
          logoClassName="crest-on-dark w-10 h-10 md:w-12 md:h-12 object-contain"
        />
      </div>
      {statusInfo.type === "In Play" && (
        <div className="flex flex-col -mt-8 md:-mt-4 items-center justify-center gap-0">
          <p className="text-base md:text-lg font-semibold uppercase tracking-wide text-white">
            {fixture.fixture.status.elapsed}&apos;
          </p>
          <div className="relative w-10 h-[2.5px] overflow-hidden">
            <div className="absolute inset-0 bg-white/30"></div>
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent  animate-shimmer"></div>
          </div>
        </div>
      )}

      {/* Score Breakdown */}
      {hasStarted && (
        <div className=" flex items-center justify-center gap-4 pt-2">
          {fixture.score.halftime.home !== null &&
            fixture.fixture.status.elapsed &&
            fixture.fixture.status.elapsed >= 45 && (
              <div className="text-center">
                <p className="text-xs text-gray-300 mb-1">
                  {t("detail.halftime")}
                </p>
                <p className="text-sm font-semibold text-white">
                  {formatGoals(fixture.score.halftime.home)} -{" "}
                  {formatGoals(fixture.score.halftime.away)}
                </p>
              </div>
            )}
          {fixture.score.fulltime.home !== null &&
            (fixture.score.fulltime.home !== fixture.goals.home ||
              fixture.score.fulltime.away !== fixture.goals.away) && (
              <div className="text-center">
                <p className="text-xs text-gray-300 mb-1">
                  {t("detail.fulltime")}
                </p>
                <p className="text-sm font-semibold text-white">
                  {formatGoals(fixture.score.fulltime.home)} -{" "}
                  {formatGoals(fixture.score.fulltime.away)}
                </p>
              </div>
            )}
          {fixture.score.extratime.home !== null && (
            <div className="text-center">
              <p className="text-xs text-gray-300 mb-1">
                {t("detail.extraTime")}
              </p>
              <p className="text-sm font-semibold text-white">
                {formatGoals(fixture.score.extratime.home)} -{" "}
                {formatGoals(fixture.score.extratime.away)}
              </p>
            </div>
          )}
          {fixture.score.penalty.home !== null && (
            <div className="text-center">
              <p className="text-xs text-gray-300 mb-1">
                {t("detail.penalties")}
              </p>
              <p className="text-sm font-semibold text-white">
                {formatGoals(fixture.score.penalty.home)} -{" "}
                {formatGoals(fixture.score.penalty.away)}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
