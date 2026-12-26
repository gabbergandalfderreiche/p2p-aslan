"use client";

import { useLayoutEffect, useRef } from "react";

type Box = { x: number; y: number; w: number; h: number };

const kept = new Map<string, Box>();
const local = new WeakMap<Element, Box>();

/**
 * Marker of the active item. Put it inside that item (`relative isolate`), and the items inside a
 * `data-glide` element: it slides over from the item that was active before. With `keep` it remembers
 * the spot across pages, for menus that are mounted anew on every page.
 */
export function Pill({ className, keep }: { className: string; keep?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const group = el?.closest("[data-glide]");
    if (!el || !group) return;
    const a = el.getBoundingClientRect();
    if (a.width === 0) return; // this menu is hidden at the current screen size
    const g = group.getBoundingClientRect();
    const to = { x: a.left - g.left + group.scrollLeft, y: a.top - g.top, w: a.width, h: a.height };
    const from = keep ? kept.get(keep) : local.get(group);
    if (keep) kept.set(keep, to);
    else local.set(group, to);
    if (!from || (from.x === to.x && from.y === to.y) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [
        { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.w / to.w}, ${from.h / to.h})` },
        { transform: "none" },
      ],
      { duration: 320, easing: "cubic-bezier(0.25, 1.15, 0.4, 1)" },
    );
  }, [keep]);
  return <span ref={ref} aria-hidden className={`pointer-events-none absolute -z-10 origin-top-left ${className}`} />;
}
