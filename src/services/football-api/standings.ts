import { useQuery } from "@tanstack/react-query";
import type { StandingsApiResponse } from "@/type/footballapi/standing";

async function fetchStandings(
  leagueId: number,
  season: number,
): Promise<StandingsApiResponse> {
  const response = await fetch(
    `/api/standings?league=${leagueId}&season=${season}`,
  );
  if (!response.ok) {
    throw new Error(`Failed to load standings (${response.status})`);
  }
  return (await response.json()) as StandingsApiResponse;
}

/** League table. The route behind it refreshes every 30 minutes. */
export function useStandings(leagueId: number, season: number) {
  return useQuery({
    queryKey: ["standings", leagueId, season],
    queryFn: () => fetchStandings(leagueId, season),
    staleTime: 10 * 60 * 1000,
  });
}
