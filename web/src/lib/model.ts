import { Pick, Result, type Match, type PickValue } from "./matches";

/**
 * Quote model: team ratings (Elo) learned only from the results already settled on the contract,
 * with Davidson's formula for draws. Small on purpose, so anyone can recompute it in the browser.
 */
const K = 60; // how fast a rating moves after one match
const HOME_EDGE = 60; // rating points for playing at home
const DRAW = 0.7; // Davidson's draw parameter
const WARM_UP = 100; // first matches only train the ratings, they do not count for the hit rate

export type Probs = Record<1 | 2 | 3, number>;
export type FormMark = "W" | "D" | "L";

export type Model = {
  /** Settled matches the ratings were learned from. */
  trained: number;
  /** Share of matches whose likeliest outcome came true, always predicted before learning the result. */
  hitRate: number | null;
  /** Same matches, but always betting on the home team: the bar the model has to clear. */
  homeRate: number | null;
  rating: (team: string) => number;
  form: (team: string) => FormMark[];
  probs: (home: string, away: string) => Probs;
};

function outcome(home: number, away: number): Probs {
  const a = 10 ** ((home + HOME_EDGE - away) / 800);
  const sum = a + 1 / a + DRAW;
  return { 1: a / sum, 2: DRAW / sum, 3: 1 / a / sum };
}

const top = (p: Probs) => ([1, 2, 3] as const).reduce((best, k) => (p[k] > p[best] ? k : best));

export function buildModel(matches: Match[]): Model {
  const done = matches
    .filter((m) => m.result === Result.Home || m.result === Result.Draw || m.result === Result.Away)
    .sort((a, b) => a.kickoff - b.kickoff);
  const ratings = new Map<string, number>();
  const forms = new Map<string, FormMark[]>();
  const rating = (team: string) => ratings.get(team) ?? 0;
  const mark = (team: string, m: FormMark) => forms.set(team, [...(forms.get(team) ?? []), m].slice(-5));
  let hits = 0;
  let homes = 0;

  done.forEach((m, i) => {
    const h = rating(m.home);
    const a = rating(m.away);
    const p = outcome(h, a);
    if (i >= WARM_UP) {
      if (top(p) === m.result) hits++;
      if (m.result === Result.Home) homes++;
    }
    const score = m.result === Result.Home ? 1 : m.result === Result.Draw ? 0.5 : 0;
    const shift = K * (score - (p[1] + p[2] / 2));
    ratings.set(m.home, h + shift);
    ratings.set(m.away, a - shift);
    mark(m.home, score === 1 ? "W" : score === 0 ? "L" : "D");
    mark(m.away, score === 0 ? "W" : score === 1 ? "L" : "D");
  });

  const tested = done.length - WARM_UP;
  return {
    trained: done.length,
    hitRate: tested >= WARM_UP ? hits / tested : null,
    homeRate: tested >= WARM_UP ? homes / tested : null,
    rating,
    form: (team) => forms.get(team) ?? [],
    probs: (home, away) => outcome(rating(home), rating(away)),
  };
}

/** Chance that the opponent wins: they take the likelier of the two outcomes left; the third is a refund. */
export const rivalChance = (p: Probs, pick: PickValue) =>
  Math.max(...([Pick.Home, Pick.Draw, Pick.Away] as const).filter((x) => x !== pick).map((x) => p[x]));

/** Quote (hundredths) at which neither side has an edge, within what the contract accepts. */
export function fairQuote(p: Probs, pick: PickValue) {
  if (pick === Pick.None) return 200;
  const raw = Math.round((1 + rivalChance(p, pick) / p[pick]) * 100);
  return Math.min(1000, Math.max(101, raw));
}

/** How the offer looks to an opponent. `edge` is their expected return per unit they stake. */
export function judgeOffer(p: Probs, pick: PickValue, quote: number) {
  if (pick === Pick.None || quote <= 100) return { edge: 0, verdict: "fair" as const };
  const theirs = (quote - 100) / 100; // their stake per 1 of mine
  const edge = (rivalChance(p, pick) - p[pick] * theirs) / theirs;
  const verdict = edge > 0.03 ? ("generous" as const) : edge < -0.03 ? ("greedy" as const) : ("fair" as const);
  return { edge, verdict };
}
