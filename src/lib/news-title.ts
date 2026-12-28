import { resolveArticleType } from "@/services/fastapi/news";
import type { NewsResponse } from "@/type/fastapi/news";

/**
 * Titles are written for search engines and start or end with boilerplate:
 *   "Bundesliga Daily Report - 2026-12-27: Hoffenheim thrash Union Berlin 5-1"
 *   "Coventry vs Chelsea Preview, Prediction & Odds - Premier League"
 * In a list the league, the date and the article type are already on the card, and the
 * boilerplate used up the one or two lines a title gets: every row read "… Daily Report -
 * 2026-12-27: Hof…". Lists show the part that differs. The article page, its metadata, RSS
 * and structured data keep the full title.
 */

// "<league> daily report <date>:" in any language, i.e. everything up to an ISO or CJK date
// followed by a colon. The date is the anchor, so a headline with a colon of its own is safe.
const DAILY_REPORT_PREFIX =
  /^.{1,60}?\d{4}\s*[-/.年]\s*\d{1,2}\s*[-/.月]\s*\d{1,2}\s*日?\s*[:：]\s*(?=\S)/;

// From the word "preview" to the end. The English wording is fixed; the translated ones vary.
const PREVIEW_SUFFIXES = [
  /\s*[-–—:：,]?\s*Preview, Predictions?\b.*$/i,
  // Older articles: "Lyon vs Lens - Ligue 1 Preview", "皇家社會 vs 維戈塞爾塔 - 西甲前瞻"
  /\s+[-–—]\s+[^-–—]{2,40} Preview$/i,
  /\s*[-–—－]+\s*[^-–—－、,，]{1,24}(?:前瞻|預覽|预览)$/,
  /\s*[-–—－:：,，]?\s*(?:的)?(?:賽前|赛前)(?:預覽|预览|分析|前瞻|展望|預測|预测).*$/,
  /\s*(?:預覽|预览)[、,，].*$/,
  /\s*[-–—－:：,，]?\s*(?:的)?前瞻(?:[、,，].*)?$/,
  /\s*戦?\s*[-–—－:：、]?\s*(?:の)?(?:試合)?(?:プレビュー|展望).*$/,
];

/** Shorter than this and the cut went wrong — keep the original. */
const MIN_LENGTH = 5;

export function shortenNewsTitle(
  title: string,
  type: "general" | "match_preview" | "expert_perspective",
): string {
  let short = title;
  if (type === "general") {
    short = title.replace(DAILY_REPORT_PREFIX, "");
  } else if (type === "match_preview") {
    const pattern = PREVIEW_SUFFIXES.find((suffix) => suffix.test(title));
    if (pattern) short = title.replace(pattern, "");
  }
  short = short.trim();
  return short.length >= MIN_LENGTH ? short : title;
}

/** Title for cards and rows. Use `news.title` on the article page and in metadata. */
export function newsListTitle(news: NewsResponse): string {
  return shortenNewsTitle(news.title, resolveArticleType(news));
}
