"use client";

import { Fragment } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { VoteDialog } from "@/components/common/vote-today-popup";
import { LEAGUE_IDS } from "@/data/league-ids";
import { formatClockTime, formatWeekdayDate, toLocalDateParam } from "@/lib/format";
import { gamePath } from "@/lib/game-url";
import { shortTeamName } from "@/lib/team-name";
import { useFixturesNextLast } from "@/services/football-api/fixtures";
import HomeFailToLoad from "./home-fail-to-load";
import SectionHeading from "./section-heading";

const MATCHES = 5;
// The list is cached for an hour: ask for more, and leave out what has kicked off since
const POOL = 10;

function Crest({ src }: { src: string | null }) {
  if (!src) return null;
  return (
    <Image
      src={src}
      alt=""
      width={20}
      height={20}
      className="h-5 w-5 flex-shrink-0 object-contain"
    />
  );
}

/** The next kick-offs in the covered leagues, in the reader's time zone. */
export default function HomeNextMatches() {
  const t = useTranslations("home");
  const dt = useTranslations("discuss");
  const locale = useLocale();
  const { data, isLoading, error, refetch } = useFixturesNextLast(
    "next",
    POOL,
    LEAGUE_IDS,
  );
  const now = Date.now();
  const fixtures = (data?.response ?? [])
    .filter((item) => new Date(item.fixture.date).getTime() > now)
    .slice(0, MATCHES);

  return (
    <div>
      <SectionHeading title={t("nextMatches")} href="/games" />
      {isLoading ? (
        <div className="divide-y divide-border">
          {Array.from({ length: MATCHES + 1 }).map((_, index) => (
            <div key={index} className="flex h-11 items-center gap-3">
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      ) : error && !data ? (
        <HomeFailToLoad onRetry={() => refetch()} />
      ) : fixtures.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          {t("noUpcomingMatches")}
        </p>
      ) : (
        <ul>
          {fixtures.map((fixture, index) => {
            const { home, away } = fixture.teams;
            const day = toLocalDateParam(new Date(fixture.fixture.date));
            const previous = fixtures[index - 1];
            const newDay =
              !previous ||
              toLocalDateParam(new Date(previous.fixture.date)) !== day;
            return (
              <Fragment key={fixture.fixture.id}>
                {newDay && (
                  <li className="flex h-9 items-center text-xs font-medium text-muted-foreground">
                    {formatWeekdayDate(fixture.fixture.date, locale)}
                  </li>
                )}
                <li className="border-t border-border">
                  <Link
                    href={`${gamePath({ id: fixture.fixture.id, home: home.name, away: away.name })}?date=${day}`}
                    className="group flex min-h-11 items-center gap-3 py-2 text-sm"
                  >
                    <time
                      dateTime={fixture.fixture.date}
                      className="w-10 flex-shrink-0 tabular-nums text-muted-foreground"
                    >
                      {formatClockTime(fixture.fixture.date, locale)}
                    </time>
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-foreground group-hover:underline">
                      <span className="flex items-center gap-2">
                        <Crest src={home.logo} />
                        {shortTeamName(home.name)}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-normal text-muted-foreground">
                          {dt("vs")}
                        </span>
                        {shortTeamName(away.name)}
                        <Crest src={away.logo} />
                      </span>
                    </span>
                  </Link>
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}
      <VoteDialog>
        <button
          type="button"
          className="mt-4 h-11 w-full rounded-full bg-primary-solid px-5 text-sm font-bold text-white transition-colors hover:bg-primary-solid/90"
        >
          {t("predictMatches")}
        </button>
      </VoteDialog>
    </div>
  );
}
