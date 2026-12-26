"use client";

import { useState } from "react";
import { erc20Abi, type Address, type Hash } from "viem";
import { readContract } from "wagmi/actions";
import { useAttributedWrite } from "./attribution";
import { DEPLOYMENT } from "./bets";
import { confirm } from "./tx";
import { ensureChain, wagmiConfig } from "./wagmi";
import type { Dictionary } from "@/i18n";

/** What the pressed button shows: getting ready, waiting for the wallet, for the network, or the outcome. */
export type Phase = { kind: "prep" | "wallet" | "chain" | "done" | "failed"; label: string };

const SHOW_DONE_MS = 900;
const SHOW_FAILED_MS = 1400;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Write = ReturnType<typeof useAttributedWrite>["mutateAsync"];

/**
 * Plain-language message for a failed wallet action. Unknown failures keep a short raw reason in
 * brackets, so testers can report what the wallet actually said.
 */
export function errorText(e: unknown, t: Dictionary) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/rejected|denied|cancel/i.test(msg)) return t.app.cancelled;
  if (/insufficient funds|exceeds the balance|gas required exceeds/i.test(msg)) return t.app.noGas;
  // The wallet dropped this site (e.g. after switching testnet mode) while the page still shows it connected.
  if (/not been authorized|unauthorized|4100|not connected|disconnected|no account|ConnectorAccountNotFound/i.test(msg)) return t.app.walletLost;
  if (/chain ?mismatch|does not match the target chain|unrecognized chain|switch.{0,20}chain|chain ?id/i.test(msg)) return t.app.wrongChain;
  const reason = msg.split("\n")[0].slice(0, 120);
  return reason ? `${t.app.failed} (${reason})` : t.app.failed;
}

/**
 * Runs one user action (one or more transactions) with a busy label per step, error text and the
 * last transaction hash. `step` signs, waits for the block and throws if it reverted. `run` returns
 * once the button has shown the outcome; `hold` = false skips that wait after a success.
 */
export function useSend(t: Dictionary) {
  const write = useAttributedWrite();
  const [busy, setBusy] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hash, setHash] = useState<Hash | null>(null);

  async function run(
    action: (step: (label: string, tx: (w: Write) => Promise<Hash>) => Promise<Hash>) => Promise<void>,
    hold = true,
  ) {
    setError(null);
    setHash(null);
    setBusy(t.motion.prep);
    setPhase({ kind: "prep", label: t.motion.prep });
    try {
      await ensureChain();
      await action(async (label, tx) => {
        setBusy(label);
        setPhase({ kind: "wallet", label: t.motion.wallet });
        const sent = await tx(write.mutateAsync);
        setPhase({ kind: "chain", label });
        const h = await confirm(sent);
        setHash(h);
        return h;
      });
      if (hold) {
        setPhase({ kind: "done", label: t.motion.done });
        await sleep(SHOW_DONE_MS);
      }
      return true;
    } catch (e) {
      const text = errorText(e, t);
      setError(text);
      setPhase({ kind: "failed", label: text === t.app.cancelled ? t.motion.cancelled : t.motion.failed });
      await sleep(SHOW_FAILED_MS);
      return false;
    } finally {
      setBusy(null);
      setPhase(null);
    }
  }

  return { run, busy, phase, error, hash };
}

/** Approves `spender` (one of our contracts) for `amount` test dollars unless the allowance already covers it. */
export async function ensureAllowance(
  step: (label: string, tx: (w: Write) => Promise<Hash>) => Promise<Hash>,
  owner: Address,
  spender: Address,
  amount: bigint,
  label: string,
) {
  if (!DEPLOYMENT) throw new Error("not deployed");
  const { token } = DEPLOYMENT;
  const allowance = await readContract(wagmiConfig, {
    address: token,
    abi: erc20Abi,
    functionName: "allowance",
    args: [owner, spender],
  });
  if (allowance >= amount) return;
  await step(label, (w) => w({ address: token, abi: erc20Abi, functionName: "approve", args: [spender, amount] }));
}
