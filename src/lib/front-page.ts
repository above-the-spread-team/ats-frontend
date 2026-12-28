import { englishTagName } from "@/data/league-theme";
import type { NewsResponse } from "@/type/fastapi/news";

const LEAD_LEAGUE = "Premier League";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Picks the big story and the list beside it from the newest reports (newest first).
 *
 * The reports of a day are written league by league within minutes, the Premier League first,
 * so "newest first" put it last. It leads as long as it belongs to the same day's batch.
 * A report whose photo is already on the page goes to the end of the list, and its photo is
 * left out (`repeatedPhoto`): two leagues sometimes get the same picture.
 */
export function pickFrontPage(news: NewsResponse[], sideCount: number) {
  if (news.length === 0) return null;

  const newest = new Date(news[0].created_at).getTime();
  const lead =
    news.find(
      (item) =>
        newest - new Date(item.created_at).getTime() < ONE_DAY_MS &&
        item.tags?.some((tag) => englishTagName(tag.name) === LEAD_LEAGUE),
    ) ?? news[0];

  const photos = new Set([lead.image_url]);
  const fresh: { news: NewsResponse; repeatedPhoto: boolean }[] = [];
  const repeats: typeof fresh = [];
  for (const item of news) {
    if (item.id === lead.id) continue;
    if (photos.has(item.image_url)) {
      repeats.push({ news: item, repeatedPhoto: true });
    } else {
      photos.add(item.image_url);
      fresh.push({ news: item, repeatedPhoto: false });
    }
  }

  // Yesterday's report must not push out one of today's because of its photo
  const day = (item: { news: NewsResponse }) =>
    newest - new Date(item.news.created_at).getTime() < ONE_DAY_MS / 2 ? 0 : 1;
  const side = [...fresh, ...repeats]
    .sort((a, b) => day(a) - day(b))
    .slice(0, sideCount);

  return { lead, side };
}
