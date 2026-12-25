"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TeamBadge } from "../match-bet/MatchBetParts";
import { LeagueFilter } from "@/components/LeagueFilter";
import type { Idea, Listed } from "@/lib/assistant";
import { fmtQuote, leaguesOf, Pick, PICK_SIGN, PICKS, Result, useMatches, type PickValue } from "@/lib/matches";
import { buildModel, fairQuote, type FormMark, type Model } from "@/lib/model";
import { useOpenMatchBets } from "@/lib/openBets";
import { useNow } from "@/lib/time";
import { useT } from "@/i18n/client";
import { Ask } from "./Ask";
import { Slip, type Draft } from "./Slip";

const CLOSE_BEFORE_KICKOFF = 60; // seconds; a transaction sent later would likely land after kickoff
const FEATURED_WITHIN = 4 * 86_400;

/** The betting lobby: ask bar, top match, all matches with suggested odds, and the slip next to them. */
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
    .reduce<Listed | null>((best, m) => (!best || strength(m) > strength(best) ? m : best), null);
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
        <Ask matches={upcoming} model={model} onIdea={onIdea} />

        {loading ? (
          <div className="skeleton h-72" />
        ) : (
          featured && (
            <section className="stadium flex flex-col px-4 pb-5 pt-4 sm:min-h-[25rem] sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm sm:justify-center">
                <h2 className="font-bold" title={l.featuredWhy}>
                  {l.featured} <span className="font-normal opacity-70">{featured.competition}</span>
                </h2>
                <span className="num opacity-80">{l.startsIn(until(featured.kickoff - now))}</span>
              </div>
              <div className="my-6 grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-5">
                <Side name={featured.home} model={model} />
                <span className="font-display text-xl font-extrabold opacity-60 sm:text-3xl">vs</span>
                <Side name={featured.away} model={model} />
              </div>
              {odds(featured, true)}
            </section>
          )
        )}

        <section aria-label={l.allMatches}>
          <LeagueFilter leagues={leagues} counts={counts} value={league} onChange={setLeague} />
          {loading && (
            <div className="space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-20" />
              ))}
            </div>
          )}
          {!loading && shown.length === 0 && <p className="card p-5 text-muted">{l.noMatches}</p>}
          <div className="space-y-6">
            {days.map(({ day, items }) => (
              <div key={day}>
                <h2 className="font-display mb-2 text-xl font-extrabold">{dayName(day, now, locale, l)}</h2>
                <ul className="card divide-y divide-line overflow-hidden">
                  {items.map((m) => {
                    const offers = open.filter((o) => o.match.id === m.id && !o.mine);
                    return (
                      <li key={String(m.id)} className="grid gap-3 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_17rem] sm:items-center sm:px-4">
                        <div className="flex items-center gap-3">
                          <span className="num w-11 shrink-0 text-sm text-muted">{clock(m.kickoff, locale)}</span>
                          <div className="min-w-0 flex-1 space-y-1">
                            {[m.home, m.away].map((team) => (
                              <div key={team} className="flex items-center gap-2">
                                <TeamBadge name={team} size={17} />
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
      </div>

      <aside className="card slip-scroll sticky top-20 hidden max-h-[calc(100dvh-6rem)] overflow-y-auto p-4 lg:block" aria-label={l.slip.title}>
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

/** Bet slip as a sheet from below, on phones and tablets. */
function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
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
            style={{ "--p": p[pick] } as React.CSSProperties}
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

function Side({ name, model }: { name: string; model: Model }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <TeamBadge name={name} size={62} />
      <span className="font-display text-2xl font-extrabold uppercase leading-none sm:text-4xl">{name}</span>
      <Form team={name} model={model} />
    </div>
  );
}

const MARK: Record<FormMark, string> = { W: "bg-good", D: "bg-muted", L: "bg-bad" };

/** Last five results as small bars: tall = win, middle = draw, short = loss. */
function Form({ team, model, className = "" }: { team: string; model: Model; className?: string }) {
  const { t } = useT();
  const form = model.form(team);
  if (form.length === 0) return null;
  const text = t.lobby.formOf(team, form.map((f) => t.lobby.formMarks[f]).join(" "));
  return (
    <span role="img" aria-label={text} title={text} className={`flex h-3.5 shrink-0 items-end gap-[3px] ${className}`}>
      {form.map((f, i) => (
        <span key={i} className={`w-[5px] rounded-sm ${MARK[f]} ${f === "W" ? "h-full" : f === "D" ? "h-2" : "h-1"}`} />
      ))}
    </span>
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

function until(sec: number) {
  const d = Math.floor(sec / 86_400);
  const h = Math.floor((sec % 86_400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d} d ${h} h` : h > 0 ? `${h} h ${m} min` : `${m} min`;
}
