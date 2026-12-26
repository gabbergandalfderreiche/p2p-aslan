import { useSyncExternalStore } from "react";
import { plain } from "./clubNames";

/**
 * Turns a free sentence ("Ich wette 20, dass es morgen regnet") into the parts of a custom bet. Plain
 * rules in the browser; nothing that is typed leaves the device before the bet is created.
 */
export type Own = { claim: string; led: boolean; stake?: string; day?: number; vague?: string };

const DAY = 86_400_000;
const WEEKDAYS = [/\b(sonntags?|sunday)\b/, /\b(montags?|monday)\b/, /\b(dienstags?|tuesday)\b/, /\b(mittwochs?|wednesday)\b/, /\b(donnerstags?|thursday)\b/, /\b(freitags?|friday)\b/, /\b(samstags?|saturday)\b/];
const MONTHS = [/\bjan(uary?|uar)?\b/, /\bfeb(ruary?|ruar)?\b/, /\b(marz|march)\b/, /\bapr(il)?\b/, /\b(mai|may)\b/, /\bjun[ie]?\b/, /\bjul[iy]?\b/, /\baug(ust)?\b/, /\bsept?(ember)?\b/, /\b(okt|oct)(ober)?\b/, /\bnov(ember)?\b/, /\b(dez|dec)(ember)?\b/];
// Words people argue about afterwards.
const VAGUE = /(?<![\p{L}])(viele?|wenige?|gute?s?|schlecht|bald|schnell|langsam|sp[äa]t|fr[üu]h|oft|selten|gross|klein|teuer|billig|sch[öo]n|besser|schlechter|ziemlich|lange|many|much|few|good|bad|soon|fast|slow|late|early|often|rarely|big|small|expensive|cheap|better|worse)(?![\p{L}])/iu;

export const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59).getTime();

/** End of the quick-pick days offered as answers. */
export function dayFor(when: "today" | "tomorrow" | "weekend" | "month" | "year", now: number) {
  const d = new Date(now);
  if (when === "today") return endOfDay(d);
  if (when === "tomorrow") return endOfDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
  if (when === "weekend") return endOfDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + ((7 - d.getDay()) % 7)));
  if (when === "month") return endOfDay(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  return endOfDay(new Date(d.getFullYear(), 11, 31));
}

function findDay(raw: string, now: number) {
  const text = plain(raw);
  const today = new Date(now);
  // Written-out dates: 31.12., 31.12.2026, 31. Dezember, December 31
  const month = MONTHS.findIndex((m) => m.test(text));
  const digits = text.match(/\b(\d{1,2})\.\s?(\d{1,2})\.?(?:\s?(\d{4}))?(?!\d)/);
  const named = month >= 0 ? text.match(/\b(\d{1,2})(?!\d)/) : null;
  if (digits || named) {
    const day = Number((digits ?? named)![1]);
    const m = digits ? Number(digits[2]) - 1 : month;
    const year = Number(digits?.[3] ?? text.match(/\b20\d\d\b/)?.[0] ?? today.getFullYear());
    const d = new Date(year, m, day);
    if (d.getMonth() === m && d.getDate() === day) {
      if (endOfDay(d) < now && !/\b20\d\d\b/.test(text)) d.setFullYear(year + 1);
      if (endOfDay(d) >= now) return endOfDay(d);
    }
  }
  if (/\b(ubermorgen|day after tomorrow)\b/.test(text)) return endOfDay(new Date(now + 2 * DAY));
  if (/\b(heute|today|tonight)\b/.test(text)) return dayFor("today", now);
  if (/\b(morgen|tomorrow)\b/.test(text)) return dayFor("tomorrow", now);
  if (/\b(wochenende|weekend)\b/.test(text)) return dayFor("weekend", now);
  if (/\b(monatsende|ende (des )?monats?|diesen monat|end of (the )?month|this month)\b/.test(text)) return dayFor("month", now);
  if (/\b(silvester|jahresende|ende (des )?jahre?s?|dieses jahr|end of (the )?year|this year|new year s eve)\b/.test(text)) return dayFor("year", now);
  const weekday = WEEKDAYS.findIndex((w) => w.test(text));
  if (weekday >= 0) return endOfDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + ((weekday - today.getDay() + 7) % 7)));
}

export function readOwn(input: string, now: number): Own | null {
  let text = input.replace(/\s+/g, " ").trim();
  if (text.split(" ").length < 3) return null;

  // A number is only the stake after a betting verb or next to tUSD; "over 100000 dollars" stays in the claim.
  let stake: string | undefined;
  const money = "(?:tusd|usdc?|dollars?|franken|chf|euros?|eur|stutz|\\$|€)";
  for (const re of [
    new RegExp(`(?<=\\b(?:wetten?|setze|bet|stake)\\s+(?:mit dir\\s+|you\\s+)?)(?:um\\s+)?(\\d+(?:[.,]\\d{1,2})?)(?:\\s*${money})?(?=[\\s,])`, "iu"),
    /(\d+(?:[.,]\d{1,2})?)\s*tusd\b/iu,
    /\b(?:um|for)\s+(\d+(?:[.,]\d{1,2})?)$/iu,
  ]) {
    const hit = text.match(re);
    if (!hit || Number(hit[1].replace(",", ".")) <= 0) continue;
    stake = hit[1].replace(",", ".");
    text = text.replace(hit[0], " ").replace(/\s+/g, " ").replace(/ ,/g, ",").trim();
    break;
  }

  // "Ich wette (mit dir), dass …" gets one clean opening.
  const lead = text.match(/^(?:(?:hey|also|ok(?:ay)?)[, ]+)?(?:ich\s+(?:wette|setze|behaupte|sage)|wetten|wette|i(?:'ll|\s+will)?\s+bet|bet|i\s+say)\b[^,]{0,25}?[, ]*\b(?:dass|that)\s+/i);
  if (lead) text = text.slice(lead[0].length);
  else text = text.replace(/^(?:ich\s+(?:wette|setze)|wetten|wette|i\s+bet)[,: ]+/i, "");
  text = text.replace(/[\s.,!?;:]+$/, "");
  if (text.length < 5) return null;
  if (!lead) text = text[0].toUpperCase() + text.slice(1);

  return { claim: text, led: Boolean(lead), stake, day: findDay(text, now), vague: /\d/.test(text) ? undefined : text.match(VAGUE)?.[0] };
}

/** A typed sentence as the text of a bet: clean opening, capital letter, full stop. `lead` is "Ich wette, dass". */
export function ownClaim(input: string, lead: string, now: number) {
  const own = readOwn(input, now);
  const text = own ? (own.led ? `${lead} ${own.claim}` : own.claim) : input.replace(/\s+/g, " ").replace(/[\s.,!?;:]+$/, "").trim();
  return { claim: `${text[0].toUpperCase()}${text.slice(1)}.`, stake: own?.stake };
}

/** Deadlines in unix seconds: no joining on the day itself (or for one more hour today), two days to report. */
export function deadlines(day: number, now: number) {
  const start = day - DAY + 60_000;
  const joinBy = Math.max(now + 3_600_000, Math.min(now + 2 * DAY, start));
  return { joinBy: Math.floor(joinBy / 1000), decideBy: Math.floor((day + 2 * DAY) / 1000) };
}

// The finished draft on its way from the lobby to the form on /app. Kept in memory, never in the URL.
export type OwnDraft = { id: number; claim: string; stake: string; joinBy: number; decideBy: number };
let draft: OwnDraft | null = null;
const listeners = new Set<() => void>();

export function setOwnDraft(d: Omit<OwnDraft, "id">) {
  draft = { ...d, id: (draft?.id ?? 0) + 1 };
  listeners.forEach((l) => l());
}

export const useOwnDraft = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => draft,
    () => null,
  );
