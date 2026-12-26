"use client";

import { useState } from "react";
import { isAddress, type Address } from "viem";
import { useConnection } from "wagmi";
import { TxStatus } from "@/components/AppFrame";
import { useBetaConfirm } from "@/components/BetaGate";
import { useConnectModal } from "@/components/ConnectModal";
import { ActionButton } from "@/components/motion/ActionButton";
import { Pill } from "@/components/motion/Pill";
import { StarterKit } from "@/components/StarterKit";
import { fmtUsd, parseUsd, TOKEN_SYMBOL, useTokenBalance } from "@/lib/bets";
import type { Listed } from "@/lib/assistant";
import { fmtQuote, freePicks, MAX_QUOTE, MIN_QUOTE, parseQuote, Pick, PICK_SIGN, takerStakeFor, type PickValue } from "@/lib/matches";
import { fairQuote, judgeOffer, type Model } from "@/lib/model";
import { fmtDate } from "@/lib/time";
import { refetchSoon } from "@/lib/tx";
import { useCreateMatchBet } from "@/lib/useCreateMatchBet";
import { useStarterKit } from "@/lib/useStarterKit";
import { useT } from "@/i18n/client";

export type Draft = { match: Listed; pick: PickValue; stake: string; quote: string };

const STAKES = ["5", "10", "25", "50"];

/** The bet slip for one duel: my stake and odds on one side, what the opponent has to put in on the other. */
export function Slip({
  draft,
  model,
  onChange,
  onClear,
}: {
  draft: Draft;
  model: Model;
  onChange: (d: Draft) => void;
  onClear: () => void;
}) {
  const { t, locale } = useT();
  const s = t.lobby.slip;
  const mt = t.matches;
  const c = t.app.create;
  const { address } = useConnection();
  const { open } = useConnectModal();
  const confirmBeta = useBetaConfirm();
  const balance = useTokenBalance(address);
  const kit = useStarterKit(address);
  const bet = useCreateMatchBet();
  const [opponent, setOpponent] = useState("");

  const { match, pick, stake } = draft;
  const label = (p: number) => (p === Pick.Home ? mt.wins(match.home) : p === Pick.Away ? mt.wins(match.away) : mt.draw);
  const mine = parseUsd(stake);
  const quote = parseQuote(draft.quote);
  const quoteOk = Number.isFinite(quote) && quote >= MIN_QUOTE && quote <= MAX_QUOTE;
  const theirs = quoteOk ? takerStakeFor(mine, quote) : 0n;
  const probs = model.probs(match.home, match.away);
  const fair = fairQuote(probs, pick);
  const offer = judgeOffer(probs, pick, quoteOk ? quote : fair);
  const opp = opponent.trim();
  const [freeA, freeB] = freePicks(pick);

  const problem = !quoteOk
    ? mt.badQuote
    : mine > 0n && theirs === 0n
      ? mt.stakeTooSmall
      : opp && !isAddress(opp)
        ? c.badAddress
        : opp && opp.toLowerCase() === address?.toLowerCase()
          ? c.sameAddress
          : address && balance.data !== undefined && mine > balance.data
            ? c.tooMuch
            : null;

  const setQuote = (q: number) => onChange({ ...draft, quote: (Math.min(MAX_QUOTE, Math.max(MIN_QUOTE, q)) / 100).toFixed(2) });
  // Needle: left = good for the opponent, right = good for me; ±20 % edge fills the track.
  const needle = 50 - Math.max(-1, Math.min(1, offer.edge / 0.2)) * 48;

  async function submit() {
    if (!confirmBeta()) return;
    if (!address) return open();
    const ok = await bet.create(match.id, pick, mine, quote, opp ? (opp as Address) : undefined);
    refetchSoon(balance.refetch);
    if (ok) onClear(); // the page stays in memory; don't offer the same bet again on the way back
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted">
            {match.home} – {match.away} · <span className="num">{fmtDate(match.kickoff, locale)}</span>
          </div>
          <div className="font-display mt-1 flex items-center gap-2 text-2xl font-extrabold leading-tight">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent text-base text-on-accent">{PICK_SIGN[pick]}</span>
            {label(pick)}
          </div>
        </div>
        <button type="button" onClick={onClear} aria-label={s.remove} title={s.remove} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink">
          <Cross />
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs font-semibold text-muted">
            {mt.yourStake} ({TOKEN_SYMBOL})
          </span>
          <input
            className="field num mt-1 text-lg font-bold"
            inputMode="decimal"
            value={stake}
            onChange={(e) => onChange({ ...draft, stake: e.target.value })}
          />
        </label>
        <div>
          <label htmlFor="slip-quote" className="text-xs font-semibold text-muted">
            {mt.quoteShort}
          </label>
          <div className="mt-1 flex">
            <Step label={s.less} onClick={() => setQuote((quoteOk ? quote : fair) - 5)} className="rounded-l-[10px]">
              −
            </Step>
            <input
              id="slip-quote"
              className="field num !rounded-none !border-x-0 !px-1 text-center text-lg font-bold"
              inputMode="decimal"
              value={draft.quote}
              onChange={(e) => onChange({ ...draft, quote: e.target.value })}
            />
            <Step label={s.more} onClick={() => setQuote((quoteOk ? quote : fair) + 5)} className="rounded-r-[10px]">
              +
            </Step>
          </div>
        </div>
      </div>
      <div data-glide className="mt-2 grid grid-cols-4 gap-2">
        {STAKES.map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={stake === x}
            onClick={() => onChange({ ...draft, stake: x })}
            className={`num relative isolate rounded-lg border border-line py-1.5 text-sm font-bold ${stake === x ? "text-accent-ink" : "text-muted hover:text-ink"}`}
          >
            {stake === x && <Pill className="-inset-px rounded-lg border border-accent bg-accent/15" />}
            {x}
          </button>
        ))}
      </div>

      <div className="mt-5">
        <div className="flex justify-between text-sm">
          <span>
            <span className="text-muted">{s.you}</span> <b className="num text-accent-ink">{fmtUsd(mine)}</b>
          </span>
          <span>
            <b className="num text-rival">{fmtUsd(theirs)}</b> <span className="text-muted">{s.rival}</span>
          </span>
        </div>
        <div className="duel mt-1.5" aria-hidden>
          <span className="bg-accent" style={{ flexGrow: Number(mine) || 1 }} />
          <span className="bg-rival" style={{ flexGrow: Number(theirs) || 1 }} />
        </div>
        <dl className="mt-3 flex items-end justify-between">
          <div>
            <dt className="text-xs text-muted">{s.pot}</dt>
            <dd className="num font-bold">
              {fmtUsd(mine + theirs)} {TOKEN_SYMBOL}
            </dd>
          </div>
          <div className="text-right">
            <dt className="text-xs text-muted">{s.win}</dt>
            <dd className="num font-display text-3xl font-extrabold leading-none text-good">+{fmtUsd(theirs)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 rounded-xl bg-surface-2 p-3 text-sm">
        <div className="font-bold">{s.offerTitle}</div>
        <div className="relative mt-3" aria-hidden>
          <div className="offer-track" />
          <span
            className="absolute -top-1 h-3.5 w-1.5 -translate-x-1/2 rounded-full bg-ink ring-2 ring-surface-2 transition-[left] duration-300"
            style={{ left: `${needle}%` }}
          />
        </div>
        <p className="mt-3">{s.verdict[offer.verdict]}</p>
        <p className="mt-1 text-xs text-muted">{s.model(String(Math.round((pick === Pick.None ? 0 : probs[pick]) * 100)), model.trained)}</p>
        {quote !== fair && (
          <button type="button" onClick={() => setQuote(fair)} className="mt-2 text-sm font-bold text-accent-ink underline underline-offset-2">
            {s.useFair(fmtQuote(fair, locale))}
          </button>
        )}
      </div>

      {address && (kit.needsGas || kit.balance < mine) && (
        <div className="mt-4">
          <StarterKit kit={kit} need={mine} />
        </div>
      )}
      {problem && <p className="mt-3 text-sm font-semibold text-bad">{problem}</p>}
      <ActionButton
        className="btn-primary mt-4 w-full text-base"
        phase={bet.phase}
        disabled={Boolean(bet.busy) || (Boolean(address) && (mine === 0n || theirs === 0n || Boolean(problem)))}
        onAct={submit}
      >
        {address ? s.submit : t.connect.login}
      </ActionButton>
      <p className="mt-2 text-center text-xs text-muted">{s.after}</p>
      <TxStatus error={bet.error} hash={null} />
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-ink">{s.onlyFor}</summary>
        <input
          className="field mt-2 font-mono text-xs"
          placeholder="0x…"
          aria-label={mt.opponent}
          value={opponent}
          onChange={(e) => setOpponent(e.target.value)}
        />
      </details>
      <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-muted">{mt.opponentChooses(label(freeA), label(freeB))}</p>
    </div>
  );
}

function Step({ label, onClick, className, children }: { label: string; onClick: () => void; className: string; children: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`w-9 shrink-0 border border-line bg-surface-2 text-lg font-bold hover:text-accent-ink ${className}`}>
      {children}
    </button>
  );
}

function Cross() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M3 3l10 10M13 3L3 13" />
    </svg>
  );
}
