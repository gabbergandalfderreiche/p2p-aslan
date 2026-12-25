"use client";

import { useState } from "react";
import { readBet, type Idea, type Listed } from "@/lib/assistant";
import { fmtQuote, Pick } from "@/lib/matches";
import { fairQuote, type Model } from "@/lib/model";
import { useT } from "@/i18n/client";

/** Plain-language bet entry: shows what was understood while typing, Enter puts it on the slip. */
export function Ask({ matches, model, onIdea }: { matches: Listed[]; model: Model; onIdea: (i: Idea) => void }) {
  const { t, locale } = useT();
  const a = t.lobby.ask;
  const mt = t.matches;
  const [text, setText] = useState("");
  const idea = readBet(text, matches, model);

  function apply() {
    if (!idea) return;
    onIdea(idea);
    setText("");
  }

  return (
    <form
      className="card ask relative p-2"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <label className="flex items-center gap-3 px-2">
        <span className="sr-only">{a.label}</span>
        <Spark />
        <input
          className="h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted"
          placeholder={a.placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div aria-live="polite">
        {text.trim().length >= 3 &&
          (idea ? (
            <button type="submit" className="mt-1 flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-surface-2 px-3 py-2.5 text-left hover:bg-line">
              <span className="text-sm">
                <span className="text-muted">{a.why[idea.why]}</span>{" "}
                <b>{idea.pick === Pick.Home ? mt.wins(idea.match.home) : idea.pick === Pick.Away ? mt.wins(idea.match.away) : mt.draw}</b>{" "}
                <span className="num text-muted">
                  ({idea.match.home} – {idea.match.away}
                  {idea.stake ? `, ${idea.stake} tUSD` : ""}, {mt.quoteShort}{" "}
                  {fmtQuote(idea.quote ?? fairQuote(model.probs(idea.match.home, idea.match.away), idea.pick), locale)})
                </span>
              </span>
              <span className="text-sm font-bold text-accent-ink">{a.apply} ↵</span>
            </button>
          ) : (
            <p className="px-3 py-2.5 text-sm text-muted">{a.none}</p>
          ))}
      </div>
      {!text && (
        <div className="flex gap-2 overflow-x-auto px-2 pb-1 pt-1 [scrollbar-width:none]">
          {a.examples.map((x) => (
            <button key={x} type="button" onClick={() => setText(x)} className="shrink-0 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-ink">
              {x}
            </button>
          ))}
        </div>
      )}
    </form>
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
