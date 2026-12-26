import { useRouter } from "next/navigation";
import { parseEventLogs, zeroAddress, type Address } from "viem";
import { useConnection } from "wagmi";
import { getTransactionReceipt } from "wagmi/actions";
import { matchBetsAbi } from "@/generated/contracts";
import { MATCH_BETS, type PickValue } from "./matches";
import { ensureAllowance, useSend } from "./useSend";
import { wagmiConfig } from "./wagmi";
import { useT } from "@/i18n/client";

/** Puts a football bet on chain (approval first if needed) and opens its page with the share link. */
export function useCreateMatchBet() {
  const { t, path } = useT();
  const c = t.app.create;
  const router = useRouter();
  const { address } = useConnection();
  const send = useSend(t);

  async function create(matchId: bigint, pick: PickValue, stake: bigint, quote: number, opponent?: Address) {
    if (!address || !MATCH_BETS) return false;
    const contract = MATCH_BETS;
    let id: bigint | undefined;
    const ok = await send.run(async (step) => {
      await ensureAllowance(step, address, contract, stake, c.approving);
      const hash = await step(c.creating, (write) =>
        write({
          address: contract,
          abi: matchBetsAbi,
          functionName: "create",
          args: [matchId, pick, stake, quote, opponent ?? zeroAddress],
        }),
      );
      const receipt = await getTransactionReceipt(wagmiConfig, { hash });
      id = parseEventLogs({ abi: matchBetsAbi, logs: receipt.logs, eventName: "BetCreated" })[0]?.args.id;
    });
    if (ok && id !== undefined) router.push(path(`/match-bet?id=${id}&new=1`));
    return ok;
  }

  return { create, busy: send.busy, phase: send.phase, error: send.error };
}
