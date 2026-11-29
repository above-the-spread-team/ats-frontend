import { useQuery } from "@tanstack/react-query";
import type { FixtureStatisticsApiResponse } from "@/type/footballapi/fixture-statistics";
import {
  matchPollInterval,
  matchStaleTime,
  type FixtureStatusType,
} from "./polling";

async function fetchFixtureStatistics(
  fixtureId: number,
): Promise<FixtureStatisticsApiResponse> {
  const params = new URLSearchParams({
    fixture: fixtureId.toString(),
  });

  const response = await fetch(`/api/fixture-statistics?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Failed to load fixture statistics (${response.status})`);
  }

  const data = (await response.json()) as FixtureStatisticsApiResponse;

  if (data.errors && data.errors.length > 0) {
    console.warn("Fixture Statistics API errors:", data.errors);
  }

  return data;
}

export function useFixtureStatistics(
  fixtureId: number | null,
  statusType?: FixtureStatusType | null,
) {
  return useQuery({
    queryKey: ["fixture-statistics", fixtureId],
    queryFn: () => fetchFixtureStatistics(fixtureId!),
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
