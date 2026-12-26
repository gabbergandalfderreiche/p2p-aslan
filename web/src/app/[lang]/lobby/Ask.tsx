"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pill } from "@/components/motion/Pill";
import { readBet, type Idea, type Listed } from "@/lib/assistant";
import { byteLength, fmtUsd, MAX_CLAIM_BYTES, parseUsd, TOKEN_SYMBOL } from "@/lib/bets";
import { fmtQuote, MAX_QUOTE, MIN_QUOTE, Pick, PICKS, PICK_SIGN, takerStakeFor, type PickValue } from "@/lib/matches";
import { fairQuote, judgeOffer, type Model } from "@/lib/model";
import { dayFor, deadlines, readOwn, setOwnDraft, type Own } from "@/lib/ownBet";
import { fmtDate } from "@/lib/time";
import { useT } from "@/i18n/client";

const STAKES = ["5", "10", "25", "50"];
const WHEN = ["today", "tomorrow", "weekend", "month", "year"] as const;

/**
 * The bet field: write a sentence, and it becomes a complete bet. What is missing is asked for one
 * question at a time; every answer sits in the sentence and can be tapped to change it. Football gets
 * suggested odds, anything else becomes a cleanly worded bet of its own.
 */
export function Ask({ matches, model, now, onIdea }: { matches: Listed[]; model: Model; now: number; onIdea: (i: Idea) => void }) {
  const { t } = useT();
  const a = t.lobby.ask;
  const [text, setText] = useState("");
  const idea = readBet(text, matches, model);
  const own = idea || now === 0 ? null : readOwn(text, now * 1000);

  return (
    <div className="card ask relative p-2">
      <label className="flex items-center gap-3 px-2">
        <span className="sr-only">{a.label}</span>
        <Spark />
        <input
          className="h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted"
          placeholder={a.placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter goes on to the first question, or to the button when nothing is open.
            if (e.key !== "Enter") return;
            e.preventDefault();
            e.currentTarget.closest(".ask")?.querySelector<HTMLElement>("[data-next]")?.focus();
          }}
        />
      </label>
      {idea ? (
        <Football key={`${idea.match.id}-${idea.why}`} idea={idea} model={model} onDone={(i) => (onIdea(i), setText(""))} />
      ) : own ? (
        <OwnBet own={own} now={now * 1000} onDone={() => setText("")} />
      ) : (
        text.trim().length >= 3 && <p className="px-3 py-2.5 text-sm text-muted">{a.none}</p>
      )}
      {!text && (
        <div className="flex gap-2 overflow-x-auto px-2 pb-1 pt-1 [scrollbar-width:none]">
          {a.examples.map((x) => (
            <button key={x} type="button" onClick={() => setText(x)} className="shrink-0 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink">
              {x}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type Step = "pick" | "stake" | "quote";

function Football({ idea, model, onDone }: { idea: Idea; model: Model; onDone: (i: Idea) => void }) {
  const { t, locale } = useT();
  const a = t.lobby.ask;
  const mt = t.matches;
  // Answers given by tapping; the typed sentence counts until then.
  const [picked, setPicked] = useState<PickValue | null>(null);
  const [staked, setStaked] = useState<string | null>(null);
  const [quoted, setQuoted] = useState<number | null>(null);
  const [editing, setEditing] = useState<Step | null>(null);

  const { match } = idea;
  const probs = model.probs(match.home, match.away);
  const pick = picked ?? idea.pick;
  const sure = picked !== null || idea.sure;
  const stake = staked ?? idea.stake;
  const amount = stake ?? "10";
  const fair = fairQuote(probs, pick);
  const typed = picked === null || picked === idea.pick ? idea.quote : undefined;
  const quote = quoted ?? typed ?? fair;
  const theirs = takerStakeFor(parseUsd(amount), quote);
  const step: Step | null = editing ?? (!sure ? "pick" : !stake ? "stake" : quoted === null && typed === undefined ? "quote" : null);

  const name = (p: PickValue) => (p === Pick.Home ? mt.wins(match.home) : p === Pick.Away ? mt.wins(match.away) : mt.draw);
  // Three offers around the fair quote, as profit per unit staked.
  const around = (f: number) => Math.min(MAX_QUOTE, Math.max(MIN_QUOTE, Math.round(100 + (fair - 100) * f)));
  const offers = [
    { key: "quick" as const, q: around(0.85) },
    { key: "fair" as const, q: fair },
    { key: "bold" as const, q: around(1.25) },
  ].filter((o, i, all) => all.findIndex((x) => x.q === o.q) === i);
  const own = quoted ?? typed;
  const custom = own !== undefined && !offers.some((o) => o.q === own);

  return (
    <Panel step={step} title={a.why[idea.why]} sub={`${match.home} – ${match.away}, ${fmtDate(match.kickoff, locale)}`}>
      <p className="font-display text-2xl font-extrabold leading-relaxed sm:text-3xl sm:leading-relaxed">
        <Token on={step === "stake"} open={!stake} onClick={() => setEditing("stake")}>
          {fmtUsd(parseUsd(amount))} {TOKEN_SYMBOL}
        </Token>{" "}
        {a.on}{" "}
        <Token on={step === "pick"} open={!sure} onClick={() => setEditing("pick")}>
          {sure ? name(pick) : a.open}
        </Token>{" "}
        {sure && (
          <>
            {a.at}{" "}
            <Token on={step === "quote"} open={own === undefined} onClick={() => setEditing("quote")}>
              {fmtQuote(quote, locale)}
            </Token>
          </>
        )}
      </p>

      {step === "pick" && (
        <Question text={a.askPick}>
          {PICKS.map((p, i) => (
            <Choice key={p} first={i === 0} on={sure && pick === p} onClick={() => (setPicked(p), setQuoted(null), setEditing(null))}>
              <b>{PICK_SIGN[p]}</b> {name(p)} <span className="num text-xs opacity-70">{Math.round(probs[p] * 100)} %</span>
            </Choice>
          ))}
        </Question>
      )}
      {step === "stake" && <StakeQuestion value={stake} onChange={(s) => (setStaked(s), setEditing(null))} />}
      {step === "quote" && (
        <Question text={a.askQuote}>
          {offers.map((o, i) => (
            <Choice key={o.key} first={i === 0} on={own === o.q} onClick={() => (setQuoted(o.q), setEditing(null))}>
              <b className="num font-display text-xl leading-none">{fmtQuote(o.q, locale)}</b> {a.offers[o.key]}
            </Choice>
          ))}
          {custom && (
            <Choice on first={false} onClick={() => (setQuoted(own), setEditing(null))}>
              <b className="num font-display text-xl leading-none">{fmtQuote(own, locale)}</b> {a.offers.yours}
            </Choice>
          )}
        </Question>
      )}

      {sure && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 text-sm">
            {theirs > 0n && <p>{a.result(fmtUsd(theirs), fmtUsd(theirs))}</p>}
            <p className="text-muted">
              {a.model(name(pick), String(Math.round((pick === Pick.None ? 0 : probs[pick]) * 100)))}. {own !== undefined && t.lobby.slip.verdict[judgeOffer(probs, pick, quote).verdict]}
            </p>
          </div>
          <button type="button" data-next={step === null || undefined} className="btn btn-primary w-full !py-2.5 sm:w-auto" onClick={() => onDone({ ...idea, pick, sure: true, stake: amount, quote })}>
            {a.apply} →
          </button>
        </div>
      )}
    </Panel>
  );
}

function OwnBet({ own, now, onDone }: { own: Own; now: number; onDone: () => void }) {
  const { t, locale, path } = useT();
  const a = t.lobby.ask;
  const o = a.own;
  const router = useRouter();
  const [dayPicked, setDay] = useState<number | null>(null);
  const [proof, setProof] = useState<string | null>(null);
  const [staked, setStaked] = useState<string | null>(null);
  const [editing, setEditing] = useState<"when" | "proof" | "stake" | null>(null);

  const day = dayPicked ?? own.day;
  const stake = staked ?? own.stake;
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

function Panel({ title, sub, step, children }: { title: string; sub?: string; step: string | null; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  // The tapped answer is gone with its question; carry the keyboard on to what comes next.
  useEffect(() => {
    if (document.activeElement === document.body) ref.current?.querySelector<HTMLElement>("[data-next]")?.focus({ preventScroll: true });
  }, [step]);
  return (
    <section ref={ref} className="ask-panel mt-1 rounded-xl bg-surface-2 p-4" aria-label={title}>
      <p className="mb-1 text-sm">
        <b className="text-accent-ink">{title}</b>
        {sub && <span className="num text-muted"> · {sub}</span>}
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

function Spark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--accent)" className="shrink-0" aria-hidden>
      <path d="M11 2l2.2 6.8L20 11l-6.8 2.2L11 20l-2.2-6.8L2 11l6.8-2.2z" />
      <path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9z" fill="var(--rival)" />
    </svg>
  );
}
