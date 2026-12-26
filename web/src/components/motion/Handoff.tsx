"use client";

import { useEffect, useState, type ReactNode } from "react";

const FADE_MS = 280;

/** Placeholder that cross-fades into the real content. Content that is there from the start just shows. */
export function Handoff({ ready, skeleton, children }: { ready: boolean; skeleton: ReactNode; children: ReactNode }) {
  const [gone, setGone] = useState(ready);
  useEffect(() => {
    if (!ready || gone) return;
    const timer = setTimeout(() => setGone(true), FADE_MS);
    return () => clearTimeout(timer);
  }, [ready, gone]);

  if (ready && gone) return children;
  return (
    <div className="relative" aria-busy={!ready}>
      {ready && <div className="handoff-in">{children}</div>}
      <div aria-hidden className={ready ? "handoff-out pointer-events-none absolute inset-0 overflow-hidden" : ""}>
        {skeleton}
      </div>
    </div>
  );
}

/** Grey blocks in the shape of a list. */
export function Rows({ count, className }: { count: number; className: string }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`skeleton ${className}`} />
      ))}
    </div>
  );
}
