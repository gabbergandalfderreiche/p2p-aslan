"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

const REACH = 7; // px at the edge of the button

/** Lets a button lean towards the mouse. Mouse only: never on touch screens or with reduced motion. */
export function Magnet({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const box = useRef<DOMRect | null>(null);

  function enter(e: PointerEvent) {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    box.current = e.currentTarget.getBoundingClientRect();
  }
  function move(e: PointerEvent) {
    const b = box.current;
    if (!b || !ref.current) return;
    const x = ((e.clientX - b.left) / b.width - 0.5) * 2 * REACH;
    const y = ((e.clientY - b.top) / b.height - 0.5) * 2 * REACH;
    ref.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  function leave() {
    box.current = null;
    if (ref.current) ref.current.style.transform = "";
  }

  // The outer element stays put, so the button can't run away from the mouse.
  return (
    <span className={`block ${className}`} onPointerEnter={enter} onPointerMove={move} onPointerLeave={leave}>
      <span ref={ref} className="magnet block">
        {children}
      </span>
    </span>
  );
}
