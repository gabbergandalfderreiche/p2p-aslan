"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useConnection, useSignMessage } from "wagmi";
import { createSiweMessage } from "viem/siwe";
import { BETTING_MS, LOGIN_STATEMENT, timeline, type CrashNotice, type DenState } from "@/lib/den/shared";
import { activeChain } from "@/lib/network";
import { ensureChain } from "@/lib/wagmi";
import { ClockTuner, type Clock } from "./live";

export type Account = {
  address: string | null;
  balance: number;
  stats: { wagered: number; won: number; rounds: number; wins: number; best: number };
  history: { round: number; stake: number; cashout: number | null; crash: number; profit: number }[];
};

export async function denApi<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/den/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({ error: "server" }))) as T & { error?: string };
  if (!res.ok || data.error) throw new Error(data.error ?? "server");
  return data;
}

// Animation clock: ticks about 20 times per second while the page is visible.
function subscribeFrame(cb: () => void) {
  const id = setInterval(cb, 50);
  return () => clearInterval(id);
}
const frameNow = () => Math.floor(Date.now() / 50) * 50;
export const useFrameClock = () => useSyncExternalStore(subscribeFrame, frameNow, () => 0);

/** The game account shared by Löwensprung and the Orakel: login by signature, balance, stats. */
export function useDenAccount() {
  const { address, status } = useConnection();
  const { signMessageAsync } = useSignMessage();
  const [me, setMe] = useState<Account | null>(null);
  const [signing, setSigning] = useState(false);
  const [autoError, setAutoError] = useState<unknown>(null);

  const refreshMe = useCallback(async () => {
    try {
      setMe(await denApi<Account>("me"));
    } catch {
      setMe(null);
    }
  }, []);

  // Re-read the account when the wallet changes (log in / switch / log out).
  useEffect(() => {
    const id = setTimeout(() => void refreshMe(), 0);
    return () => clearTimeout(id);
  }, [address, refreshMe]);

  const loggedIn = Boolean(me?.address && address && me.address.toLowerCase() === address.toLowerCase());

  async function login() {
    if (!address) return;
    setSigning(true);
    setAutoError(null);
    try {
      await signIn(address);
    } finally {
      setSigning(false);
    }
  }

  async function signIn(address: `0x${string}`) {
    // Phantom refuses to sign while the site sits on a chain it cannot use (e.g. Base mainnet in testnet mode).
    await ensureChain();
    const { nonce } = await denApi<{ nonce: string }>("nonce");
    const message = createSiweMessage({
      domain: window.location.host,
      uri: window.location.origin,
      address,
      statement: LOGIN_STATEMENT,
      version: "1",
      chainId: activeChain.id,
      nonce,
      issuedAt: new Date(),
    });
    const signature = await signMessageAsync({ message });
    await denApi("login", { message, signature });
    await refreshMe();
  }

  // Connecting and signing in is one step for the player: right after they connect a wallet here
  // (not when the page reconnects on load), ask for the signature unless a session already exists.
  const lastStatus = useRef(status);
  useEffect(() => {
    const was = lastStatus.current;
    lastStatus.current = status;
    if (was !== "connecting" || status !== "connected" || !address) return;
    let stop = false;
    void (async () => {
      const current = await denApi<Account>("me").catch(() => null);
      if (stop) return;
      if (current?.address?.toLowerCase() === address.toLowerCase()) {
        setMe(current);
        return;
      }
      try {
        await login();
      } catch (e) {
        setAutoError(e);
      }
    })();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on the connect transition only
  }, [status, address]);

  return { address, me, setMe, loggedIn, login, refreshMe, signing, autoError };
}

const START: Clock = { offset: 0, delay: 0 };

/** Live round state, the player's game account and the actions on it. */
export function useDen() {
  const account = useDenAccount();
  const { me, loggedIn, login, refreshMe } = account;
  const [game, setGame] = useState<DenState | null>(null);
  const [clock, setClock] = useState<Clock>(START);
  const tuner = useRef(new ClockTuner());
  const pollNow = useRef<() => void>(() => {});
  const round = game?.round ?? 0;
  const startAt = game?.startAt ?? 0;

  // Bets, countdown and history come from a slow poll. It rests while the tab is hidden.
  useEffect(() => {
    let stop = false;
    let run = 0; // a newer poll makes the answer of an older one worthless
    let last = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      clearTimeout(timer);
      if (stop || document.hidden) return;
      const mine = ++run;
      let wait = 2000;
      try {
        const sent = Date.now();
        const s = await denApi<DenState>("state");
        const received = Date.now();
        if (stop || mine !== run) return;
        tuner.current.answer(sent, received, s);
        if (s.round !== last) {
          // A new round started: the previous one is settled, so balances and history changed. Only
          // now may the clock be corrected, in mid-flight the number would jump.
          last = s.round;
          setClock(tuner.current.read());
          void refreshMe();
        }
        // The crash notice can overtake a poll that left before the crash.
        setGame((g) => (g && g.round === s.round && g.crash !== null && s.crash === null ? { ...s, phase: "crashed", crash: g.crash, seed: g.seed } : s));
        wait = s.phase === "flying" ? 1200 : 1000;
        if (s.crash !== null) wait = Math.min(wait, Math.max(0, s.startAt + timeline(s.crash).end - s.serverSent) + 30);
      } catch {
        if (stop || mine !== run) return;
      }
      timer = setTimeout(poll, wait);
    };
    const onVisible = () => {
      if (document.hidden) return;
      setGame(null); // what we knew is out of date
      last = 0;
      void poll();
    };
    pollNow.current = () => void poll();
    void poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshMe]);

  // One request per round stays open until the lion falls; the server answers in that very moment.
  useEffect(() => {
    if (!round) return;
    let stop = false;
    const { offset } = tuner.current.read();
    const ask = async () => {
      while (!stop && !document.hidden) {
        const asked = Date.now() + offset;
        try {
          const n = await denApi<CrashNotice>(`crash?round=${round}`);
          if (stop || n.round !== round) return;
          const { crash, seed } = n;
          if (crash === null) continue;
          const crashAt = startAt + timeline(crash).crashAt;
          if (asked < crashAt - 500) tuner.current.notice(Date.now() + offset - crashAt);
          setGame((g) => (g?.round === round ? { ...g, phase: "crashed", crash, seed } : g));
          timer = setTimeout(() => pollNow.current(), Math.max(0, startAt + timeline(crash).end - (Date.now() + offset)) + 30);
          return;
        } catch {
          await new Promise((r) => setTimeout(r, 500));
        }
      }
    };
    let timer = setTimeout(() => void ask(), Math.max(0, startAt + BETTING_MS - 1000 - (Date.now() + offset)));
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [round, startAt]);

  const act = async <T,>(path: string, body: unknown) => {
    const res = await denApi<T>(path, body);
    void refreshMe();
    return res;
  };

  return {
    account,
    game,
    clock,
    me,
    loggedIn,
    login,
    refreshMe,
    bet: async (stake: number, auto: number | null) => {
      const res = await act<{ round: number }>("bet", { stake, auto });
      pollNow.current();
      return res;
    },
    cashOut: async () => {
      const res = await act<{ at: number; payout: number }>("cashout", {});
      const mine = account.address?.toLowerCase();
      setGame((g) => g && { ...g, bets: g.bets.map((b) => (b.player.toLowerCase() === mine ? { ...b, cashout: res.at } : b)) });
      return res;
    },
    deposit: (hash: string) => act<{ balance: number }>("deposit", { hash }),
    withdraw: (amount: number) => act<{ hash: string }>("withdraw", { amount }),
    logout: () => act("logout", {}),
  };
}
