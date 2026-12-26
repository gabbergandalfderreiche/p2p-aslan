import { GROWTH } from "@/lib/den/shared";
import type { Live } from "./live";

/**
 * The game field on one canvas: grid, climbing curve, the lion on its tip, sparks and the fall.
 * React only draws the words on top, so a frame costs one canvas pass instead of a page update.
 */

const GOLD = "#f5b53a";
const GREEN = "#3ddc84";
const RED = "#ff5a4e";
const RAGE_AT = 1000; // from 10.00x the lion catches fire
const RAGE_FADE = 450;

// Sprite sheets, made from one jointed figure so no pose jumps. All cells have the same size; the
// ground line and the front paws sit at ANCHOR of a cell.
const CELL_W = 448;
const CELL_H = 280;
const COLS = 8;
const ANCHOR_X = 0.72;
const ANCHOR_Y = 0.95;
const SHEETS = {
  wait: { src: "/lion/wait.webp", frames: 24 },
  run: { src: "/lion/run.webp", frames: 32 },
  rage: { src: "/lion/rage.webp", frames: 32 },
  fall: { src: "/lion/fall.webp", frames: 16 },
  burn: { src: "/lion/burn.webp", frames: 16 },
} as const;
type Sheet = keyof typeof SHEETS;

// One gallop takes CYCLE_MS at take-off and shortens with log2 of the multiplier down to CYCLE_MIN_MS.
// Integrated over the flight time, so the legs never jump while they speed up.
const CYCLE_MS = 620;
const CYCLE_MIN_MS = 360;
const CYCLE_SLOPE = (90 * GROWTH) / Math.LN2; // ms shorter per ms of flight
const FASTEST_AT = (CYCLE_MS - CYCLE_MIN_MS) / CYCLE_SLOPE;
const WAIT_MS = 2600;
const FALL_MS = 520;

export function strides(flightMs: number) {
  const t = Math.max(0, flightMs);
  if (t < FASTEST_AT) return Math.log(CYCLE_MS / (CYCLE_MS - CYCLE_SLOPE * t)) / CYCLE_SLOPE;
  return Math.log(CYCLE_MS / CYCLE_MIN_MS) / CYCLE_SLOPE + (t - FASTEST_AT) / CYCLE_MIN_MS;
}

type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; hot: boolean };
const MAX_SPARKS = 90;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Soft round light, drawn once and stamped many times. */
function glow(inner: string, outer: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, inner);
  r.addColorStop(0.35, outer);
  r.addColorStop(1, "transparent");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export class Scene {
  private g: CanvasRenderingContext2D;
  private images = new Map<Sheet, ImageBitmap>();
  private closed = false;
  private sparks: Spark[] = [];
  private spare = 0; // fraction of a spark left over from the last frame
  private last = 0;
  private burst = 0; // round start whose crash already threw its sparks
  private w = 0;
  private h = 0;
  private dpr = 1;
  private gold = glow("#fff6d0", "rgba(245,181,58,0.65)");
  private fire = glow("#ffe9a0", "rgba(255,90,26,0.7)");
  private font: string;

  constructor(
    private canvas: HTMLCanvasElement,
    private calm: boolean,
  ) {
    this.g = canvas.getContext("2d")!;
    this.font = getComputedStyle(canvas).fontFamily;
    // The first two are on screen within seconds, the rest can follow.
    void this.load("run")
      .then(() => this.load("wait"))
      .then(() => this.load("fall"))
      .then(() => this.load("rage"))
      .then(() => this.load("burn"));
  }

  close() {
    this.closed = true;
    this.images.forEach((im) => im.close());
    this.images.clear();
  }

  private async load(sheet: Sheet) {
    if (this.closed) return;
    try {
      // A bitmap is unpacked off the main thread and stays unpacked, so no frame has to wait for it.
      const im = await createImageBitmap(await (await fetch(SHEETS[sheet].src)).blob());
      if (this.closed) im.close();
      else this.images.set(sheet, im);
    } catch {
      // Without the picture the curve still runs.
    }
  }

  resize(w: number, h: number) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  draw(live: Live, now: number, startAt: number) {
    const { g, w, h, calm } = this;
    const dt = Math.min(50, Math.max(0, now - this.last));
    this.last = now;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!w || live.phase === "waiting") return;
    g.imageSmoothingQuality = "high";

    const crashed = live.phase === "crashed";
    const flying = live.phase === "flying";
    const s = live.flightMs / 1000;
    const m = crashed ? live.multiplier / 100 : Math.exp(GROWTH * live.flightMs);
    const rage = live.multiplier >= RAGE_AT;
    const colour = crashed ? RED : m >= 2 ? GREEN : GOLD;

    // The lion grows with the multiplier: full size at 10x, a little more beyond.
    const base = clamp(w * 0.3, 140, 300);
    const lionW = base * clamp(0.72 + 0.33 * Math.log10(m), 0.72, 1.15);
    const lionH = (lionW * CELL_H) / CELL_W;

    // Axes: room for the waiting lion on the left and for the lion on the tip at the top.
    const left = base * 0.72 * ANCHOR_X + 10;
    const ground = h * 0.93;
    const plotW = w * 0.96 - left;
    const plotH = Math.min(h * 0.8, (ground - lionH * 0.95) / 0.8);
    const maxX = Math.max(10, s * 1.25);
    const maxY = Math.max(2, m * 1.25);
    const x = (sec: number) => left + (sec / maxX) * plotW;
    const y = (v: number) => ground - ((v - 1) / (maxY - 1)) * plotH;
    const at = (sec: number) => Math.exp(GROWTH * sec * 1000);
    const tipX = x(s);
    const tipY = y(m);

    this.grid(maxY, y);
    if (flying || crashed) this.curve(s, x, y, at, colour);

    // Slope at the tip, so the lion leans with the curve.
    const ds = Math.max(s * 0.02, 0.05);
    const angle = flying || crashed ? clamp(Math.atan2(tipY - y(at(Math.max(s - ds, 0))), tipX - x(Math.max(s - ds, 0)) || 1), -0.5, 0) : 0;

    if (live.phase === "betting") {
      this.shadow(left - lionW * 0.2, ground, lionW * 0.42);
      this.lion("wait", calm ? 0 : (now % WAIT_MS) / WAIT_MS, left, ground, lionW, 0, 1, true);
      this.sparks.length = 0;
      return;
    }

    if (flying) {
      if (!calm) {
        this.streaks(tipX, tipY, lionW, lionH, angle, now, rage);
        this.emit(dt, rage ? 60 : 26, tipX - lionW * 0.12, tipY, lionW, angle, rage);
      }
      const step = calm ? 0.1 : strides(live.flightMs) % 1;
      const heat = rage ? clamp((live.flightMs - Math.log(RAGE_AT / 100) / GROWTH) / RAGE_FADE, 0, 1) : 0;
      if (heat > 0) this.aura(tipX - lionW * 0.2, tipY - lionH * 0.5, lionW * 0.75, heat * (0.75 + 0.25 * Math.sin(now / 90)));
      if (heat < 1) this.lion("run", step, tipX, tipY, lionW, angle, 1);
      if (heat > 0) this.lion("rage", step, tipX, tipY, lionW, angle, heat);
    } else {
      const t = live.sinceCrash / 1000;
      if (this.burst !== startAt) {
        this.burst = startAt;
        if (!calm && t < 0.5) this.explode(tipX, tipY, rage);
      }
      this.ring(tipX, tipY, t, lionW);
      // Thrown off the tip: up a little, over, and out of the field.
      const px = tipX + lionW * 0.35 * t;
      const py = tipY - lionH * 1.5 * t + h * 1.15 * t * t;
      const fade = calm ? clamp(1 - t / 0.6, 0, 1) : clamp((h + lionH - py) / lionH, 0, 1);
      if (fade > 0) {
        const spin = calm ? 0 : t * 2.6;
        this.lion(rage ? "burn" : "fall", calm ? 0 : ((live.sinceCrash % FALL_MS) / FALL_MS), calm ? tipX : px, calm ? tipY : py, lionW, angle + spin, fade, false, true);
      }
    }
    this.fly(dt);
  }

  private grid(maxY: number, y: (v: number) => number) {
    const { g, w } = this;
    g.font = `600 12px ${this.font}`;
    g.lineWidth = 1;
    for (const v of [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000]) {
      const seen = clamp((maxY - v) / (maxY * 0.12), 0, 1);
      if (!seen) continue;
      const two = v === 2;
      g.strokeStyle = g.fillStyle = two ? GREEN : "#fff";
      g.globalAlpha = seen * (two ? 0.32 : 0.08);
      g.setLineDash(two ? [6, 6] : []);
      g.beginPath();
      g.moveTo(44, Math.round(y(v)) + 0.5);
      g.lineTo(w - 10, Math.round(y(v)) + 0.5);
      g.stroke();
      g.globalAlpha = seen * 0.55;
      if (y(v) > this.h * 0.3) g.fillText(`${v}x`, 12, y(v) + 4); // the number sits above
    }
    g.setLineDash([]);
    g.globalAlpha = 1;
  }

  private curve(s: number, x: (s: number) => number, y: (m: number) => number, at: (s: number) => number, colour: string) {
    const { g } = this;
    const steps = 48;
    const line = new Path2D();
    line.moveTo(x(0), y(1));
    for (let i = 1; i <= steps; i++) line.lineTo(x((s * i) / steps), y(at((s * i) / steps)));
    const area = new Path2D(line);
    area.lineTo(x(s), y(1));
    area.closePath();
    const fill = g.createLinearGradient(0, y(at(s)), 0, y(1) + 1);
    fill.addColorStop(0, colour);
    fill.addColorStop(1, "transparent");
    g.globalAlpha = 0.26;
    g.fillStyle = fill;
    g.fill(area);
    g.strokeStyle = colour;
    g.lineCap = g.lineJoin = "round";
    for (const [width, alpha] of [[18, 0.08], [11, 0.16], [4.5, 1]] as const) {
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.stroke(line);
    }
    g.globalAlpha = 1;
  }

  /** One pose, turned around the point it stands on (or around its middle while it falls). `blend` mixes two poses of a slow loop. */
  private lion(sheet: Sheet, phase: number, px: number, py: number, width: number, angle: number, alpha: number, blend = false, middle = false) {
    if (!this.images.has(sheet)) sheet = "run"; // still loading
    const im = this.images.get(sheet);
    if (!im) return;
    const { g } = this;
    const n = SHEETS[sheet].frames;
    const height = (width * CELL_H) / CELL_W;
    const f = phase * n;
    const i = Math.floor(f) % n;
    g.save();
    if (middle) {
      g.translate(px - width * (ANCHOR_X - 0.52), py - height * 0.42);
      g.rotate(angle);
      g.translate(-width * 0.52, -height * (ANCHOR_Y - 0.42));
    } else {
      g.translate(px, py);
      g.rotate(angle);
      g.translate(-width * ANCHOR_X, -height * ANCHOR_Y);
    }
    const put = (k: number, a: number) => {
      g.globalAlpha = a;
      g.drawImage(im, (k % COLS) * CELL_W, Math.floor(k / COLS) * CELL_H, CELL_W, CELL_H, 0, 0, width, height);
    };
    put(i, alpha);
    if (blend) put((i + 1) % n, alpha * (f - Math.floor(f)));
    g.restore();
  }

  private shadow(px: number, py: number, r: number) {
    const { g } = this;
    g.save();
    g.translate(px, py);
    g.scale(1, 0.09);
    g.fillStyle = "rgba(0,0,0,0.4)";
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** Speed lines drifting back from the lion. */
  private streaks(px: number, py: number, width: number, height: number, angle: number, now: number, rage: boolean) {
    const { g } = this;
    g.save();
    g.translate(px, py);
    g.rotate(angle);
    g.fillStyle = rage ? "#ff7a2a" : "#ffd98a";
    for (let i = 0; i < 6; i++) {
      const p = (now / (rage ? 380 : 620) + i * 0.381) % 1;
      const len = width * (0.25 + 0.3 * ((i * 0.618) % 1));
      g.globalAlpha = Math.sin(p * Math.PI) * 0.4;
      g.fillRect(-width * (0.55 + p * 0.7) - len, -height * (0.12 + 0.13 * i), len, rage ? 2.5 : 1.6);
    }
    g.restore();
  }

  private aura(px: number, py: number, r: number, alpha: number) {
    const { g } = this;
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = alpha * 0.5;
    g.drawImage(this.fire, px - r, py - r, r * 2, r * 2);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  private add(p: Spark) {
    if (this.sparks.length < MAX_SPARKS) this.sparks.push(p);
  }

  private emit(dt: number, perSecond: number, px: number, py: number, width: number, angle: number, hot: boolean) {
    this.spare += (dt / 1000) * perSecond;
    for (; this.spare >= 1; this.spare--) {
      const back = Math.random();
      const speed = width * (0.5 + Math.random() * 0.8);
      const up = hot ? Math.random() * width * 0.45 : 0; // flames also come off the mane
      this.add({
        x: px - Math.cos(angle) * back * width * 0.5 + Math.sin(angle) * up,
        y: py - Math.sin(angle) * back * width * 0.5 - Math.cos(angle) * up,
        vx: -speed * Math.cos(angle),
        vy: -speed * Math.sin(angle) - Math.random() * width * 0.35,
        age: 0,
        life: 350 + Math.random() * 450,
        size: (hot ? 5 : 3.5) + Math.random() * (hot ? 7 : 4),
        hot,
      });
    }
  }

  private explode(px: number, py: number, hot: boolean) {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 90 + Math.random() * 330;
      this.add({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, age: 0, life: 500 + Math.random() * 700, size: 5 + Math.random() * 9, hot: hot || i % 3 > 0 });
    }
  }

  private ring(px: number, py: number, t: number, width: number) {
    if (t > 0.7) return;
    const { g } = this;
    const p = t / 0.7;
    g.globalAlpha = (1 - p) * 0.8;
    g.strokeStyle = RED;
    g.lineWidth = 6 * (1 - p) + 1;
    g.beginPath();
    g.arc(px, py, width * (0.1 + 0.9 * (1 - (1 - p) ** 3)), 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  }

  /** Moves and draws the sparks. */
  private fly(dt: number) {
    const { g } = this;
    const k = dt / 1000;
    g.globalCompositeOperation = "lighter";
    this.sparks = this.sparks.filter((p) => (p.age += dt) < p.life);
    for (const p of this.sparks) {
      p.vy += 420 * k;
      p.x += p.vx * k;
      p.y += p.vy * k;
      const left = 1 - p.age / p.life;
      const r = p.size * (0.4 + 0.6 * left);
      g.globalAlpha = left;
      g.drawImage(p.hot ? this.fire : this.gold, p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }
}
