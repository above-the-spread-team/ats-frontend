/**
 * API-Football sends display text in English only ("Yellow Card", "Midfielder", "Home").
 * These map the values with a known translation to a message key; callers show the original
 * text for anything else.
 */

const POSITION_KEYS: Record<string, string> = {
  Goalkeeper: "goalkeeper",
  Defender: "defender",
  Midfielder: "midfielder",
  Attacker: "attacker",
};

/** Key under `stats.squad.positions`. */
export function positionKey(position: string | null | undefined): string | null {
  return (position && POSITION_KEYS[position]) || null;
}

const EVENT_KEYS: Record<string, string> = {
  "normal goal": "goal",
  "own goal": "ownGoal",
  penalty: "penalty",
  "missed penalty": "missedPenalty",
  "yellow card": "yellowCard",
  "second yellow card": "secondYellow",
  "red card": "redCard",
  "goal confirmed": "goalConfirmed",
  "goal cancelled": "goalCancelled",
  "penalty confirmed": "penaltyConfirmed",
  "penalty cancelled": "penaltyCancelled",
};

/** Key under `games.events.details`. */
export function eventDetailKey(detail: string | null | undefined): string | null {
  const text = detail?.trim().toLowerCase();
  if (!text) return null;
  // "Substitution 1", "Substitution 2", …
  if (text.startsWith("substitution")) return "substitution";
  return EVENT_KEYS[text] ?? null;
}

const ODDS_KEYS: Record<string, string> = {
  Home: "home",
  Draw: "draw",
  Away: "away",
  "Home/Draw": "homeDraw",
  "Home/Away": "homeAway",
  "Draw/Away": "drawAway",
  Yes: "yes",
  No: "no",
};

/** Key under `games.odds.selections`. "Over 2.5" / "Home -1" keep the API's text. */
export function oddsSelectionKey(value: string | number): string | null {
  return ODDS_KEYS[String(value)] ?? null;
}
