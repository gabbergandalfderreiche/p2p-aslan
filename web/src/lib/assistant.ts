import { MAX_QUOTE, MIN_QUOTE, Pick, type Match, type PickValue } from "./matches";
import { clubsIn, isOneOf, plain } from "./clubNames";
import { fairQuote, type Model } from "./model";

export type Listed = Match & { id: bigint };
export type Idea = {
  match: Listed;
  pick: PickValue;
  /** False when only a team was named, so the outcome is a guess and worth asking about. */
  sure: boolean;
  stake?: string;
  quote?: number;
  why: "text" | "safe" | "outsider" | "goal";
};

// What a football bet beyond 1 / X / 2 can be about.
const FOOTBALL =
  /\b(tor|tore?n?|goals?|treffer|schiess\w*|scor\w*|\w*karten?|cards?|elfmeter\w*|penalt\w*|ecken?|corners?|halbzeit|half ?time|meister\w*|champions?|titel|title|liga|league|pokal|cup|finale?|auf\w*steig\w*|absteig\w*|steigt (ab|auf)(?=[ .]*$)|relegat\w*|promot\w*|trainer|coach|tabelle\w*|table|fussball\w*|football|soccer|spieler|player|vorlage\w*|assists?|hattrick|hat trick|abseits|offside|torwart|keeper|goalkeeper|zu null|clean sheet|match)\b/;

/** Bets are about football only, for now. */
export const isFootball = (input: string) => FOOTBALL.test(plain(input));

/** Upcoming matches of the clubs named in the text; a match with both named clubs comes first. */
export function matchesIn(input: string, matches: Listed[], typing = false): Listed[] {
  const { mentions } = clubsIn(input, typing);
  const hits = (m: Listed) => mentions.filter((x) => isOneOf(m.home, x.clubs) || isOneOf(m.away, x.clubs)).length;
  return matches
    .map((match) => ({ match, n: hits(match) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.match.kickoff - b.match.kickoff)
    .map((x) => x.match);
}

/** Goals, cards or minutes are more than who wins: that is a bet in its own words. */
export const isOwnClaim = (input: string) =>
  /\b(tore?n?|goals?|schiess\w*|scores?|treff\w*|trifft|karten?|cards?|elfmeter|penalt\w*|ecken|eckball\w*|corners?|halbzeit|half ?time|mehr als|weniger als|mindestens|more than|less than|at least|over|under|zu null|clean sheet)\b/.test(plain(input));

/**
 * Turns "10 auf Arsenal, Quote 2,5" or "sicherster Tipp" into a bet slip. Runs in the browser:
 * nothing that is typed leaves the device. Returns null when no match fits.
 */
export function readBet(input: string, matches: Listed[], model: Model): Idea | null {
  const { mentions, rest } = clubsIn(input, true);
  let text = rest;
  if (input.trim().length < 2 || matches.length === 0 || isOwnClaim(input)) return null;

  // "Aus 10 mach 30": look for the outcome whose fair quote comes closest.
  const goal = text.match(/(?:aus|turn|from)\s+(\d+(?:[.,]\d+)?)\D{1,20}?(\d+(?:[.,]\d+)?)/);
  if (goal) {
    const [from, to] = [goal[1], goal[2]].map((n) => Number(n.replace(",", ".")));
    const want = Math.round((to / from) * 100);
    if (from > 0 && want >= MIN_QUOTE && want <= MAX_QUOTE) {
      const options = matches.flatMap((match) => {
        const p = model.probs(match.home, match.away);
        return ([Pick.Home, Pick.Away] as const).map((pick) => ({ match, pick, off: Math.abs(fairQuote(p, pick) - want) }));
      });
      options.sort((a, b) => a.off - b.off || a.match.kickoff - b.match.kickoff);
      return { match: options[0].match, pick: options[0].pick, sure: true, stake: String(from), quote: want, why: "goal" };
    }
  }

  let quote: number | undefined;
  text = text.replace(/(?:quote|odds?|kurs|@)\s*(?:von|of|at)?\s*(\d+(?:[.,]\d+)?)/, (_, n: string) => {
    const q = Math.round(Number(n.replace(",", ".")) * 100);
    if (q >= MIN_QUOTE && q <= MAX_QUOTE) quote = q;
    return " ";
  });
  const amount = text.match(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)(?=\s|$)/)?.[1]?.replace(",", ".");
  const stake = amount && Number(amount) > 0 ? amount : undefined;

  // Questions for the model
  const safe = /hochste chance|sicher|safe|favorit|favou?rite|beste|\bbest /.test(text);
  const wild = /aussenseiter|underdog|outsider|uberrasch|surprise|risik|risky|mutig|bold/.test(text);
  const at = (team: string) => mentions.find((m) => isOneOf(team, m.clubs))?.at ?? -1;
  const match = matchesIn(input, matches, true)[0];

  if (!match) {
    if (mentions.length || (!safe && !wild)) return null;
    const sides = matches.flatMap((match) => {
      const p = model.probs(match.home, match.away);
      return ([Pick.Home, Pick.Away] as const).map((pick) => ({ match, pick, p: p[pick] }));
    });
    sides.sort((a, b) => (wild ? a.p - b.p : b.p - a.p));
    return { match: sides[0].match, pick: sides[0].pick, sure: true, stake, quote, why: wild ? "outsider" : "safe" };
  }

  // The team named first is the tip ("Arsenal gegen Chelsea"), "loses" turns it round, a draw word beats both.
  const [home, away] = [at(match.home), at(match.away)];
  const first = home >= 0 && (away < 0 || home < away) ? Pick.Home : Pick.Away;
  const draw = /unentschieden|remis|\bdraws?\b|\btie\b/.test(text);
  const not = /\b(nicht|kein\w*|not|never|wont|doesn ?t|won ?t)\b/.test(text);
  const loses = /\b(verlier\w*|loses?|losing)\b/.test(text);
  const wins = /\b(gewinn\w*|sieg\w*|schlagt|schlag|wins?|beats?|auf|on)\b/.test(text);
  const pick = draw ? Pick.Draw : loses ? (first === Pick.Home ? Pick.Away : Pick.Home) : first;
  return { match, pick, sure: !not && (draw || loses || wins || stake !== undefined), stake, quote, why: "text" };
}
