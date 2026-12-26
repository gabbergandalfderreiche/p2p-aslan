"use client";

import { useState, type ReactNode } from "react";
import { isAddress, type Address } from "viem";
import { useConnection } from "wagmi";
import { TeamBadge } from "../match-bet/MatchBetParts";
import { TxStatus } from "@/components/AppFrame";
import { useBetaConfirm } from "@/components/BetaGate";
import { useConnectModal } from "@/components/ConnectModal";
import { ActionButton } from "@/components/motion/ActionButton";
import { Pill } from "@/components/motion/Pill";
import { StarterKit } from "@/components/StarterKit";
import type { Listed } from "@/lib/assistant";
import { byteLength, fmtUsd, MAX_CLAIM_BYTES, parseUsd, TOKEN_SYMBOL, useTokenBalance } from "@/lib/bets";
import { factDeadlines } from "@/lib/facts";
import { fmtQuote, freePicks, MAX_QUOTE, MIN_QUOTE, Pick, takerStakeFor, type PickValue } from "@/lib/matches";
import { fairQuote, judgeOffer, type Model } from "@/lib/model";
import { fmtWhen, useNow } from "@/lib/time";
import { refetchSoon } from "@/lib/tx";
import { useCreateMatchBet } from "@/lib/useCreateMatchBet";
import { useCreateOwnBet } from "@/lib/useCreateOwnBet";
import { useStarterKit } from "@/lib/useStarterKit";
import { useT } from "@/i18n/client";

/** Who wins (with a quote, in hundredths) or a claim about the match, where both stake the same. */
export type Draft = { match: Listed; stake: string } & ({ kind: "result"; pick: PickValue; quote: number } | { kind: "claim"; claim: string });

const STAKES = ["5", "10", "25", "50"];
const QUOTE_STEP = 10;

/** One bet in plain words: the match, what you say, your stake, and what happens in each case. */
export function Slip({
  draft,
  model,
  framed = false,
  onChange,
  onClear,
}: {
  draft: Draft;
  model: Model;
  /** Inside the match window, which already names the match (on wide screens) and has its own way back. */
  framed?: boolean;
  onChange: (d: Draft) => void;
  onClear: () => void;
}) {
  const { t, locale } = useT();
  const s = t.lobby.slip;
  const mt = t.matches;
  const c = t.app.create;
  const now = useNow();
  const { address } = useConnection();
  const { open } = useConnectModal();
  const confirmBeta = useBetaConfirm();
  const balance = useTokenBalance(address);
  const kit = useStarterKit(address);
  const matchBet = useCreateMatchBet();
  const ownBet = useCreateOwnBet();
  const [opponent, setOpponent] = useState("");

  const { match, stake } = draft;
  const result = draft.kind === "result";
  const bet = result ? matchBet : ownBet;
  const label = (p: number) => (p === Pick.Home ? mt.wins(match.home) : p === Pick.Away ? mt.wins(match.away) : mt.draw);
  const mine = parseUsd(stake);
  const theirs = result ? takerStakeFor(mine, draft.quote) : mine;
  const day = new Date(match.kickoff * 1000).toLocaleDateString(locale === "de" ? "de-CH" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  const claim = result ? "" : `${draft.claim} ${t.lobby.match.claimEnd(`${match.home} – ${match.away}`, day)}`;
  const opp = opponent.trim();

  const problem =
    mine > 0n && theirs === 0n
      ? mt.stakeTooSmall
      : byteLength(claim) > MAX_CLAIM_BYTES
        ? t.lobby.ask.own.long
        : opp && !isAddress(opp)
          ? c.badAddress
          : opp && opp.toLowerCase() === address?.toLowerCase()
            ? c.sameAddress
            : address && balance.data !== undefined && mine > balance.data
              ? c.tooMuch
              : null;

  async function submit() {
    if (!confirmBeta()) return;
    if (!address) return open();
    const invited = opp ? (opp as Address) : undefined;
    const ok = result
      ? await matchBet.create(match.id, draft.pick, mine, draft.quote, invited)
      : await ownBet.create({ claim, stake: mine, ...factDeadlines(match), opponent: invited });
    refetchSoon(balance.refetch);
    if (ok) onClear(); // the page stays in memory; don't offer the same bet again on the way back
  }

  return (
    <div>
      <div className={`mb-4 flex items-start justify-between gap-3 ${framed ? "lg:hidden" : ""}`}>
        <div className="min-w-0">
          <div className="font-display space-y-1 text-xl font-extrabold leading-tight">
            {[match.home, match.away].map((team, i) => (
              <div key={team} className="flex items-center gap-2">
                <TeamBadge name={team} size={26} />
                {i === 1 && <span className="font-sans text-sm font-normal text-muted">{t.lobby.vs}</span>}
                <span className="truncate">{team}</span>
              </div>
            ))}
          </div>
          <p className="num mt-1.5 text-sm text-muted">{now > 0 && fmtWhen(match.kickoff, now, locale, t.lobby)}</p>
        </div>
        {!framed && (
          <button type="button" onClick={onClear} aria-label={s.remove} title={s.remove} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink">
            <Cross />
          </button>
        )}
      </div>

      <div className="rounded-xl border border-accent bg-accent/10 px-3.5 py-3">
        <div className="text-sm text-muted">{s.youSay}</div>
        <div className="font-display text-2xl font-extrabold leading-tight text-accent-ink">{result ? label(draft.pick) : draft.claim}</div>
      </div>

      <label className="mt-4 block text-sm font-semibold" htmlFor="slip-stake">
        {s.stake}
      </label>
      <div className="relative mt-1.5">
        <input
          id="slip-stake"
          className="field num !pr-16 text-xl font-bold"
          inputMode="decimal"
          value={stake}
          onChange={(e) => onChange({ ...draft, stake: e.target.value })}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-sm font-bold text-muted">{TOKEN_SYMBOL}</span>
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

      <dl className="mt-4 divide-y divide-line rounded-xl bg-surface-2 px-3.5">
        <Case when={s.right} note={s.split(fmtUsd(mine), fmtUsd(theirs))}>
          <span className="num font-display text-2xl font-extrabold leading-tight text-good">{s.get(fmtUsd(mine + theirs))}</span>
        </Case>
        <Case when={s.wrong} note={result ? s.rivalPick(...(freePicks(draft.pick).map(label) as [string, string])) : undefined}>
          <span className="num font-bold">{s.lose(fmtUsd(mine))}</span>
        </Case>
        <Case when={result ? s.nobody : s.noDeal}>
          <span className="font-bold">{s.refund}</span>
        </Case>
      </dl>
      <p className="mt-2 text-sm text-muted">
        {s.rivalPays(fmtUsd(theirs))} {result ? s.auto : s.self}
      </p>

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
      <p className="mt-2 text-center text-sm text-muted">{s.after}</p>
      <TxStatus error={bet.error} hash={null} />

      {draft.kind === "result" && <Profit pick={draft.pick} quote={draft.quote} profit={fmtUsd(theirs)} match={match} model={model} onQuote={(quote) => onChange({ ...draft, quote })} />}
      <details className="border-t border-line py-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-ink">{s.onlyFor}</summary>
        <input className="field mt-2 font-mono text-xs" placeholder="0x…" aria-label={mt.opponent} value={opponent} onChange={(e) => setOpponent(e.target.value)} />
      </details>
    </div>
  );
}

/** Changing the quote, put as "more or less profit"; most people never need it. */
function Profit({ pick, quote, profit, match, model, onQuote }: { pick: PickValue; quote: number; profit: string; match: Listed; model: Model; onQuote: (q: number) => void }) {
  const { t, locale } = useT();
  const s = t.lobby.slip;
  const probs = model.probs(match.home, match.away);
  const fair = fairQuote(probs, pick);
  const offer = judgeOffer(probs, pick, quote);
  const step = (by: number) => onQuote(Math.min(MAX_QUOTE, Math.max(MIN_QUOTE, quote + by)));
  return (
    <details className="mt-4 border-t border-line py-3 text-sm">
      <summary className="cursor-pointer text-muted hover:text-ink">{s.adjust}</summary>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Step label={s.less} disabled={quote <= MIN_QUOTE} onClick={() => step(-QUOTE_STEP)}>
          −
        </Step>
        <div className="text-center" aria-live="polite">
          <div className="text-xs text-muted">{s.profit}</div>
          <div className="num font-display text-2xl font-extrabold leading-none text-good">
            +{profit} {TOKEN_SYMBOL}
          </div>
        </div>
        <Step label={s.more} disabled={quote >= MAX_QUOTE} onClick={() => step(QUOTE_STEP)}>
          +
        </Step>
      </div>
      <p className="mt-3 font-semibold">{s.verdict[offer.verdict]}</p>
      <p className="mt-1 text-muted">
        {s.adjustHint} {pick !== Pick.None && s.model(String(Math.round(probs[pick] * 100)))} {s.asQuote(fmtQuote(quote, locale))}
      </p>
      {quote !== fair && (
        <button type="button" onClick={() => onQuote(fair)} className="mt-2 font-bold text-accent-ink underline underline-offset-2">
          {s.useFair}
        </button>
      )}
    </details>
  );
}

function Case({ when, note, children }: { when: string; note?: string; children: ReactNode }) {
  return (
    <div className="py-2.5">
      <dt className="text-sm text-muted">{when}</dt>
      <dd>
        {children}
        {note && <span className="num block text-sm text-muted">{note}</span>}
      </dd>
    </div>
  );
}

function Step({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className="h-11 w-11 shrink-0 rounded-lg border border-line bg-surface-2 text-xl font-bold hover:border-accent disabled:opacity-40">
      {children}
    </button>
  );
}

export function Cross() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M3 3l10 10M13 3L3 13" />
    </svg>
  );
}
