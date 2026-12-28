export { LEAGUE_IDS } from "@/config/season-config";

const J1_LEAGUE_ID = 98;

/**
 * Season as readers write it: "2026/27".
 *
 * API-Football names a season by the year it starts — except J1, which played calendar years up
 * to the short 2026 season and is named by the year it *ends* since moving to an autumn start
 * (season 2027 = August 2026 – June 2027).
 */
export function formatSeason(
  leagueId: number | string | null | undefined,
  season: number,
): string {
  const span = (start: number) =>
    `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
  if (Number(leagueId) === J1_LEAGUE_ID) {
    return season >= 2027 ? span(season - 1) : `${season}`;
  }
  return span(season);
}
