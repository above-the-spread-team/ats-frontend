import { useQuery } from "@tanstack/react-query";
import type { FixturePlayersApiResponse } from "@/type/footballapi/fixture-players";
import {
  matchPollInterval,
  matchStaleTime,
  type FixtureStatusType,
} from "./polling";

async function fetchFixturePlayers(
  fixtureId: number,
): Promise<FixturePlayersApiResponse> {
  const params = new URLSearchParams({
    fixture: fixtureId.toString(),
  });

  const response = await fetch(`/api/fixture-players?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Failed to load fixture players (${response.status})`);
  }

  const data = (await response.json()) as FixturePlayersApiResponse;

  if (data.errors && data.errors.length > 0) {
    console.warn("Fixture Players API errors:", data.errors);
  }

  return data;
}

export function useFixturePlayers(
  fixtureId: number | null,
  statusType?: FixtureStatusType | null,
) {
  return useQuery({
    queryKey: ["fixture-players", fixtureId],
    queryFn: () => fetchFixturePlayers(fixtureId!),
    enabled: !!fixtureId,
    staleTime: matchStaleTime(statusType, 60 * 1000),
    // Shared policy (see polling.ts): live data only while the match is in play, and
    // nothing at all once it is over
    refetchInterval: matchPollInterval(statusType, "live"),
    // Keep previous data while refetching
    placeholderData: (previousData) => previousData,
    // Refetch on window focus for live matches only
    refetchOnWindowFocus: statusType === "In Play",
    // Don't refetch on mount if data is fresh
    refetchOnMount: false,
  });
}
