/**
 * One polling policy for everything on a match page.
 *
 * The four match-detail hooks each carried a copy of the same if/else ladder, and every copy
 * kept polling finished matches forever (every 5 minutes) for data that can no longer change.
 */

export type FixtureStatusType =
  | "Scheduled"
  | "In Play"
  | "Finished"
  | "Postponed"
  | "Cancelled"
  | "Abandoned"
  | "Not Played"
  | "Unknown";

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** What kind of data is being polled — they change at different moments of a match. */
export type MatchDataKind =
  /** events, statistics, player ratings: only move while the ball is rolling */
  | "live"
  /** line-ups: published shortly before kick-off, fixed afterwards */
  | "lineups";

/**
 * Milliseconds between refetches, or `false` when refetching cannot bring anything new.
 * The status itself comes from `useFixture`, which keeps polling, so a hook switches back
 * on by itself when a scheduled match kicks off.
 */
export function matchPollInterval(
  statusType: FixtureStatusType | null | undefined,
  kind: MatchDataKind,
): number | false {
  switch (statusType) {
    case "In Play":
      return kind === "lineups" ? 10 * MINUTE : MINUTE;
    case "Scheduled":
      // Nothing happens before kick-off except line-ups being announced
      return kind === "lineups" ? 5 * MINUTE : false;
    case "Finished":
    case "Postponed":
    case "Cancelled":
    case "Abandoned":
    case "Not Played":
      return false;
    default:
      // Status not known yet (fixture still loading)
      return 2 * MINUTE;
  }
}

/** Finished matches are final: no reason to consider their data stale for a long while. */
export function matchStaleTime(
  statusType: FixtureStatusType | null | undefined,
  whileActive: number,
): number {
  return statusType === "Finished" ? 60 * MINUTE : whileActive;
}

/**
 * How often to re-request the fixture itself (score, status, minute).
 * `kickoff` lets a scheduled match speed up around its start, so the page flips to "live"
 * within a minute instead of at the next 10-minute tick.
 */
export function fixturePollInterval(
  statusType: FixtureStatusType | null | undefined,
  kickoff?: string | number | Date | null,
  now: number = Date.now(),
): number | false {
  switch (statusType) {
    case "In Play":
      return MINUTE;
    case "Finished":
    case "Cancelled":
    case "Abandoned":
    case "Not Played":
      return false;
    case "Scheduled": {
      const kickoffMs = kickoff != null ? new Date(kickoff).getTime() : NaN;
      if (!Number.isNaN(kickoffMs) && kickoffMs - now < 15 * MINUTE) return MINUTE;
      return 10 * MINUTE;
    }
    case "Postponed":
      return 30 * MINUTE;
    default:
      return MINUTE;
  }
}
