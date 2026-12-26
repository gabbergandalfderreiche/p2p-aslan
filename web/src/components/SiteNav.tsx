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
  lion: icon(<path d="M3 20C10 20 15 15 18 5M18 5l-4.5 2M18 5l2.5 4.5" />),
  oracle: icon(<path d="M12 6c-2-1.7-5-2-9-2v14c4 0 7 .3 9 2 2-1.7 5-2 9-2V4c-4 0-7 .3-9 2zM12 6v14" />),
};

/** Already on this page: go back up, like a tab in an app. */
const toTop = () => window.scrollTo({ top: 0 });

function useItems() {
  const { t, path } = useT();
  const pathname = usePathname() ?? "";
  const n = t.lobby.nav;
  const g = t.lobby.games;
  return [
    { href: path(), label: n.bets, short: n.bets, icon: ICONS.bets },
    { href: path("/open-bets"), label: n.openLong, short: n.open, icon: ICONS.open },
    { href: path("/lion-den"), label: g.lion.name, short: g.lion.name, icon: ICONS.lion },
    { href: path("/oracle"), label: g.owl.name, short: g.owl.name, icon: ICONS.oracle },
    { href: path("/app"), label: n.mine, short: n.mine, icon: ICONS.mine },
  ].map((x) => ({ ...x, active: pathname === x.href }));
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
          onClick={x.active ? toTop : undefined}
          aria-current={x.active ? "page" : undefined}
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
    <nav aria-label={t.lobby.nav.main} data-glide className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {useItems().map((x) => (
        <Link
          key={x.href}
          href={x.href}
          onClick={x.active ? toTop : undefined}
          aria-current={x.active ? "page" : undefined}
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
