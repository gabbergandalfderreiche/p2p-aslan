"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TeamBadge } from "../match-bet/MatchBetParts";
import type { Listed } from "@/lib/assistant";
import { fmtUsd } from "@/lib/bets";
import { stageColours } from "@/lib/clubColours";
import { FACTS, type FactKey } from "@/lib/facts";
import { Pick, type MatchBet, type PickValue } from "@/lib/matches";
import { fairQuote, type Model } from "@/lib/model";
import { ownClaim } from "@/lib/ownBet";
import { fmtWhen } from "@/lib/time";
import { useT } from "@/i18n/client";
import { Form } from "./Form";
import { Odds } from "./Odds";
import { Cross, type Draft } from "./Slip";

/** Everything one can bet on in one match, with the bet slip next to it (phones: instead of it). */
export function MatchDialog({
  match,
  model,
  now,
  draft,
  offers,
  slip,
  onDraft,
  onClose,
}: {
  match: Listed;
  model: Model;
  now: number;
  /** The bet on the slip, if it is about this match. */
  draft: Draft | null;
  offers: { id: bigint; bet: MatchBet }[];
  slip: ReactNode;
  onDraft: (d: Draft | null) => void;
  onClose: () => void;
}) {
  const { t, locale, path } = useT();
  const l = t.lobby;
  const m = l.match;
  const mt = t.matches;
  const panel = useRef<HTMLDivElement>(null);
  const [home, away] = stageColours(match.home, match.away);
  const stake = draft?.stake ?? "10";
  const claimed = draft?.kind === "claim" ? draft.claim : null;
  const name = (p: number) => (p === Pick.Home ? mt.wins(match.home) : p === Pick.Away ? mt.wins(match.away) : mt.draw);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  // The chosen bet replaces the list on phones; start reading at the top.
  const chosen = draft !== null;
  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
  }, [chosen]);

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      return onClose();
    }
    if (e.key !== "Tab" || !panel.current) return;
    const all = [...panel.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input, summary")].filter((x) => x.offsetParent !== null);
    const edge = e.shiftKey ? all[0] : all[all.length - 1];
    if (document.activeElement === edge || (e.shiftKey && document.activeElement === panel.current)) {
      e.preventDefault();
      (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
    }
  }

  const pickResult = (pick: PickValue) =>
    onDraft(draft?.kind === "result" && draft.pick === pick ? null : { kind: "result", match, pick, stake, quote: fairQuote(model.probs(match.home, match.away), pick) });
  const pickClaim = (claim: string, s = stake) => onDraft(claimed === claim ? null : { kind: "claim", match, claim, stake: s });
  const answers = (key: FactKey) =>
    key === "first"
      ? [match.home, match.away].map((team) => ({ label: team, claim: m.first(team) }))
      : m.claims[key].map((claim, i) => ({ label: i === 0 ? m.yes : m.no, claim }));

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 lg:items-center lg:p-6" onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`${match.home} – ${match.away}`}
        tabIndex={-1}
        onKeyDown={onKey}
        onClick={(e) => e.stopPropagation()}
        style={{ "--home": home, "--away": away } as CSSProperties}
        className="sheet slip-scroll max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl border-t border-line bg-surface outline-none lg:max-h-full lg:max-w-5xl lg:rounded-2xl lg:border"
      >
        <header className="match-head relative px-4 pb-5 pt-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <b className="num">{fmtWhen(match.kickoff, now, locale, l)}</b> <span className="text-muted">{match.competition}</span>
            </span>
            <button type="button" onClick={onClose} aria-label={m.close} title={m.close} className="-mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-black/25 hover:bg-black/45">
              <Cross />
            </button>
          </div>
          <div className={`mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 ${chosen ? "max-lg:hidden" : ""}`}>
            {[match.home, match.away].map((team, i) => (
              <div key={team} className={`flex min-w-0 flex-col items-center gap-2 text-center ${i === 1 ? "order-3" : ""}`}>
                <TeamBadge name={team} size={60} />
                <span className="font-display text-xl font-extrabold leading-tight sm:text-3xl">{team}</span>
                <Form team={team} model={model} />
              </div>
            ))}
            <span className="order-2 text-muted">{l.vs}</span>
          </div>
        </header>

        <div className="grid items-start gap-6 px-4 pb-8 pt-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className={`min-w-0 space-y-7 ${chosen ? "max-lg:hidden" : ""}`}>
            {offers.length > 0 && (
              <section>
                <h3 className="font-display text-xl font-extrabold">{m.open}</h3>
                <ul className="mt-2 space-y-2">
                  {offers.slice(0, 5).map(({ id, bet }) => (
                    <li key={String(id)}>
                      <Link href={path(`/match-bet?id=${id}`)} className="flex items-center justify-between gap-3 rounded-xl border border-rival/60 px-3.5 py-2.5 text-sm font-semibold hover:border-rival">
                        {m.openOne(name(bet.creatorPick), fmtUsd(bet.takerStake), fmtUsd(bet.creatorStake + bet.takerStake))}
                        <Chevron />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <h3 className="font-display text-xl font-extrabold">{m.who}</h3>
              <p className="mb-2.5 text-sm text-muted">{m.whoNote}</p>
              <Odds match={match} model={model} big selected={draft?.kind === "result" ? draft.pick : null} onPick={pickResult} />
            </section>

            <section>
              <h3 className="font-display text-xl font-extrabold">{m.facts}</h3>
              <p className="text-sm text-muted">{m.factsNote}</p>
              <ul className="mt-1.5 divide-y divide-line">
                {FACTS.map((key) => (
                  <li key={key} className="grid items-center gap-x-4 gap-y-2 py-2.5 sm:grid-cols-[minmax(0,1fr)_15rem]" role="group" aria-label={m.q[key]}>
                    <span className="font-semibold">{m.q[key]}</span>
                    <div className="grid grid-cols-2 gap-2">
                      {answers(key).map(({ label, claim }) => (
                        <button key={claim} type="button" aria-pressed={claimed === claim} title={claim} onClick={() => pickClaim(claim)} className="odd min-w-0 truncate px-2 py-2 text-center font-bold">
                          {label}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <OwnClaim
              team={match.home}
              onClaim={(text) => {
                const own = ownClaim(text, l.ask.own.lead, now * 1000);
                pickClaim(own.claim, own.stake ?? stake);
              }}
            />
          </div>

          <aside className={`lg:sticky lg:top-4 lg:rounded-xl lg:border lg:border-line lg:p-4 ${chosen ? "" : "max-lg:hidden"}`} aria-label={l.slip.title}>
            {chosen && (
              <button type="button" onClick={() => onDraft(null)} className="mb-3 flex items-center gap-2 text-sm font-bold text-accent-ink lg:hidden">
                <Chevron back /> {m.back}
              </button>
            )}
            {slip ?? (
              <div className="py-6 text-center">
                <p className="font-bold">{l.slip.emptyTitle}</p>
                <p className="mt-1 text-sm text-muted">{m.pickFirst}</p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

function OwnClaim({ team, onClaim }: { team: string; onClaim: (text: string) => void }) {
  const { t } = useT();
  const m = t.lobby.match;
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim().length >= 5) onClaim(text);
      }}
    >
      <label htmlFor="own-claim" className="font-display text-xl font-extrabold">
        {m.own}
      </label>
      <div className="mt-2 flex gap-2">
        <input id="own-claim" className="field min-w-0 flex-1" maxLength={160} placeholder={m.ownPlaceholder(team)} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-ghost shrink-0 !px-4 !py-2" disabled={text.trim().length < 5}>
          {m.ownAdd}
        </button>
      </div>
      <p className="mt-1.5 text-sm text-muted">{t.lobby.ask.own.public}</p>
    </form>
  );
}

export function Chevron({ back = false }: { back?: boolean }) {
  return (
    <svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${back ? "rotate-180" : ""}`} aria-hidden>
      <path d="M2 2l5 5-5 5" />
    </svg>
  );
}
