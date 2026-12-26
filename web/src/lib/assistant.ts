import { MAX_QUOTE, MIN_QUOTE, Pick, type Match, type PickValue } from "./matches";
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

export const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.,@ ]/g, " ");

// Words that many clubs share; they only help next to a more specific word.
const COMMON = new Set(["city", "united", "town", "fc", "real", "club", "sporting", "de", "la", "the"]);
const NICKNAMES: [RegExp, string][] = [
  [/\bspurs\b/g, "tottenham"],
  [/\bforest\b/g, "nottingham"],
  [/\bman ?u(td)?\b/g, "man united"],
  [/\bmanchester\b/g, "man"],
  [/\bgladbach\b/g, "mgladbach"],
];

// What a football bet beyond 1 / X / 2 can be about.
const FOOTBALL =
  /\b(tor|tore?n?|goals?|treffer|schiess\w*|scor\w*|\w*karten?|cards?|elfmeter\w*|penalt\w*|ecken?|corners?|halbzeit|half ?time|meister\w*|champions?|titel|title|liga|league|pokal|cup|finale?|auf\w*steig\w*|absteig\w*|steigt (ab|auf)(?=[ .]*$)|relegat\w*|promot\w*|trainer|coach|tabelle\w*|table|fussball\w*|football|soccer|spieler|player|vorlage\w*|assists?|hattrick|hat trick|abseits|offside|torwart|keeper|goalkeeper|zu null|clean sheet|match)\b/;

/** Bets are about football only, for now. */
export const isFootball = (input: string) => FOOTBALL.test(plain(input));

/** Where in the text a team is named, and how sure that is (0 = not at all). */
function mention(text: string, team: string) {
  const name = plain(team).trim();
  const whole = text.indexOf(name);
  if (whole >= 0) return { at: whole, score: 3 };
  let best = { at: -1, score: 0 };
  for (const word of name.split(/\s+/)) {
    if (word.length < 4 || COMMON.has(word)) continue;
    const hit = text.search(new RegExp(`\\b${word.replace(/[.]/g, "\\.")}`));
    if (hit >= 0 && best.score < 2) best = { at: hit, score: 2 };
  }
  return best;
}

/** The next match of a team named in the text. */
export function matchIn(input: string, matches: Listed[]): Listed | undefined {
  let text = ` ${plain(input)} `;
  for (const [from, to] of NICKNAMES) text = text.replace(from, to);
  return matches
    .map((match) => ({ match, score: mention(text, match.home).score + mention(text, match.away).score }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.match.kickoff - b.match.kickoff)[0]?.match;
}

/**
 * Turns "10 auf Arsenal, Quote 2,5" or "sicherster Tipp" into a bet slip. Runs in the browser:
 * nothing that is typed leaves the device. Returns null when no match fits.
 */
export function readBet(input: string, matches: Listed[], model: Model): Idea | null {
  let text = ` ${plain(input)} `;
  for (const [from, to] of NICKNAMES) text = text.replace(from, to);
  if (text.trim().length < 3 || matches.length === 0) return null;

  // Goals, cards or a whole "I bet that …" sentence are more than 1 / X / 2: that is a bet of its own.
  if (/\b(dass|that)\b.*\b\w+/.test(text) && !matches.some((m) => mention(text, m.home).score + mention(text, m.away).score > 0)) return null;
  if (/\b(tore?n?|goals?|schiess\w*|scores?|karten?|cards?|elfmeter|penalt\w*|ecken|corners?|halbzeit|half ?time|mehr als|weniger als|more than|less than|over|under)\b/.test(text)) return null;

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
  const found = matches
    .map((match) => ({ match, home: mention(text, match.home), away: mention(text, match.away) }))
    .filter((x) => x.home.score + x.away.score > 0)
    .sort((a, b) => b.home.score + b.away.score - (a.home.score + a.away.score) || a.match.kickoff - b.match.kickoff)[0];

  if (!found) {
    if (!safe && !wild) return null;
    const sides = matches.flatMap((match) => {
      const p = model.probs(match.home, match.away);
      return ([Pick.Home, Pick.Away] as const).map((pick) => ({ match, pick, p: p[pick] }));
    });
    sides.sort((a, b) => (wild ? a.p - b.p : b.p - a.p));
    return { match: sides[0].match, pick: sides[0].pick, sure: true, stake, quote, why: wild ? "outsider" : "safe" };
  }

  const { match, home, away } = found;
  // The team named first is the tip ("Arsenal gegen Chelsea"), "loses" turns it round, a draw word beats both.
  const first = home.score && (!away.score || home.at < away.at) ? Pick.Home : Pick.Away;
  const draw = /unentschieden|remis|\bdraws?\b|\btie\b/.test(text);
  const not = /\b(nicht|kein\w*|not|never|wont|doesn ?t|won ?t)\b/.test(text);
  const loses = /\b(verlier\w*|loses?|losing)\b/.test(text);
  const wins = /\b(gewinn\w*|sieg\w*|schlagt|schlag|wins?|beats?|auf|on)\b/.test(text);
  const pick = draw ? Pick.Draw : loses ? (first === Pick.Home ? Pick.Away : Pick.Home) : first;
  return { match, pick, sure: !not && (draw || loses || wins), stake, quote, why: "text" };
}
