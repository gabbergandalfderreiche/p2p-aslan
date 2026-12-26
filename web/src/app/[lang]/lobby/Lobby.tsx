"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { TeamBadge } from "../match-bet/MatchBetParts";
import { Handoff } from "@/components/motion/Handoff";
import { LeagueFilter } from "@/components/LeagueFilter";
import type { Listed } from "@/lib/assistant";
import { fmtUsd, parseUsd, TOKEN_SYMBOL } from "@/lib/bets";
import { stageColours } from "@/lib/clubColours";
import { FACTS } from "@/lib/facts";
import { leaguesOf, Pick, Result, takerStakeFor, useMatches, type PickValue } from "@/lib/matches";
import { buildModel, fairQuote } from "@/lib/model";
import { useOpenMatchBets } from "@/lib/openBets";
import { closeMatch, openMatch, useOpenMatch } from "@/lib/openMatch";
import { fmtClock, fmtDay, startOfDay, useNow } from "@/lib/time";
import { useT } from "@/i18n/client";
import { Ask } from "./Ask";
import { GameBar, GameCards } from "./GameCards";
import { Chevron, MatchDialog } from "./MatchDialog";
import { backFor, Odds } from "./Odds";
import { Slip, type Draft } from "./Slip";
import { TopMatches } from "./TopMatches";

const CLOSE_BEFORE_KICKOFF = 60; // seconds; a transaction sent later would likely land after kickoff
const FEATURED_WITHIN = 4 * 86_400;
const FEATURED = 5;

/** The betting lobby: what this is, top matches, search, all matches, and the slip next to them. The games come last. */
export function Lobby() {
  const { t, locale } = useT();
  const l = t.lobby;
  const mt = t.matches;
  const now = useNow();
  const { matches, isLoading } = useMatches();
  const { open } = useOpenMatchBets(matches);
  const [league, setLeague] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const openId = useOpenMatch();

  // Ratings only change when a match gets its result.
  const settled = matches.filter((m) => m.result !== Result.None).length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const model = useMemo(() => buildModel(matches), [settled]);

  const upcoming = matches
    .filter((m) => now > 0 && m.result === Result.None && m.kickoff > now + CLOSE_BEFORE_KICKOFF)
    .sort((a, b) => a.kickoff - b.kickoff);
  const leagues = leaguesOf(upcoming);
  const counts = Object.fromEntries(leagues.map((x) => [x, upcoming.filter((m) => m.competition === x).length]));
  const shown = upcoming.filter((m) => league === null || m.competition === league);
  const strength = (m: Listed) => model.rating(m.home) + model.rating(m.away);
  const featured = upcoming
    .filter((m) => m.kickoff < now + FEATURED_WITHIN)
    .sort((a, b) => strength(b) - strength(a))
    .slice(0, FEATURED);
  const days = groupByDay(shown);
  const loading = isLoading || now === 0;

  // A match that kicked off can't be bet on any more.
  const active = draft && upcoming.some((m) => m.id === draft.match.id) ? draft : null;
  const opened = upcoming.find((m) => String(m.id) === openId) ?? null;
  const offersFor = (m: Listed) => open.filter((o) => o.match.id === m.id && !o.mine);

  function choose(match: Listed, pick: PickValue) {
    if (active?.kind === "result" && active.match.id === match.id && active.pick === pick) return setDraft(null);
    setDraft({ kind: "result", match, pick, stake: active?.stake ?? "10", quote: fairQuote(model.probs(match.home, match.away), pick) });
  }

  const odds = (match: Listed, big = false) => (
    <Odds match={match} model={model} big={big} selected={active?.kind === "result" && active.match.id === match.id ? active.pick : null} onPick={(p) => choose(match, p)} />
  );
  const slip = active && <Slip framed={opened !== null} draft={active} model={model} onChange={setDraft} onClear={() => setDraft(null)} />;
  // One line that explains the numbers with the first match below it.
  const sample = shown[0] && model.probs(shown[0].home, shown[0].away);
  const likely = sample && sample[Pick.Home] >= sample[Pick.Away] ? Pick.Home : Pick.Away;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-6">
        <header>
          <h1 className="font-display max-w-3xl text-balance text-3xl font-extrabold leading-tight sm:text-4xl">{l.intro.title}</h1>
          <p className="mt-1.5 max-w-3xl text-muted">{l.intro.text}</p>
          <ol className="mt-3 flex flex-col gap-x-6 gap-y-1.5 text-sm font-semibold sm:flex-row sm:flex-wrap">
            {l.intro.steps.map((step, i) => (
              <li key={step} className="flex items-center gap-2">
                <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-extrabold text-on-accent">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </header>

        <Handoff ready={!loading} skeleton={<div className="skeleton h-[23.5rem] sm:h-[27rem]" />}>
          {featured.length > 0 && (
            <TopMatches matches={featured} model={model} now={now} hold={active !== null || opened !== null} odds={(m) => odds(m, true)} onOpen={(m) => openMatch(m.id)} />
          )}
        </Handoff>

        <section aria-labelledby="all-matches">
          <h2 id="all-matches" className="font-display mb-2 text-2xl font-extrabold">
            {l.allMatches}
          </h2>
          <Ask
            matches={upcoming}
            model={model}
            now={now}
            onOpen={(m, d) => {
              setDraft(d);
              openMatch(m.id);
            }}
          />
          <div className="mt-3">
            <LeagueFilter leagues={leagues} counts={counts} value={league} onChange={setLeague} />
          </div>
          <Handoff ready={!loading} skeleton={<ListSkeleton />}>
          {shown.length === 0 && <p className="card p-5 text-muted">{l.noMatches}</p>}
          {sample && (
            <p className="num mb-4 text-sm text-muted">
              {l.howTo(likely === Pick.Home ? shown[0].home : shown[0].away, percent(sample[likely]), fmtUsd(backFor(fairQuote(sample, likely))))}
            </p>
          )}
          <div className="space-y-6">
            {days.map(({ day, items }) => (
              <div key={day}>
                <h3 className="font-display mb-2 text-xl font-extrabold">{fmtDay(items[0].kickoff, now, locale, l)}</h3>
                <ul className="card divide-y divide-line overflow-hidden">
                  {items.map((m) => {
                    const offers = offersFor(m);
                    const [home, away] = stageColours(m.home, m.away);
                    return (
                      <li key={String(m.id)} style={{ "--home": home, "--away": away } as CSSProperties} className="match-row grid gap-2 p-2 sm:grid-cols-[minmax(0,1fr)_18rem] sm:items-center sm:pr-3">
                        <button
                          type="button"
                          onClick={() => openMatch(m.id)}
                          aria-label={`${m.home} – ${m.away}, ${fmtClock(m.kickoff, locale)}. ${l.allBets}`}
                          className="group flex min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-surface-2/70"
                        >
                          <span className="num w-10 shrink-0 text-sm text-muted">{fmtClock(m.kickoff, locale)}</span>
                          <span className="min-w-0 flex-1 space-y-1">
                            {[m.home, m.away].map((team) => (
                              <span key={team} className="flex items-center gap-2">
                                <TeamBadge name={team} size={22} />
                                <span className="truncate font-semibold">{team}</span>
                              </span>
                            ))}
                            {offers.length > 0 && <span className="block text-sm font-bold text-rival">{l.openHere(offers.length)}</span>}
                          </span>
                          <span className="num flex shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm font-bold text-accent-ink group-hover:border-accent">
                            {l.moreBets(FACTS.length)} <Chevron />
                          </span>
                        </button>
                        {odds(m)}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          </Handoff>
          {!loading && shown.length > 0 && model.trained > 0 && (
            <details className="mt-3 text-sm text-muted">
              <summary className="cursor-pointer hover:text-ink">{l.quotesNote(model.trained)}</summary>
              <div className="card mt-2 space-y-2 p-4">
                <h3 className="font-bold text-ink">{l.modelTitle}</h3>
                <p>{l.modelText(model.trained)}</p>
                {model.hitRate !== null && model.homeRate !== null && <p>{l.modelRate(percent(model.hitRate), percent(model.homeRate))}</p>}
                <p>{l.modelWarn}</p>
              </div>
            </details>
          )}
        </section>

        <GameCards />
      </div>

      <div className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] flex-col gap-5 lg:flex">
        <aside className="card slip-scroll min-h-0 overflow-y-auto p-4" aria-label={l.slip.title}>
          <h2 className="font-display mb-3 text-xl font-extrabold">{l.slip.title}</h2>
          {(!opened && slip) || (
            <div className="rounded-xl border border-dashed border-line p-5 text-center">
              <p className="font-bold">{l.slip.emptyTitle}</p>
              <p className="mt-1 text-sm text-muted">{l.slip.empty}</p>
            </div>
          )}
        </aside>
        {/* Bets come first: while a slip is open, the games step aside. */}
        {!active && <GameBar />}
      </div>

      {active && !opened && (
        <div className="fixed inset-x-3 bottom-[4.75rem] z-30 md:bottom-4 lg:hidden">
          <button type="button" onClick={() => openMatch(active.match.id)} className="btn btn-primary w-full !justify-between text-left shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
            <span className="min-w-0">
              <span className="block truncate leading-tight">
                {active.kind === "claim" ? active.claim : active.pick === Pick.Home ? mt.wins(active.match.home) : active.pick === Pick.Away ? mt.wins(active.match.away) : mt.draw}
              </span>
              <span className="num block text-sm font-semibold opacity-80">
                {active.stake || "0"} → {fmtUsd(parseUsd(active.stake) + (active.kind === "result" ? takerStakeFor(parseUsd(active.stake), active.quote) : parseUsd(active.stake)))} {TOKEN_SYMBOL}
              </span>
            </span>
            <span className="shrink-0">{l.slip.open}</span>
          </button>
        </div>
      )}
      {opened && (
        <MatchDialog
          key={String(opened.id)}
          match={opened}
          model={model}
          now={now}
          draft={active?.match.id === opened.id ? active : null}
          offers={offersFor(opened)}
          slip={active?.match.id === opened.id ? slip : null}
          onDraft={setDraft}
          onClose={closeMatch}
        />
      )}
    </div>
  );
}

/** Same shape as a day with matches, so nothing jumps when they arrive. */
function ListSkeleton() {
  return (
    <div>
      <div className="skeleton mb-2 h-7 w-28 !rounded-lg" />
      <div className="space-y-px overflow-hidden rounded-[14px]">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="skeleton h-[8.5rem] !rounded-none sm:h-[5.8rem]" />
        ))}
      </div>
    </div>
  );
}

const percent = (x: number) => String(Math.round(x * 100));

function groupByDay(items: Listed[]) {
  const days = new Map<number, Listed[]>();
  for (const m of items) {
    const day = startOfDay(m.kickoff);
    days.set(day, [...(days.get(day) ?? []), m]);
  }
  return [...days].map(([day, list]) => ({ day, items: list }));
}
