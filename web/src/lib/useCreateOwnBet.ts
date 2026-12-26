import { useRouter } from "next/navigation";
import { parseEventLogs, zeroAddress, type Address } from "viem";
import { useConnection } from "wagmi";
import { getTransactionReceipt } from "wagmi/actions";
import { betEscrowAbi } from "@/generated/contracts";
import { DEPLOYMENT } from "./bets";
import { ensureAllowance, useSend } from "./useSend";
import { wagmiConfig } from "./wagmi";
import { useT } from "@/i18n/client";

export type OwnBetInput = { claim: string; stake: bigint; joinBy: number; decideBy: number; opponent?: Address; arbiter?: Address };

/** Puts a bet in free words on chain (approval first if needed) and opens its page with the share link. */
export function useCreateOwnBet() {
  const { t, path } = useT();
  const c = t.app.create;
  const router = useRouter();
  const { address } = useConnection();
  const send = useSend(t);

  async function create({ claim, stake, joinBy, decideBy, opponent, arbiter }: OwnBetInput) {
    if (!address || !DEPLOYMENT) return false;
    const { escrow } = DEPLOYMENT;
    let id: bigint | undefined;
    const ok = await send.run(async (step) => {
      await ensureAllowance(step, address, escrow, stake, c.approving);
      const hash = await step(c.creating, (write) =>
        write({
          address: escrow,
          abi: betEscrowAbi,
          functionName: "create",
          args: [claim, opponent ?? zeroAddress, arbiter ?? zeroAddress, stake, joinBy, decideBy],
        }),
      );
      const receipt = await getTransactionReceipt(wagmiConfig, { hash });
      id = parseEventLogs({ abi: betEscrowAbi, logs: receipt.logs, eventName: "BetCreated" })[0]?.args.id;
    });
    if (ok && id !== undefined) router.push(path(`/bet?id=${id}&new=1`));
    return ok;
  }

  return { create, busy: send.busy, phase: send.phase, error: send.error };
}
