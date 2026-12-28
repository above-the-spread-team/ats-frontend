export interface FixtureStatusMeta {
  short: string;
  long: string;
  type:
    | "Scheduled"
    | "In Play"
    | "Finished"
    | "Postponed"
    | "Cancelled"
    | "Abandoned"
    | "Not Played"
    | "Unknown";
  description: string;
}

export const FIXTURE_STATUS_MAP: Record<string, FixtureStatusMeta> = {
  TBD: {
    short: "TBD",
    long: "Time To Be Defined",
    type: "Scheduled",
    description: "Scheduled but the exact date and time are not yet confirmed.",
  },
  NS: {
    short: "NS",
    long: "Not Started",
    type: "Scheduled",
    description: "Match is scheduled and has not kicked off yet.",
  },
  PST: {
    short: "PST",
    long: "Postponed",
    type: "Postponed",
    description: "Fixture postponed to a later date; awaiting new schedule.",
  },
  "1H": {
    short: "1H",
    long: "First Half, Kick Off",
    type: "In Play",
    description: "First half currently in progress.",
  },
  HT: {
    short: "HT",
    long: "Halftime",
    type: "In Play",
    description: "Teams are at halftime.",
  },
  "2H": {
    short: "2H",
    long: "Second Half Started",
    type: "In Play",
    description: "Second half currently in progress.",
  },
  ET: {
    short: "ET",
    long: "Extra Time",
    type: "In Play",
    description: "Extra time is being played.",
  },
  BT: {
    short: "BT",
    long: "Break Time",
    type: "In Play",
    description: "Short break during extra time.",
  },
  P: {
    short: "P",
    long: "Penalty In Progress",
    type: "In Play",
    description: "Penalty shootout is currently underway.",
  },
  SUSP: {
    short: "SUSP",
    long: "Suspended",
    type: "In Play",
    description: "Suspended by referee; may resume or be rescheduled.",
  },
  INT: {
    short: "INT",
    long: "Interrupted",
    type: "In Play",
    description: "Temporarily interrupted; should resume shortly.",
  },
  LIVE: {
    short: "LIVE",
    long: "Live (No Phase Info)",
    type: "In Play",
    description:
      "Fixture is live, but detailed phase information is unavailable.",
  },
  FT: {
    short: "FT",
    long: "Finished",
    type: "Finished",
    description: "Match ended after regulation time.",
  },
  AET: {
    short: "AET",
    long: "Finished (Extra Time)",
    type: "Finished",
    description: "Match finished after extra time without penalties.",
  },
  PEN: {
    short: "PEN",
    long: "Finished (Penalties)",
    type: "Finished",
    description: "Match decided via penalty shootout.",
  },
  CANC: {
    short: "CANC",
    long: "Cancelled",
    type: "Cancelled",
    description: "Fixture cancelled and will not be played.",
  },
  ABD: {
    short: "ABD",
    long: "Abandoned",
    type: "Abandoned",
    description:
      "Match abandoned due to external factors (weather, safety, etc.). May or may not be rescheduled.",
  },
  AWD: {
    short: "AWD",
    long: "Technical Loss",
    type: "Not Played",
    description: "Match awarded to one team due to technical loss.",
  },
  WO: {
    short: "WO",
    long: "Walkover",
    type: "Not Played",
    description: "Victory by forfeit; opponent did not show or withdrew.",
  },
};

export function getFixtureStatus(shortCode: string): FixtureStatusMeta {
  return (
    FIXTURE_STATUS_MAP[shortCode] || {
      short: shortCode,
      long: shortCode,
      type: "Unknown",
      description: "Status information is currently unavailable.",
    }
  );
}

/** Fan vote UI is only allowed before kickoff (API-Football short status `NS`). */
export function isFixtureNotStartedStatus(
  statusShort: string | null | undefined,
): boolean {
  const code = statusShort?.trim().toUpperCase();
  if (!code) return false;
  return code === "NS";
}

/**
 * Whether a prediction can still be cast: the match has not started by status AND its
 * kick-off time is still ahead. The backend refreshes the status only every 20 minutes and
 * closes voting on the kick-off time as well, so offering the buttons after kick-off would
 * only produce "voting is closed" errors.
 */
export function isVotingOpen(
  statusShort: string | null | undefined,
  kickoff: string | number | Date | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!isFixtureNotStartedStatus(statusShort)) return false;
  if (kickoff == null) return true;
  const kickoffMs = new Date(kickoff).getTime();
  return Number.isNaN(kickoffMs) || kickoffMs > now;
}
