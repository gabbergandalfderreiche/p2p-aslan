"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Magnet } from "@/components/motion/Magnet";
import { useOnScreen } from "@/lib/useOnScreen";
import { useT } from "@/i18n/client";

/** The two games as a quiet card under the bet slip, for wide screens. */
export function GameBar() {
  const { t, path } = useT();
  const g = t.lobby.games;
  const games = [
    { href: path("/lion-den"), words: g.lion, look: "game-lion", img: "/lion-leap.png", w: 450, h: 280, fit: "-right-2 top-2 w-16" },
    { href: path("/oracle"), words: g.owl, look: "game-owl", img: "/owl-noble.webp", w: 640, h: 586, fit: "left-0.5 top-0.5 w-12" },
  ];
  return (
    <section aria-labelledby="game-bar-title" className="card shrink-0 p-4">
      <h2 id="game-bar-title" className="text-sm font-bold text-muted">
        <Link href={path("/casino")} className="hover:text-ink">
          {g.title}
        </Link>
        <span className="font-normal"> · {g.note}</span>
      </h2>
      <ul className="-mx-2 mt-1.5 -mb-1.5">
        {games.map(({ href, words, look, img, w, h, fit }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-surface-2">
              <span className={`${look} relative h-12 w-[3.25rem] shrink-0 overflow-hidden rounded-lg`} aria-hidden>
                <Image src={img} alt="" width={w} height={h} sizes="64px" className={`absolute h-auto max-w-none ${fit}`} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-tight">{words.name}</span>
                <span className="block text-sm text-muted">{words.kind}</span>
              </span>
              <span className="text-muted" aria-hidden>
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The two games: below the matches on phones and tablets, and as the casino page. Each card plays a scripted example, wins and losses, so the rules are clear at a glance. */
export function GameCards({ page = false }: { page?: boolean }) {
  const { t, path } = useT();
  const g = t.lobby.games;
  const root = useRef<HTMLElement>(null);
  const Title = page ? "h1" : "h2";
  const visible = useOnScreen(root);
  return (
    <section ref={root} data-still={!visible || undefined} aria-labelledby="games-title" className={page ? "mx-auto max-w-4xl" : "lg:hidden"}>
      <Title id="games-title" className={`font-display font-extrabold ${page ? "text-4xl sm:text-5xl" : "text-2xl"}`}>
        {g.title}
      </Title>
      <p className="text-sm text-muted">{g.text}</p>
      <div className="-mx-3 mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-3 pb-2 pt-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
        <Card href={path("/lion-den")} look="game-lion" words={g.lion} demo={<LionDemo />} />
        <Card href={path("/oracle")} look="game-owl" words={g.owl} demo={<OwlDemo />} />
      </div>
    </section>
  );
}

type Words = { kind: string; name: string; how: string; sample: string; play: string };

function Card({ href, look, words, demo }: { href: string; look: string; words: Words; demo: ReactNode }) {
  const { t } = useT();
  const g = t.lobby.games;
  return (
    <Link href={href} className={`game-card ${look} w-[86%] shrink-0 snap-center sm:w-auto`}>
      <div className="relative h-52 overflow-hidden" aria-hidden>
        <div className="game-rays" />
        {demo}
        <span className="absolute left-4 top-3 text-xs font-semibold text-white/75">{g.example}</span>
      </div>
      <div className="relative flex flex-1 flex-col p-4 pt-3">
        <p className="text-sm font-bold text-[#ffcb61]">{words.kind}</p>
        <h3 className="font-display text-4xl font-extrabold leading-none">{words.name}</h3>
        <p className="mt-2 leading-snug">{words.how}</p>
        <p className="num mt-2 text-sm text-white/75">{words.sample}</p>
        <Magnet className="mt-4">
          <span className="btn btn-primary w-full text-lg">{words.play} →</span>
        </Magnet>
        <p className="num mt-3 flex flex-wrap justify-between gap-x-3 text-xs text-white/75">
          {g.facts.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </p>
      </div>
    </Link>
  );
}

/** Milliseconds since the demo came on screen; stands still off screen and for people who want less motion. */
function useDemoClock(ref: RefObject<HTMLElement | null>, step: number) {
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    if (!ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const watch = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (e.isIntersecting) timer = setInterval(() => setMs((x) => (x ?? 0) + step), step);
    });
    watch.observe(ref.current);
    return () => {
      clearInterval(timer);
      watch.disconnect();
    };
  }, [ref, step]);
  return ms;
}

const STAKE = 10;
const HOLD_MS = 2200; // how long a result stays
const PACE = 0.00042; // e^(PACE × ms), faster than the real game so a round fits the card
const LEAPS = [
  { end: 2.4, out: true },
  { end: 1.7, out: false },
  { end: 4.2, out: true },
].map((l) => ({ ...l, ms: Math.log(l.end) / PACE }));
const LEAPS_MS = LEAPS.reduce((a, l) => a + l.ms + HOLD_MS, 0);

function LionDemo() {
  const { t } = useT();
  const g = t.lobby.games.lion;
  const ref = useRef<HTMLDivElement>(null);
  const clock = useDemoClock(ref, 80);

  let left = clock === null ? LEAPS[0].ms : clock % LEAPS_MS;
  let leap = LEAPS[0];
  for (leap of LEAPS) {
    if (left < leap.ms + HOLD_MS) break;
    left -= leap.ms + HOLD_MS;
  }
  const done = left >= leap.ms;
  const x = done ? leap.end : Math.exp(PACE * left);
  const late = done && !leap.out;
  const sum = done ? (leap.out ? `+${(STAKE * leap.end - STAKE).toFixed(0)}` : `−${STAKE}`) : (STAKE * x).toFixed(2);

  return (
    <div ref={ref} className="absolute inset-0">
      <div className={`absolute -bottom-3 -right-3 w-[80%] ${late ? "game-late" : ""}`}>
        <Image src="/lion-leap.png" alt="" width={450} height={280} className={`game-lion-img h-auto w-full ${done ? "" : "game-run"}`} />
      </div>
      <div className="absolute left-4 top-8 [text-shadow:0_2px_12px_rgba(60,0,0,0.6)]">
        <p className={`num font-display text-6xl font-extrabold leading-none ${late ? "text-[#ffb3a6]" : done ? "text-[#8dffbf]" : ""}`}>{x.toFixed(2)}x</p>
        <p className="num mt-1 font-bold">{sum} tUSD</p>
        <p className="text-sm font-semibold">{done ? (late ? g.late : g.out) : "\u00a0"}</p>
      </div>
    </div>
  );
}

// Positions in /oracle-reel.webp; the texts match the pay table in lib/oracle/slot.ts.
const SPINS = [
  { reels: [7, 7, 7], text: "whales" },
  { reels: [1, 5, 2], text: "nothing" },
  { reels: [9, 9, 9], text: "books" },
] as const;
const LANDS = [900, 1300, 1700]; // when each reel stops
const SPIN_MS = 4600;
const BLUR = [0, 5, 2, 7, 1, 9];

function OwlDemo() {
  const { t } = useT();
  const g = t.lobby.games.owl;
  const ref = useRef<HTMLDivElement>(null);
  const clock = useDemoClock(ref, 100);
  const ms = clock ?? SPIN_MS - 1;
  const spin = SPINS[Math.floor(ms / SPIN_MS) % SPINS.length];
  const into = ms % SPIN_MS;
  const done = into >= LANDS[2] + 200;
  const hit = done && spin.text !== "nothing";

  return (
    <div ref={ref} className="absolute inset-0">
      <Image src="/owl-noble.webp" alt="" width={640} height={586} className="game-hover absolute -right-6 top-1 h-[104%] w-auto max-w-none" />
      <div className="absolute bottom-3 left-4 w-[62%]">
        <div className="grid grid-cols-3 gap-1.5">
          {spin.reels.map((s, r) => (
            <div key={r} className="game-reel aspect-square p-1">
              {into < LANDS[r] ? (
                <div className="oracle-spin">
                  {[...BLUR, ...BLUR].map((b, i) => (
                    <Sym key={i} s={b} />
                  ))}
                </div>
              ) : (
                <div className={hit ? "oracle-hit" : "oracle-land"}>
                  <Sym s={s} />
                </div>
              )}
            </div>
          ))}
        </div>
        <p className={`mt-1.5 rounded-lg bg-[#0c0826]/80 px-2 py-1 text-center text-sm font-bold ${hit ? "text-[#ffcb61]" : "text-white/80"}`}>{done ? g[spin.text] : "…"}</p>
      </div>
    </div>
  );
}

const Sym = ({ s }: { s: number }) => <span className="oracle-sym" style={{ backgroundPosition: `${(s / 9) * 100}% 0` }} />;
