import { useQuery } from "@tanstack/react-query";
import type { LineupsApiResponse } from "@/type/footballapi/lineups";
import {
  matchPollInterval,
  matchStaleTime,
  type FixtureStatusType,
} from "./polling";

async function fetchFixtureLineups(
  fixtureId: number
): Promise<LineupsApiResponse> {
  const params = new URLSearchParams({
    fixture: fixtureId.toString(),
  });

  const response = await fetch(`/api/lineups?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Failed to load fixture lineups (${response.status})`);
  }

  const data = (await response.json()) as LineupsApiResponse;

  if (data.errors && data.errors.length > 0) {
    console.warn("Fixture Lineups API errors:", data.errors);
  }

  return data;
}

export function useFixtureLineups(
  fixtureId: number | null,
  statusType?: FixtureStatusType | null
) {
  return useQuery({
    queryKey: ["fixture-lineups", fixtureId],
    queryFn: () => fetchFixtureLineups(fixtureId!),
    enabled: !!fixtureId,
    staleTime: matchStaleTime(statusType, 5 * 60 * 1000),
    // Shared policy (see polling.ts): live data only while the match is in play, and
    // nothing at all once it is over
    refetchInterval: matchPollInterval(statusType, "lineups"),
    // Keep previous data while refetching
    placeholderData: (previousData) => previousData,
    // Refetch on window focus for live matches only
    refetchOnWindowFocus: statusType === "In Play",
    // Don't refetch on mount if data is fresh
    refetchOnMount: false,
  });
}
