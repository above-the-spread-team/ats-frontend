/**
 * Short names for places where the full one gets cut off ("Manchester U…" says nothing about
 * which club it is). Keys are API-Football names; everything else is shown as it is.
 */
const SHORT_NAMES: Record<string, string> = {
  "Manchester United": "Man United",
  "Manchester City": "Man City",
  "Nottingham Forest": "Forest",
  "Paris Saint Germain": "PSG",
  "Borussia Dortmund": "Dortmund",
  "Borussia Mönchengladbach": "Gladbach",
  "Bayer Leverkusen": "Leverkusen",
  "Bayern München": "Bayern",
  "Eintracht Frankfurt": "Frankfurt",
  "1899 Hoffenheim": "Hoffenheim",
  "Atletico Madrid": "Atlético",
  "Athletic Club": "Athletic",
  "Sheffield Utd": "Sheff Utd",
};

export function shortTeamName(name: string): string {
  return SHORT_NAMES[name] ?? name;
}
