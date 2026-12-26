"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { DenState } from "@/lib/den/shared";
import { useT } from "@/i18n/client";
import { liveOf, type Clock, type Live } from "./live";
import { Scene } from "./scene";

const fmt = (h: number) => (h / 100).toFixed(2);

const words = (live: Live) =>
  live.phase === "waiting" ? "" : live.phase === "betting" ? `${(live.msLeft / 1000).toFixed(1)}s` : live.phase === "flying" ? `${fmt(live.multiplier)}x` : `@ ${fmt(live.multiplier)}x`;

/**
 * The game field: countdown between rounds, the climbing curve with the lion running on its tip (it
 * grows with the multiplier and catches fire from 10x), and a red crash where it is thrown off.
 * Curve, lion and number are drawn together once per screen refresh, without React in between.
 */
export const LiveGraph = memo(function LiveGraph({
  game,
  clock,
  cashedAt,
  lostStake,
  lastCrash,
}: {
  game: DenState | null;
  clock: Clock;
  cashedAt: number | null;
  lostStake: string | null;
  lastCrash: number | null;
}) {
  const { t } = useT();
  const g = t.den;
  const [phase, setPhase] = useState<Live["phase"]>("waiting");
  const [rage, setRage] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const number = useRef<HTMLDivElement>(null);
  const latest = useRef({ game, clock });
  useEffect(() => {
    latest.current = { game, clock };
  }, [game, clock]);

  useEffect(() => {
    const box = field.current;
    const el = canvas.current;
    const out = number.current;
    if (!box || !el || !out) return;
    const scene = new Scene(el, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const size = new ResizeObserver(([e]) => scene.resize(e.contentRect.width, e.contentRect.height));
    size.observe(box);
    let id = 0;
    const loop = () => {
      const { game, clock } = latest.current;
      const now = Date.now();
      const live = liveOf(game, now, clock);
      scene.draw(live, now, game?.startAt ?? 0);
      const text = words(live);
      if (out.textContent !== text) out.textContent = text;
      const look = live.phase === "flying" && live.multiplier >= 200 ? "good" : live.phase;
      if (out.dataset.look !== look) out.dataset.look = look;
      setPhase(live.phase); // no update while it stays the same
      setRage(live.phase === "flying" && live.multiplier >= 1000);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      size.disconnect();
      scene.close();
    };
  }, []);

  const crashed = phase === "crashed";
  return (
    <div ref={field} className={`den-field relative h-[17rem] select-none overflow-hidden rounded-[22px] text-white sm:h-[30rem] ${crashed ? "den-shake" : ""}`}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <div className={`den-heat pointer-events-none absolute inset-0 ${rage ? "den-heat-on" : ""}`} aria-hidden />
      {crashed && <div key={game?.round} className="den-flash pointer-events-none absolute inset-0" aria-hidden />}

      {/* Top left: the curve climbs to the right, so number and lion never cover each other. */}
      <div className="pointer-events-none relative flex flex-col items-start px-4 pt-4 sm:px-8 sm:pt-7">
        {phase === "waiting" && <div className="font-display text-2xl font-extrabold opacity-80">{g.connecting}</div>}
        {phase === "betting" && <div className="text-sm font-bold uppercase tracking-widest opacity-80">{g.nextRound}</div>}
        {crashed && <div className="den-pop font-display text-xl font-extrabold uppercase tracking-wide text-[#ff5a4e] sm:text-3xl">{g.roaredTitle}</div>}
        {/* The loop above writes the number, in the same frame as the curve. */}
        <div ref={number} className="den-number num font-display text-5xl font-extrabold leading-none sm:text-8xl" />
        {phase === "betting" && (
          <>
            <div className="mt-2 rounded-full bg-black/35 px-4 py-1 text-sm font-bold">{g.placeBets}</div>
            {lastCrash !== null && <div className="mt-3 text-sm font-bold text-[#ff5a4e]">{g.lastRound(fmt(lastCrash))}</div>}
          </>
        )}
        {(phase === "flying" || crashed) && cashedAt !== null && (
          <div className="mt-3 rounded-full bg-good px-4 py-1.5 text-base font-extrabold">{g.cashedOut(fmt(cashedAt))}</div>
        )}
        {crashed && lostStake && <div className="mt-3 rounded-full bg-[#ff5a4e] px-4 py-1.5 text-base font-extrabold">{g.youLost(lostStake)}</div>}
      </div>
    </div>
  );
});
