import { zeroAddress } from "viem";
import { useConnection, useReadContract, useReadContracts } from "wagmi";
import { matchBetsAbi } from "@/generated/contracts";
import { MATCH_BETS, MatchStatus, type Match, type MatchBet } from "./matches";
import { useNow } from "./time";

const SCAN = 200n; // newest bets read per contract; older open ones have usually kicked off anyway
export const POLL = { refetchInterval: 20_000 } as const;

export function newest(count: bigint | undefined) {
  const ids: bigint[] = [];
  const n = count ?? 0n;
  for (let id = n; id > 0n && id > n - SCAN; id--) ids.push(id);
  return ids;
}

export const same = (a?: string, b?: string) => Boolean(a && b && a.toLowerCase() === b.toLowerCase());

/** Football bets anyone can still take. */
export function useOpenMatchBets(matches: (Match & { id: bigint })[]) {
  const now = useNow();
  const { address } = useConnection();
  const count = useReadContract({
    address: MATCH_BETS,
    abi: matchBetsAbi,
    functionName: "betCount",
    query: { enabled: Boolean(MATCH_BETS), ...POLL },
  });
  const ids = newest(count.data);
  const bets = useReadContracts({
    contracts: ids.map((id) => ({ address: MATCH_BETS, abi: matchBetsAbi, functionName: "getBet", args: [id] }) as const),
    query: { enabled: ids.length > 0, ...POLL },
  });
  const open = ids.flatMap((id, i) => {
    const b = bets.data?.[i]?.result as MatchBet | undefined;
    const m = b && matches.find((x) => x.id === b.matchId);
    if (!b || !m || b.status !== MatchStatus.Open || b.taker !== zeroAddress || m.kickoff <= now + 60) return [];
    return [{ id, bet: b, match: m, competition: m.competition, kickoff: m.kickoff, mine: same(b.creator, address) }];
  });
  return { open, isLoading: count.isLoading || bets.isLoading };
}
