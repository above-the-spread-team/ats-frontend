import { englishTagName } from "@/data/league-theme";
import type { NewsResponse } from "@/type/fastapi/news";

const LEAD_LEAGUE = "Premier League";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** Rows beside the lead: never fewer than five (when there is enough to show), never more than seven. */
const MIN_SIDE = 5;
const MAX_SIDE = 7;
const MAX_PREVIEWS = 3;

/** Who comes first when not everything fits. A league that is not listed goes last. */
const LEAGUE_ORDER = [
  "UEFA Champions League",
  "Premier League",
  "La Liga",
  "Serie A",
  "Bundesliga",
  "Ligue 1",
  "UEFA Europa League",
  "UEFA Europa Conference League",
  "J League",
];

export interface FrontPageStory {
  news: NewsResponse;
  kind: "report" | "preview";
  /** The photo is already on the page, so this row goes without one. */
  repeatedPhoto: boolean;
}

function leagueOf(news: NewsResponse): string {
  const tag = news.tags?.find((item) => item.type === "league");
  return tag ? englishTagName(tag.name) : "";
}

function leagueRank(news: NewsResponse): number {
  const rank = LEAGUE_ORDER.indexOf(leagueOf(news));
  return rank === -1 ? LEAGUE_ORDER.length : rank;
}

const time = (value: string) => new Date(value).getTime();

/**
 * One article per league, then a second one per league, and so on, so that a busy league
 * cannot take every slot. Within a league the order of `news` is kept.
 */
function takeTurns(news: NewsResponse[]): NewsResponse[] {
  const seen = new Map<string, number>();
  return news
    .map((item) => {
      const round = seen.get(leagueOf(item)) ?? 0;
      seen.set(leagueOf(item), round + 1);
      return { item, round };
    })
    .sort((a, b) => a.round - b.round || leagueRank(a.item) - leagueRank(b.item))
    .map(({ item }) => item);
}

/** Previews of matches that have not kicked off, at most three, soonest kick-off first. */
function pickPreviews(previews: NewsResponse[], now: number): NewsResponse[] {
  const kickOff = (item: NewsResponse) => time(item.match_date ?? "");
  const upcoming = previews
    .filter((item) => kickOff(item) > now)
    .sort((a, b) => kickOff(a) - kickOff(b));
  return takeTurns(upcoming)
    .slice(0, MAX_PREVIEWS)
    .sort((a, b) => kickOff(a) - kickOff(b));
}

/**
 * Picks the big story and the list beside it. Both inputs are newest first.
 *
 * - The lead is a daily report, because it needs a photo and a preview only has two crests. The
 *   reports of a day are written league by league within minutes, the Premier League first, so
 *   "newest first" put it last. It leads as long as it belongs to the same day's batch.
 * - The list mixes both kinds, newest batch first. A plain "newest first" would not do: a
 *   Saturday has up to 23 previews and they would push every report off the page. So each
 *   league's report of the day has a slot, and up to three previews join them, from different
 *   leagues where possible. A preview leaves at kick-off and reports take the free slots.
 * - A report whose photo is already on the page goes to the end of the reports, without it: two
 *   leagues sometimes get the same picture.
 *
 * `now` must be the same on the server and in the first client render (use the query's
 * `dataUpdatedAt`), or the two lists differ and hydration fails.
 */
export function pickFrontPage(
  reports: NewsResponse[],
  previews: NewsResponse[],
  now: number,
): { lead: NewsResponse; side: FrontPageStory[] } | null {
  if (reports.length === 0) return null;

  const newest = time(reports[0].created_at);
  const lead =
    reports.find(
      (item) =>
        newest - time(item.created_at) < ONE_DAY_MS &&
        leagueOf(item) === LEAD_LEAGUE,
    ) ?? reports[0];

  const upcoming = pickPreviews(previews, now);

  // Today's reports first, then the latest from leagues that had none today, then the rest
  const isToday = (item: NewsResponse) =>
    newest - time(item.created_at) < ONE_DAY_MS / 2;
  const others = reports.filter((item) => item.id !== lead.id);
  const today = takeTurns(others.filter(isToday));
  const covered = new Set([lead, ...today].map(leagueOf));
  const older = takeTurns(others.filter((item) => !isToday(item)));
  const candidates = [
    ...today,
    ...older.filter((item) => !covered.has(leagueOf(item))),
    ...older.filter((item) => covered.has(leagueOf(item))),
  ];
  const slots = Math.min(
    Math.max(today.length, MIN_SIDE - upcoming.length),
    MAX_SIDE - upcoming.length,
  );
  const chosen = candidates.slice(0, slots);

  const photos = new Set([lead.image_url]);
  const fresh: FrontPageStory[] = [];
  const repeats: FrontPageStory[] = [];
  for (const news of chosen) {
    if (photos.has(news.image_url)) {
      repeats.push({ news, kind: "report", repeatedPhoto: true });
    } else {
      photos.add(news.image_url);
      fresh.push({ news, kind: "report", repeatedPhoto: false });
    }
  }
  // Yesterday's report stays below today's, photo or not
  const reportRows = [...fresh, ...repeats].sort(
    (a, b) => Number(isToday(b.news)) - Number(isToday(a.news)),
  );
  const previewRows = upcoming.map(
    (news): FrontPageStory => ({ news, kind: "preview", repeatedPhoto: false }),
  );

  const previewsAreNewer =
    upcoming.length > 0 &&
    Math.max(...upcoming.map((item) => time(item.created_at))) > newest;
  return {
    lead,
    side: previewsAreNewer
      ? [...previewRows, ...reportRows]
      : [...reportRows, ...previewRows],
  };
}
