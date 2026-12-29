import type { PredictionHistoryItem } from "@/type/fastapi/predictions";
import { toLocalDateParam } from "@/lib/format";

/** Last results in reading order: the newest one is last. `history` is newest first. */
export function recentForm(history: PredictionHistoryItem[], count = 10): boolean[] {
  return history
    .slice(0, count)
    .map((item) => item.is_correct)
    .reverse();
}

export interface LeagueAccuracy {
  name: string;
  logo: string | null;
  correct: number;
  total: number;
  /** 0–100 */
  accuracy: number;
}

/**
 * Accuracy per league, best first. Only the leagues predicted most are kept, so that one lucky
 * pick in a cup does not lead the list with 100%.
 */
export function leagueAccuracy(
  history: PredictionHistoryItem[],
  limit = 6,
): LeagueAccuracy[] {
  const leagues = new Map<string, LeagueAccuracy>();
  for (const item of history) {
    if (!item.league_name) continue;
    const league = leagues.get(item.league_name) ?? {
      name: item.league_name,
      logo: item.league_logo,
      correct: 0,
      total: 0,
      accuracy: 0,
    };
    league.total += 1;
    if (item.is_correct) league.correct += 1;
    league.accuracy = (league.correct / league.total) * 100;
    leagues.set(item.league_name, league);
  }
  return [...leagues.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
    .sort((a, b) => b.accuracy - a.accuracy || b.total - a.total);
}

/** Consecutive matches of the same local day, in the order given. */
export function groupByDay(
  history: PredictionHistoryItem[],
): { day: string; items: PredictionHistoryItem[] }[] {
  const days: { day: string; items: PredictionHistoryItem[] }[] = [];
  for (const item of history) {
    const day = toLocalDateParam(new Date(item.match_date));
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(item);
    else days.push({ day, items: [item] });
  }
  return days;
}
