"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { TeamBadge } from "../match-bet/MatchBetParts";
import { Handoff } from "@/components/motion/Handoff";
import { LeagueFilter } from "@/components/LeagueFilter";
import type { Idea, Listed } from "@/lib/assistant";
import { fmtQuote, leaguesOf, Pick, PICK_SIGN, PICKS, Result, useMatches, type PickValue } from "@/lib/matches";
import { stageColours } from "@/lib/clubColours";
import { buildModel, fairQuote, type Model } from "@/lib/model";
import { useOpenMatchBets } from "@/lib/openBets";
import { useNow } from "@/lib/time";
import { useT } from "@/i18n/client";
import { Ask } from "./Ask";
import { Form } from "./Form";
import { GameBar, GameCards } from "./GameCards";
import { Slip, type Draft } from "./Slip";
import { TopMatches } from "./TopMatches";

const CLOSE_BEFORE_KICKOFF = 60; // seconds; a transaction sent later would likely land after kickoff
const FEATURED_WITHIN = 4 * 86_400;
const FEATURED = 5;

/** The betting lobby: ask bar, top matches, all matches with suggested odds, and the slip next to them. The games come last. */
export function Lobby() {
  const { t, locale, path } = useT();
  const l = t.lobby;
  const now = useNow();
  const { matches, isLoading } = useMatches();
  const { open } = useOpenMatchBets(matches);
  const [league, setLeague] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sheet, setSheet] = useState(false);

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

  function choose(match: Listed, pick: PickValue, stake?: string, quote?: number) {
    if (active?.match.id === match.id && active.pick === pick && stake === undefined && quote === undefined) {
      setDraft(null);
      return;
    }
    const q = quote ?? fairQuote(model.probs(match.home, match.away), pick);
    setDraft({ match, pick, stake: stake ?? active?.stake ?? "10", quote: (q / 100).toFixed(2) });
  }
  function onIdea(i: Idea) {
    choose(i.match, i.pick, i.stake ?? active?.stake ?? "10", i.quote);
    setSheet(true);
  }
  function clear() {
    setDraft(null);
    setSheet(false);
  }

  const odds = (match: Listed, big = false) => (
    <Odds match={match} model={model} big={big} selected={active?.match.id === match.id ? active.pick : null} onPick={(p) => choose(match, p)} />
  );
  const slip = active && <Slip draft={active} model={model} onChange={setDraft} onClear={clear} />;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-5">
        <Ask matches={upcoming} model={model} now={now} top={featured[0]?.home} onIdea={onIdea} />

        <Handoff ready={!loading} skeleton={<div className="skeleton h-[23.5rem] sm:h-[27rem]" />}>
          {featured.length > 0 && <TopMatches matches={featured} model={model} now={now} hold={active !== null} odds={(m) => odds(m, true)} />}
        </Handoff>

        <section aria-label={l.allMatches}>
          <LeagueFilter leagues={leagues} counts={counts} value={league} onChange={setLeague} />
          <Handoff ready={!loading} skeleton={<ListSkeleton />}>
          {shown.length === 0 && <p className="card p-5 text-muted">{l.noMatches}</p>}
          <div className="space-y-6">
            {days.map(({ day, items }) => (
              <div key={day}>
                <h2 className="font-display mb-2 text-xl font-extrabold">{dayName(day, now, locale, l)}</h2>
                <ul className="card divide-y divide-line overflow-hidden">
                  {items.map((m) => {
                    const offers = open.filter((o) => o.match.id === m.id && !o.mine);
                    const [home, away] = stageColours(m.home, m.away);
                    return (
                      <li key={String(m.id)} style={{ "--home": home, "--away": away } as CSSProperties} className="match-row grid gap-3 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_17rem] sm:items-center sm:px-4">
                        <div className="flex items-center gap-3">
                          <span className="num w-11 shrink-0 text-sm text-muted">{clock(m.kickoff, locale)}</span>
                          <div className="min-w-0 flex-1 space-y-1">
                            {[m.home, m.away].map((team) => (
                              <div key={team} className="flex items-center gap-2">
                                <TeamBadge name={team} size={20} />
                                <span className="truncate font-semibold">{team}</span>
                                <Form team={team} model={model} className="ml-auto" />
                              </div>
                            ))}
                          </div>
                        </div>
                        {odds(m)}
                        {offers.length > 0 && (
                          <Link
                            href={path(offers.length === 1 ? `/match-bet?id=${offers[0].id}` : "/open-bets")}
                            className="text-sm font-bold text-rival hover:underline sm:col-span-2"
                          >
                            {l.openHere(offers.length)} →
                          </Link>
                        )}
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
          {slip ?? (
            <div className="rounded-xl border border-dashed border-line p-5 text-center">
              <div className="mb-4 flex justify-center gap-2" aria-hidden>
                {["1", "X", "2"].map((x) => (
                  <span key={x} className="font-display grid h-10 w-10 place-items-center rounded-lg bg-surface-2 text-lg font-extrabold text-muted">
                    {x}
                  </span>
                ))}
              </div>
              <p className="font-bold">{l.slip.emptyTitle}</p>
              <p className="mt-1 text-sm text-muted">{l.slip.empty}</p>
            </div>
          )}
        </aside>
        {/* Bets come first: while a slip is open, the games step aside. */}
        {!active && <GameBar />}
      </div>

      {active && !sheet && (
        <div className="fixed inset-x-3 bottom-[4.75rem] z-30 md:bottom-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSheet(true)}
            aria-label={l.slip.open}
            className="btn btn-primary w-full !justify-between shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
          >
            <span className="truncate">
              {PICK_SIGN[active.pick]} · {active.match.home} – {active.match.away}
            </span>
            <span className="num shrink-0">{active.quote} ↑</span>
          </button>
        </div>
      )}
      {active && sheet && <Sheet onClose={() => setSheet(false)}>{slip}</Sheet>}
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

/** Bet slip as a sheet from below, on phones and tablets. */
function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { t } = useT();
  const s = t.lobby.slip;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/60 lg:hidden" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={s.title}
        className="sheet max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-4 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold">{s.title}</h2>
          <button type="button" autoFocus onClick={onClose} className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm text-muted">
            {t.connect.close} ↓
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Odds({
  match,
  model,
  selected,
  onPick,
  big,
}: {
  match: Listed;
  model: Model;
  selected: PickValue | null;
  onPick: (p: PickValue) => void;
  big: boolean;
}) {
  const { t, locale } = useT();
  const mt = t.matches;
  const p = model.probs(match.home, match.away);
  const [home, away] = stageColours(match.home, match.away);
  const tone = { [Pick.Home]: home, [Pick.Draw]: "var(--muted)", [Pick.Away]: away } as Record<number, string>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {PICKS.map((pick) => {
        const name = pick === Pick.Home ? mt.wins(match.home) : pick === Pick.Away ? mt.wins(match.away) : mt.draw;
        const quote = fmtQuote(fairQuote(p, pick), locale);
        const pct = Math.round(p[pick] * 100);
        return (
          <button
            key={pick}
            type="button"
            aria-pressed={selected === pick}
            aria-label={`${name}, ${mt.quoteShort} ${quote}, ${t.lobby.chance} ${pct} %`}
            title={name}
            onClick={() => onPick(pick)}
            className={`odd px-2.5 text-left ${big ? "py-2.5 text-ink" : "py-1.5"}`}
            style={{ "--p": p[pick], "--tone": tone[pick] } as CSSProperties}
          >
            <span className="flex justify-between text-xs opacity-75">
              <span className="font-bold">{PICK_SIGN[pick]}</span>
              <span className="num">{pct} %</span>
            </span>
            <span className={`num font-display block font-extrabold leading-tight ${big ? "text-3xl" : "text-xl"}`}>{quote}</span>
          </button>
        );
      })}
    </div>
  );
}

const percent = (x: number) => String(Math.round(x * 100));
const startOfDay = (sec: number) => new Date(sec * 1000).setHours(0, 0, 0, 0);

function groupByDay(items: Listed[]) {
  const days = new Map<number, Listed[]>();
  for (const m of items) {
    const day = startOfDay(m.kickoff);
    days.set(day, [...(days.get(day) ?? []), m]);
  }
  return [...days].map(([day, list]) => ({ day, items: list }));
}

function dayName(day: number, now: number, locale: string, l: { today: string; tomorrow: string }) {
  const off = Math.round((day - startOfDay(now)) / 86_400_000);
  if (off === 0) return l.today;
  if (off === 1) return l.tomorrow;
  return new Date(day).toLocaleDateString(locale === "de" ? "de-CH" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
}

const clock = (sec: number, locale: string) =>
  new Date(sec * 1000).toLocaleTimeString(locale === "de" ? "de-CH" : "en-GB", { hour: "2-digit", minute: "2-digit" });
