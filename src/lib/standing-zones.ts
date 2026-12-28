/** Colour of the stripe beside a league position, by what that position means. */
export const ZONES = {
  roundOf16: "bg-blue-600",
  knockoutPlayoff: "bg-sky-400",
  championsLeague: "bg-blue-600",
  europaLeague: "bg-orange-500",
  conferenceLeague: "bg-emerald-500",
  relegationPlayoff: "bg-rose-300",
  relegation: "bg-red-600",
} as const;

export type Zone = keyof typeof ZONES;

/**
 * What finishing in this place means, from the API's free-text `description`, e.g.
 * "Promotion - Champions League (League phase)", "Relegation Playoffs",
 * "Promotion - Champions League (Play Offs: 1/8-finals)" (inside the Champions League itself).
 */
export function getZone(description: string | null): Zone | null {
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
