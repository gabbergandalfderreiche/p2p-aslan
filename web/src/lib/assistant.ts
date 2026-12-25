import { MAX_QUOTE, MIN_QUOTE, Pick, type Match, type PickValue } from "./matches";
import type { Model } from "./model";

export type Listed = Match & { id: bigint };
export type Idea = { match: Listed; pick: PickValue; stake?: string; quote?: number; why: "text" | "safe" | "outsider" };

const plain = (s: string) =>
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

/**
 * Turns "10 auf Arsenal, Quote 2,5" or "sicherster Tipp" into a bet slip. Runs in the browser:
 * nothing that is typed leaves the device. Returns null when no match fits.
 */
export function readBet(input: string, matches: Listed[], model: Model): Idea | null {
  let text = ` ${plain(input)} `;
  for (const [from, to] of NICKNAMES) text = text.replace(from, to);
  if (text.trim().length < 3 || matches.length === 0) return null;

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
    return { match: sides[0].match, pick: sides[0].pick, stake, quote, why: wild ? "outsider" : "safe" };
  }

  const { match, home, away } = found;
  // The team named first is the tip ("Arsenal gegen Chelsea"); a draw word beats both.
  const pick = /unentschieden|remis|\bdraw\b|\btie\b/.test(text)
    ? Pick.Draw
    : home.score && (!away.score || home.at < away.at)
      ? Pick.Home
      : Pick.Away;
  return { match, pick, stake, quote, why: "text" };
}
