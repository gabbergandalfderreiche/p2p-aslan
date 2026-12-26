"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import type { Phase } from "@/lib/useSend";
import { useT } from "@/i18n/client";

const HOLD_MS = 900;
const HINT_MS = 2500;

/**
 * Button for on-chain actions. While its action runs it shows the real step (wallet, network), then a
 * tick or a cross. With `hold` it has to be held down first; letting go cancels. Enter and Space can be
 * held too, and screen readers, which can only click, confirm with a second click.
 */
export function ActionButton({
  phase,
  onAct,
  hold = false,
  disabled = false,
  className = "",
  children,
}: {
  phase: Phase | null;
  onAct: () => unknown;
  hold?: boolean;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { t } = useT();
  const m = t.motion;
  // Several buttons can share one `phase`; only the one that was pressed shows it.
  const [mine, setMine] = useState(false);
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState<"hold" | "again" | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      clearTimeout(holdTimer.current);
      clearTimeout(hintTimer.current);
    },
    [],
  );

  const shown = mine ? phase : null;
  const off = disabled || mine;

  async function act() {
    setHolding(false);
    setHint(null);
    setMine(true);
    try {
      await onAct();
    } finally {
      setMine(false);
    }
  }
  function start() {
    if (off || holding) return;
    setHint(null);
    setHolding(true);
    holdTimer.current = setTimeout(act, HOLD_MS);
  }
  function stop() {
    if (!holding) return;
    clearTimeout(holdTimer.current);
    setHolding(false);
    showHint("hold");
  }
  function showHint(h: "hold" | "again") {
    setHint(h);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(null), HINT_MS);
  }

  const holdProps = hold && {
    onPointerDown: (e: { button: number }) => e.button === 0 && start(),
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onBlur: stop,
    onContextMenu: (e: MouseEvent) => e.preventDefault(), // long press on phones
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (!e.repeat) start();
    },
    onKeyUp: (e: KeyboardEvent) => (e.key === "Enter" || e.key === " ") && stop(),
  };

  function click(e: MouseEvent) {
    if (off) return;
    if (!hold) return void act();
    if (e.detail !== 0) return; // a real press: handled by holding
    if (hint === "again") void act();
    else showHint("again");
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled && !mine}
        aria-disabled={off || undefined}
        aria-busy={Boolean(shown) || undefined}
        data-phase={shown?.kind}
        data-holding={holding || undefined}
        onClick={click}
        {...holdProps}
        className={`btn act ${hold ? "act-hold" : ""} ${className}`}
      >
        <span className="act-fill" aria-hidden />
        {shown ? (
          <span key={shown.kind} className="act-label flex items-center justify-center gap-2">
            <PhaseIcon kind={shown.kind} />
            {shown.label}
          </span>
        ) : hold ? (
          <span className="flex flex-col items-center leading-tight">
            <span className="flex items-center gap-2">{children}</span>
            <span className="text-xs font-semibold opacity-80">{hint === "again" ? m.again : m.hold}</span>
          </span>
        ) : (
          children
        )}
      </button>
      <span role="status" className="sr-only">
        {shown?.label ?? (hint === "again" ? m.again : hint === "hold" ? m.hold : "")}
      </span>
    </>
  );
}

function PhaseIcon({ kind }: { kind: Phase["kind"] }) {
  if (kind === "done" || kind === "failed")
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="act-mark shrink-0" aria-hidden>
        <path pathLength="1" d={kind === "done" ? "M4 10.5l4 4 8-9" : "M5 5l10 10M15 5L5 15"} />
      </svg>
    );
  if (kind === "wallet")
    return (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="act-wallet shrink-0" aria-hidden>
        <path d="M3 5h14v11H3zM17 9h-4.5v3.5H17" />
      </svg>
    );
  return <span className="act-spin shrink-0" aria-hidden />;
}
