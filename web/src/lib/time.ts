"use client";

import { useSyncExternalStore } from "react";

const STEP = 15; // seconds; the snapshot only changes every step, so React sees a stable value

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, STEP * 1000);
  return () => clearInterval(id);
}

const snapshot = () => Math.floor(Date.now() / 1000 / STEP) * STEP;

/** Current unix time in seconds, updated every 15 s. 0 during the server render. */
export function useNow() {
  return useSyncExternalStore(subscribe, snapshot, () => 0);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Unix seconds -> value for <input type="datetime-local"> in the visitor's time zone. */
export function toLocalInput(sec: number) {
  const d = new Date(sec * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value -> unix seconds (0 if empty or invalid). */
export function fromLocalInput(value: string) {
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}

export function fmtDate(sec: number, locale: string) {
  return new Date(sec * 1000).toLocaleString(locale === "de" ? "de-CH" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const tag = (locale: string) => (locale === "de" ? "de-CH" : "en-GB");
export const startOfDay = (sec: number) => new Date(sec * 1000).setHours(0, 0, 0, 0);

/** "18:30" */
export const fmtClock = (sec: number, locale: string) => new Date(sec * 1000).toLocaleTimeString(tag(locale), { hour: "2-digit", minute: "2-digit" });

/** "Heute", "Morgen" or "Samstag, 2. Januar" for the day a moment falls on. */
export function fmtDay(sec: number, now: number, locale: string, words: { today: string; tomorrow: string }) {
  const off = Math.round((startOfDay(sec) - startOfDay(now)) / 86_400_000);
  if (off === 0) return words.today;
  if (off === 1) return words.tomorrow;
  return new Date(sec * 1000).toLocaleDateString(tag(locale), { weekday: "long", day: "numeric", month: "long" });
}

/** "Heute, 18:30" */
export const fmtWhen = (sec: number, now: number, locale: string, words: { today: string; tomorrow: string }) =>
  `${fmtDay(sec, now, locale, words)}, ${fmtClock(sec, locale)}`;
