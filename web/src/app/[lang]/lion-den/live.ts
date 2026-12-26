import { BETTING_MS, flightMs, multiplierAt, type DenState } from "@/lib/den/shared";

/**
 * How this browser reads the server's round. `offset` is the server clock minus the local clock;
 * `delay` holds the picture back by the time a crash notice needs to arrive, so the climb ends
 * exactly on the crash number. Both only change between rounds, never during a flight.
 */
export type Clock = { offset: number; delay: number };

export type Live = {
  phase: "waiting" | "betting" | "flying" | "crashed";
  multiplier: number;
  msLeft: number;
  flightMs: number;
  /** Time since the crash was shown. */
  sinceCrash: number;
};

const WAITING: Live = { phase: "waiting", multiplier: 100, msLeft: 0, flightMs: 0, sinceCrash: 0 };

/** Where the round stands on screen at `now`. Pure: the animation never decides anything. */
export function liveOf(game: DenState | null, now: number, { offset, delay }: Clock): Live {
  if (!game || !now) return WAITING;
  const into = now + offset - game.startAt;
  if (into < BETTING_MS) return { ...WAITING, phase: "betting", msLeft: Math.min(BETTING_MS, BETTING_MS - into) };
  const flight = Math.max(0, into - BETTING_MS - delay);
  if (game.crash !== null) {
    const end = flightMs(game.crash);
    if (flight >= end) return { phase: "crashed", multiplier: game.crash, msLeft: 0, flightMs: end, sinceCrash: flight - end };
  }
  return { phase: "flying", multiplier: multiplierAt(flight), msLeft: 0, flightMs: flight, sinceCrash: 0 };
}

const MIN_DELAY = 120;
const MAX_DELAY = 600;
const CUSHION = 50;
const RECENT = 6;

/** Learns `offset` and `delay` from the traffic of this browser. */
export class ClockTuner {
  private samples: { offset: number; rtt: number }[] = [];
  private late: number[] = [];

  /** A state answer: the quickest recent round trip gives the most exact clock difference. */
  answer(sent: number, received: number, s: DenState) {
    const rtt = Math.max(0, received - sent - (s.serverSent - s.serverNow));
    this.samples = [...this.samples.slice(-9), { rtt, offset: (s.serverNow - sent + (s.serverSent - received)) / 2 }];
  }

  /** A crash notice that arrived `ms` after the crash. */
  notice(ms: number) {
    this.late = [...this.late.slice(1 - RECENT), ms];
  }

  read(): Clock {
    const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    const late = this.late.length ? Math.max(...this.late) : best.rtt + CUSHION; // before the first notice: rather too long than too short
    return { offset: best.offset, delay: Math.min(MAX_DELAY, Math.max(MIN_DELAY, late + CUSHION)) };
  }
}
