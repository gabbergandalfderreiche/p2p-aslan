"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TeamBadge } from "../match-bet/MatchBetParts";
import { Pill } from "@/components/motion/Pill";
import type { Listed } from "@/lib/assistant";
import { stageColours } from "@/lib/clubColours";
import { useOnScreen } from "@/lib/useOnScreen";
import type { Model } from "@/lib/model";
import { useT } from "@/i18n/client";
import { Form } from "./Form";
import { Chevron } from "./MatchDialog";

const TURN_MS = 7000;

// Two floodlights per side, swinging against each other: position, club, swing and pace.
const BEAMS = [
  { left: "7%", c: "var(--home)", from: "-8deg", to: "-46deg", time: "6s" },
  { left: "7%", c: "var(--home)", from: "-62deg", to: "-24deg", time: "8.5s" },
  { left: "93%", c: "var(--away)", from: "8deg", to: "46deg", time: "7s" },
  { left: "93%", c: "var(--away)", from: "62deg", to: "24deg", time: "9s" },
];
// Camera flashes in the stands, away from the middle where the names are: left %, top %, delay s.
const FLASHES = [
  [6, 44, 0], [14, 62, 2.1], [21, 50, 3.6], [29, 66, 1.2], [36, 47, 4.3], [46, 60, 2.8],
  [57, 48, 0.7], [64, 64, 3.2], [72, 51, 1.7], [81, 63, 4.6], [88, 46, 2.5], [95, 58, 0.3],
];

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The strongest match-ups of the next days, one after the other, on a stage lit in both clubs' colours. */
export function TopMatches({
  matches,
  model,
  now,
  hold,
  odds,
  onOpen,
}: {
  matches: Listed[];
  model: Model;
  now: number;
  /** A pick is on the slip: stay on this match. */
  hold: boolean;
  odds: (m: Listed) => ReactNode;
  onOpen: (m: Listed) => void;
}) {
  const { t } = useT();
  const l = t.lobby;
  const [id, setId] = useState<bigint | null>(null);
  const [stopped, setStopped] = useState(false);
  const [over, setOver] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const visible = useOnScreen(stage);
  const at = Math.max(0, matches.findIndex((m) => m.id === id));
  const match = matches[at];
  const next = matches[(at + 1) % matches.length].id;
  const turning = visible && !stopped && !over && !hold && matches.length > 1;

  useEffect(() => {
    if (!turning || calm()) return;
    const timer = setTimeout(() => setId(next), TURN_MS);
    return () => clearTimeout(timer);
  }, [turning, next]);

  return (
    <section
      ref={stage}
      data-still={!visible || undefined}
      className="stadium flex min-h-[23.5rem] flex-col px-4 pb-4 pt-4 sm:min-h-[27rem] sm:px-6"
      style={vars(match)}
      onMouseEnter={() => setOver(true)}
      onMouseLeave={() => setOver(false)}
      onFocus={() => setOver(true)}
      onBlur={() => setOver(false)}
    >
      <div className="absolute inset-0 -z-10" aria-hidden>
        <div key={String(match.id)} className="stadium-photo" />
        {BEAMS.map((b, i) => (
          <span key={i} className={`beam ${i % 2 ? "beam-extra" : ""}`} style={{ left: b.left, "--c": b.c, "--from": b.from, "--to": b.to, "--time": b.time } as CSSProperties} />
        ))}
        <div className="stadium-shade" />
        {FLASHES.map(([left, top, delay]) => (
          <span key={left} className="crowd-flash" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }} />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm sm:justify-center">
        <h2 className="font-bold" title={l.featuredWhy}>
          {l.featured} <span className="font-normal opacity-80">{match.competition}</span>
        </h2>
        <span className="num opacity-90">{l.startsIn(until(match.kickoff - now))}</span>
      </div>

      <button
        key={String(match.id)}
        type="button"
        onClick={() => onOpen(match)}
        aria-label={`${match.home} – ${match.away}. ${l.allBets}`}
        className="group my-4 grid min-h-40 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl sm:gap-5"
      >
        <Side name={match.home} model={model} className="enter-left" />
        <span className="enter-vs font-display text-2xl font-extrabold sm:text-5xl">
          <span className="[text-shadow:0_0_18px_rgba(242,165,22,0.8)]">VS</span>
        </span>
        <Side name={match.away} model={model} className="enter-right" />
        <span className="col-span-3 mx-auto mt-2 flex items-center gap-2 rounded-lg bg-black/45 px-3.5 py-2 text-sm font-bold group-hover:bg-black/65">
          {l.allBets} <Chevron />
        </span>
      </button>
      {odds(match)}

      {matches.length > 1 && (
        <div data-glide className="mt-3 flex items-center gap-2" role="group" aria-label={l.topList}>
          {matches.map((m) => (
            <button
              key={String(m.id)}
              type="button"
              aria-pressed={m.id === match.id}
              aria-label={`${m.home} – ${m.away}`}
              title={`${m.home} – ${m.away}`}
              onClick={() => {
                setId(m.id);
                setStopped(true);
              }}
              style={vars(m)}
              className="top-tab flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5"
            >
              {m.id === match.id && <Pill className="inset-0 rounded-lg bg-white/20" />}
              <TeamBadge name={m.home} size={16} />
              <TeamBadge name={m.away} size={16} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setStopped(!stopped)}
            aria-label={stopped ? l.resume : l.pause}
            title={stopped ? l.resume : l.pause}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-black/45"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
              {stopped ? <path d="M2 0l9 6-9 6z" /> : <path d="M1 0h3.5v12H1zM7.5 0H11v12H7.5z" />}
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}

function vars(m: Listed) {
  const [home, away] = stageColours(m.home, m.away);
  return { "--home": home, "--away": away } as CSSProperties;
}

function Side({ name, model, className }: { name: string; model: Model; className: string }) {
  return (
    <span className={`flex min-w-0 flex-col items-center gap-2 text-center ${className}`}>
      <TeamBadge name={name} size={84} />
      <span className="font-display text-2xl font-extrabold uppercase leading-none [text-shadow:0_2px_14px_rgba(0,0,0,0.7)] sm:text-4xl">{name}</span>
      <Form team={name} model={model} />
    </span>
  );
}

function until(sec: number) {
  const d = Math.floor(sec / 86_400);
  const h = Math.floor((sec % 86_400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d} d ${h} h` : h > 0 ? `${h} h ${m} min` : `${m} min`;
}
