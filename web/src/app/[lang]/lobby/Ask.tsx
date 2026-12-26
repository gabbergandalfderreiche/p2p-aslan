"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TeamBadge } from "../match-bet/MatchBetParts";
import { Pill } from "@/components/motion/Pill";
import { isFootball, isOwnClaim, matchesIn, readBet, type Listed } from "@/lib/assistant";
import { byteLength, MAX_CLAIM_BYTES, parseUsd, TOKEN_SYMBOL } from "@/lib/bets";
import { clubsIn } from "@/lib/clubNames";
import { Pick } from "@/lib/matches";
import { fairQuote, type Model } from "@/lib/model";
import { dayFor, deadlines, ownClaim, readOwn, setOwnDraft, type Own } from "@/lib/ownBet";
import { fmtWhen } from "@/lib/time";
import { useT } from "@/i18n/client";
import { Chevron } from "./MatchDialog";
import type { Draft } from "./Slip";

const STAKES = ["5", "10", "25", "50"];
const SEASON = /meister|champion|titel|title|liga|league|pokal|cup|steig|relegat|promot|saison|season|tabelle|table/i; // not about one match
const WHEN = ["today", "tomorrow", "weekend", "month", "year"] as const;
const SHOWN = 4;

/**
 * Search and bet field in one: a club name (also FCZ, FCB, Spurs …) finds its matches, "10 auf Hull"
 * fills the slip as well. Clubs without a match on the list still get a bet between friends.
 */
export function Ask({ matches, model, now, onOpen }: { matches: Listed[]; model: Model; now: number; onOpen: (m: Listed, draft: Draft | null) => void }) {
  const { t, locale } = useT();
  const a = t.lobby.ask;
  const mt = t.matches;
  const [text, setText] = useState("");
  const [club, setClub] = useState<string | null>(null); // answer to "which club do you mean?"
  const [anyway, setAnyway] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);

  function write(x: string) {
    setText(x);
    setClub(null);
    setAnyway(false);
  }

  const typed = text.trim();
  const ready = typed.length >= 2 && now > 0 && matches.length > 0;
  const { mentions, rest } = clubsIn(text, true);
  const season = SEASON.test(text);
  const own = ready && isOwnClaim(text) && !season;
  const idea = ready && !season ? readBet(text, matches, model) : null;
  const found = !ready || season ? [] : idea && idea.why !== "text" ? [idea.match] : matchesIn(text, matches, true).slice(0, SHOWN);

  /** What the sentence says about this match beyond naming it. */
  function draftFor(match: Listed): Draft | null {
    if (own) {
      const { claim, stake } = ownClaim(text, a.own.lead, now * 1000);
      return { kind: "claim", match, claim, stake: stake ?? "10" };
    }
    const i = idea?.match.id === match.id ? idea : readBet(text, [match], model);
    if (!i?.sure) return null;
    return { kind: "result", match, pick: i.pick, stake: i.stake ?? "10", quote: i.quote ?? fairQuote(model.probs(match.home, match.away), i.pick) };
  }
  function open(match: Listed) {
    onOpen(match, draftFor(match));
    write("");
  }

  let free: Own | null = null;
  let note: string | null = null;
  let which: string[] | null = null;
  if (ready && found.length === 0) {
    const first = club ?? (mentions[0]?.clubs.length === 1 ? mentions[0].clubs[0] : null);
    const second = mentions[1]?.clubs[0];
    if (mentions.length && !first) which = mentions[0].clubs.slice(0, SHOWN);
    else if (isOwnClaim(text) || season || anyway || (!first && isFootball(text))) free = readOwn(text, now * 1000) ?? (anyway ? { claim: typed, led: false } : null);
    else if (first) {
      note = second ? a.noGame : a.noMatch(first);
      free = { claim: second ? a.beats(first, second) : a.nextWin(first), led: false, stake: rest.match(/\d+(?:[.,]\d{1,2})?/)?.[0].replace(",", ".") };
    }
  }
  const lost = ready && typed.length >= 3 && found.length === 0 && !which && !free;

  return (
    <form
      ref={box}
      className="ask"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        // Enter takes the first match, or goes on to the first open question.
        if (found.length) open(found[0]);
        else box.current?.querySelector<HTMLElement>("[data-next]")?.focus();
      }}
    >
      <div className="ask-field flex items-center gap-2.5 rounded-xl pl-3.5 pr-1.5">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-muted" aria-hidden>
          <circle cx="7.5" cy="7.5" r="5.5" />
          <path d="M12 12l4 4" />
        </svg>
        <input
          ref={input}
          className="h-12 min-w-0 flex-1 bg-transparent placeholder:text-muted"
          aria-label={a.label}
          placeholder={a.placeholder}
          value={text}
          autoComplete="off"
          enterKeyHint="go"
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && write("")}
        />
        {text && (
          <button
            type="button"
            onClick={() => (write(""), input.current?.focus())}
            aria-label={a.clear}
            title={a.clear}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:text-ink"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M2 2l10 10M12 2L2 12" />
            </svg>
          </button>
        )}
        {found.length > 0 && (
          <button type="submit" className="btn btn-primary shrink-0 !px-3.5 !py-1.5 text-sm">
            {a.go}
          </button>
        )}
      </div>

      {found.length > 0 && (
        <section className="ask-panel mt-2 rounded-xl border border-line bg-surface p-2" aria-label={a.found}>
          <p className="px-2 pb-1 pt-1 text-sm text-muted" aria-live="polite">
            {idea && idea.why !== "text" ? a.why[idea.why] : found.length > 1 ? a.foundMany : a.found}
          </p>
          <ul>
            {found.map((m) => {
              const d = draftFor(m);
              const what = d && a.bet(d.stake, d.kind === "claim" ? d.claim.replace(/\.$/, "") : d.pick === Pick.Home ? mt.wins(m.home) : d.pick === Pick.Away ? mt.wins(m.away) : mt.draw);
              return (
                <li key={String(m.id)}>
                  <button type="button" onClick={() => open(m)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-2">
                    <span className="flex shrink-0 gap-1">
                      <TeamBadge name={m.home} size={24} />
                      <TeamBadge name={m.away} size={24} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-snug">
                        {m.home} {t.lobby.vs} {m.away}
                      </span>
                      <span className="num block text-sm text-muted">{fmtWhen(m.kickoff, now, locale, t.lobby)}</span>
                      {what && <span className="num block text-sm font-semibold text-accent-ink">{what}</span>}
                    </span>
                    <Chevron />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {which && (
        <div className="ask-panel mt-2 rounded-xl border border-line bg-surface px-4 pb-4">
          <Question text={a.which}>
            {which.map((c, i) => (
              <Choice key={c} first={i === 0} on={false} onClick={() => setClub(c)}>
                <TeamBadge name={c} size={20} /> {c}
              </Choice>
            ))}
          </Question>
        </div>
      )}
      {free && (
        <>
          {note && (
            <p className="mt-3 px-1 text-sm">
              <b>{note}</b> <span className="text-muted">{a.noMatchText}</span>
            </p>
          )}
          <OwnBet key={note ? free.claim : "typed"} own={free} simple={note !== null} now={now * 1000} onDone={() => write("")} />
        </>
      )}
      {lost && (
        <p className="mt-2 px-1 text-sm text-muted">
          {a.unknown}{" "}
          <button type="button" data-next onClick={() => setAnyway(true)} className="font-bold text-accent-ink underline underline-offset-2">
            {a.anyway}
          </button>
        </p>
      )}
    </form>
  );
}

/** `simple`: a club just has to win, so proof and stake start with the usual answer and can still be tapped. */
function OwnBet({ own, simple, now, onDone }: { own: Own; simple: boolean; now: number; onDone: () => void }) {
  const { t, locale, path } = useT();
  const a = t.lobby.ask;
  const o = a.own;
  const router = useRouter();
  const [dayPicked, setDay] = useState<number | null>(null);
  const [proof, setProof] = useState<string | null>(simple ? o.proofs[0] : null);
  const [staked, setStaked] = useState<string | null>(null);
  const [editing, setEditing] = useState<"when" | "proof" | "stake" | null>(null);

  const day = dayPicked ?? own.day;
  const stake = staked ?? own.stake ?? (simple ? "10" : undefined);
  const step = editing ?? (!day ? "when" : !proof ? "proof" : !stake ? "stake" : null);
  const date = day && new Date(day).toLocaleDateString(locale === "de" ? "de-CH" : "en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  const sentence = `${own.led ? `${o.lead} ${own.claim}` : own.claim}.`;
  const claim = [sentence, date && o.until(date), proof && o.counts(proof)].filter(Boolean).join(" ");
  const long = byteLength(claim) > MAX_CLAIM_BYTES;

  function done() {
    if (!day) return;
    setOwnDraft({ claim, stake: stake ?? "10", ...deadlines(day, now) });
    onDone();
    router.push(path("/app"));
  }
  // Several quick answers can mean the same day, e.g. on a Sunday or on New Year's Eve.
  const days = WHEN.map((w) => ({ w, d: dayFor(w, now) })).filter((x, i, all) => all.findIndex((y) => y.d === x.d) === i);

  return (
    <Panel step={step} title={o.title}>
      <p className="font-display text-2xl font-extrabold leading-snug">{sentence}</p>
      <p className="mt-2 flex flex-wrap gap-2 font-bold">
        <Token on={step === "when"} open={!day} onClick={() => setEditing("when")}>
          {date ? o.until(date) : o.askWhen}
        </Token>
        <Token on={step === "proof"} open={!proof} onClick={() => setEditing("proof")}>
          {proof ? o.counts(proof) : o.askProof}
        </Token>
        <Token on={step === "stake"} open={!stake} onClick={() => setEditing("stake")}>
          {stake ? `${stake} ${TOKEN_SYMBOL}` : a.askStake}
        </Token>
      </p>
      {own.vague && <p className="mt-3 text-sm font-semibold text-accent-ink">{o.vague(own.vague)}</p>}

      {step === "when" && (
        <Question text={o.askWhen}>
          {days.map(({ w, d }, i) => (
            <Choice key={w} first={i === 0} on={day === d} onClick={() => (setDay(d), setEditing(null))}>
              {o.when[w]}
            </Choice>
          ))}
          <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 text-sm font-semibold">
            {o.date}
            <input
              type="date"
              className="bg-transparent"
              min={new Date(now).toLocaleDateString("en-CA")}
              onChange={(e) => {
                const d = new Date(`${e.target.value}T23:59`).getTime();
                if (d > now) {
                  setDay(d);
                  setEditing(null);
                }
              }}
            />
          </label>
        </Question>
      )}
      {step === "proof" && (
        <Question text={o.askProof}>
          {o.proofs.map((p, i) => (
            <Choice key={p} first={i === 0} on={proof === p} onClick={() => (setProof(p), setEditing(null))}>
              {p}
            </Choice>
          ))}
        </Question>
      )}
      {step === "stake" && <StakeQuestion value={stake} onChange={(s) => (setStaked(s), setEditing(null))} />}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-72 text-sm text-muted">{long ? <b className="text-bad">{o.long}</b> : `${o.even} ${o.public}`}</p>
        <button type="button" data-next={step === null || undefined} className="btn btn-primary w-full !py-2.5 sm:w-auto" disabled={!day || long} onClick={done}>
          {a.applyOwn} →
        </button>
      </div>
    </Panel>
  );
}

function StakeQuestion({ value, onChange }: { value?: string; onChange: (s: string) => void }) {
  const { t } = useT();
  const a = t.lobby.ask;
  return (
    <Question text={a.askStake}>
      {STAKES.map((s, i) => (
        <Choice key={s} first={i === 0} on={value === s} onClick={() => onChange(s)}>
          <span className="num">
            {s} {TOKEN_SYMBOL}
          </span>
        </Choice>
      ))}
      <input
        className="field num !w-36 !py-1.5 text-sm"
        inputMode="decimal"
        placeholder={a.otherStake}
        aria-label={a.otherStake}
        onKeyDown={(e) => e.key === "Enter" && parseUsd(e.currentTarget.value) > 0n && onChange(e.currentTarget.value.replace(",", "."))}
        onBlur={(e) => parseUsd(e.currentTarget.value) > 0n && onChange(e.currentTarget.value.replace(",", "."))}
      />
    </Question>
  );
}

function Panel({ title, step, children }: { title: string; step: string | null; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  // The tapped answer is gone with its question; carry the keyboard on to what comes next.
  useEffect(() => {
    if (document.activeElement === document.body) ref.current?.querySelector<HTMLElement>("[data-next]")?.focus({ preventScroll: true });
  }, [step]);
  return (
    <section ref={ref} className="ask-panel mt-3 rounded-xl bg-surface-2 p-4" aria-label={title}>
      <p className="mb-1 text-sm">
        <b className="text-accent-ink">{title}</b>
      </p>
      {children}
    </section>
  );
}

/** One question with its answers; mounted anew for each question, so it slides in. */
function Question({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="ask-question mt-3" role="group" aria-label={text}>
      <p aria-live="polite" className="text-sm font-bold">
        {text}
      </p>
      <div data-glide className="mt-2 flex flex-wrap gap-2">
        {children}
      </div>
    </div>
  );
}

function Choice({ on, first, onClick, children }: { on: boolean; first: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      data-next={first || undefined}
      onClick={onClick}
      className="relative isolate flex items-center gap-2 rounded-xl border border-line bg-bg/40 px-3 py-2 text-sm font-semibold hover:border-accent"
    >
      {on && <Pill className="-inset-px rounded-xl border border-accent bg-accent/15" />}
      {children}
    </button>
  );
}

/** A part of the sentence that can be tapped to change it; dashed while it is still open. */
function Token({ on, open, onClick, children }: { on: boolean; open: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={on}
      onClick={onClick}
      className={`num rounded-lg border-b-2 px-1.5 leading-tight ${open ? "border-dashed text-muted" : "text-accent-ink"} ${on ? "border-accent bg-accent/15" : "border-line hover:border-accent"}`}
    >
      {children}
    </button>
  );
}
