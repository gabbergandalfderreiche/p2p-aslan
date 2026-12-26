"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Pill } from "./motion/Pill";
import { useT } from "@/i18n/client";

const icon = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
const ICONS = {
  bets: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 8l3.8 2.8-1.5 4.4H9.7l-1.5-4.4zM12 3v5M20.6 9.6l-4.8 1.2M17.3 19.3l-3-4.1M6.7 19.3l3-4.1M3.4 9.6l4.8 1.2" /></>),
  open: icon(<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />),
  mine: icon(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.2-4 4-5.5 7.5-5.5s6.3 1.5 7.5 5.5" /></>),
  casino: icon(<><rect x="4" y="4" width="16" height="16" rx="3.5" /><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="2.6" /></>),
};

/** Already on this page: go back up, like a tab in an app. */
const toTop = () => window.scrollTo({ top: 0 });

function useItems() {
  const { t, path } = useT();
  const pathname = usePathname() ?? "";
  const n = t.lobby.nav;
  return [
    { href: path(), label: n.bets, short: n.bets, icon: ICONS.bets },
    { href: path("/open-bets"), label: n.openLong, short: n.open, icon: ICONS.open },
    { href: path("/app"), label: n.mine, short: n.mine, icon: ICONS.mine },
    // Betting comes first: both games against the house sit behind this one entry.
    { href: path("/casino"), label: n.games, short: n.games, icon: ICONS.casino, also: [path("/lion-den"), path("/oracle")] },
  ].map((x) => ({ ...x, here: pathname === x.href, active: pathname === x.href || Boolean(x.also?.includes(pathname)) }));
}

/** Main links in the header, from tablets up. */
export function TopNav() {
  const { t } = useT();
  return (
    <nav aria-label={t.lobby.nav.main} data-glide className="hidden items-center gap-1 md:flex">
      {useItems().map((x) => (
        <Link
          key={x.href}
          href={x.href}
          onClick={x.here ? toTop : undefined}
          aria-current={x.here ? "page" : x.active || undefined}
          className={`relative isolate whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${x.active ? "text-ink" : "text-muted hover:text-ink"}`}
        >
          {x.active && <Pill keep="top" className="inset-0 rounded-lg bg-surface-2" />}
          {x.label}
        </Link>
      ))}
    </nav>
  );
}

/** The same links as a bar at the bottom of the screen on phones. */
export function BottomNav() {
  const { t } = useT();
  return (
    <nav aria-label={t.lobby.nav.main} data-glide className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {useItems().map((x) => (
        <Link
          key={x.href}
          href={x.href}
          onClick={x.here ? toTop : undefined}
          aria-current={x.here ? "page" : x.active || undefined}
          className={`relative isolate flex min-w-0 flex-col items-center gap-1 px-0.5 py-2 text-[11px] font-semibold ${x.active ? "text-accent-ink" : "text-muted"}`}
        >
          {x.active && <Pill keep="bottom" className="inset-x-2 inset-y-1 rounded-xl bg-accent/15" />}
          {x.icon}
          <span className="max-w-full truncate">{x.short}</span>
        </Link>
      ))}
    </nav>
  );
}
