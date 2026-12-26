"use client";

import type { CSSProperties } from "react";
import { TeamBadge } from "../match-bet/MatchBetParts";
import type { Listed } from "@/lib/assistant";
import { fmtUsd } from "@/lib/bets";
import { stageColours } from "@/lib/clubColours";
import { Pick, PICKS, takerStakeFor, type PickValue } from "@/lib/matches";
import { fairQuote, type Model } from "@/lib/model";
import { useT } from "@/i18n/client";

/** The numbers on the buttons are always for this stake, so they can be compared. */
export const SAMPLE = 10_000_000n;
export const backFor = (quote: number) => SAMPLE + takerStakeFor(SAMPLE, quote);

/** Home win, draw, away win: the chance, and what 10 tUSD turn into. */
export function Odds({ match, model, selected, onPick, big = false }: { match: Listed; model: Model; selected: PickValue | null; onPick: (p: PickValue) => void; big?: boolean }) {
  const { t } = useT();
  const mt = t.matches;
  const p = model.probs(match.home, match.away);
  const [home, away] = stageColours(match.home, match.away);
  const tone = { [Pick.Home]: home, [Pick.Draw]: "var(--muted)", [Pick.Away]: away } as Record<number, string>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {PICKS.map((pick) => {
        const team = pick === Pick.Home ? match.home : pick === Pick.Away ? match.away : null;
        const name = team ? mt.wins(team) : mt.draw;
        const back = fmtUsd(backFor(fairQuote(p, pick)));
        const pct = Math.round(p[pick] * 100);
        return (
          <button
            key={pick}
            type="button"
            aria-pressed={selected === pick}
            aria-label={`${name}, ${t.lobby.chance} ${pct} %. ${t.lobby.payout("10", back)}`}
            title={`${name}. ${t.lobby.payout("10", back)}`}
            onClick={() => onPick(pick)}
            className={`odd min-w-0 text-center ${big ? "px-2 py-2.5 text-ink" : "px-1 py-2"}`}
            style={{ "--p": p[pick], "--tone": tone[pick] } as CSSProperties}
          >
            {big && <span className="block truncate text-sm font-semibold">{team ?? t.lobby.drawShort}</span>}
            <span className="flex items-center justify-center gap-1.5">
              {!big && (team ? <TeamBadge name={team} size={16} /> : <span className="text-xs font-semibold opacity-75">{t.lobby.drawShort}</span>)}
              <span className={`num font-display font-extrabold leading-tight ${big ? "text-3xl" : "text-xl"}`}>{pct} %</span>
            </span>
            <span className={`num block whitespace-nowrap ${selected === pick ? "" : "opacity-80"} ${big ? "text-sm" : "text-xs"}`}>10 → {back}</span>
          </button>
        );
      })}
    </div>
  );
}
