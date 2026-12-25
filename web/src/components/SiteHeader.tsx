"use client";

import Link from "next/link";
import { useConnection } from "wagmi";
import { Logo } from "./Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ConnectButton } from "./ConnectButton";
import { TopNav } from "./SiteNav";
import { fmtUsd, TOKEN_SYMBOL, useTokenBalance } from "@/lib/bets";
import { useT } from "@/i18n/client";

/** Sticky header: on app pages with balance and sign-in button, elsewhere with a link to the lobby. */
export function SiteHeader({ app = false }: { app?: boolean }) {
  const { t, path } = useT();
  const { address } = useConnection();
  const balance = useTokenBalance(address);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-[86rem] items-center gap-3 px-3 sm:px-4">
        <Logo />
        <TopNav />
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          {app && address && balance.data !== undefined && (
            <Link href={path("/app")} className="num hidden whitespace-nowrap text-sm font-bold text-accent-ink sm:inline" title={t.app.wallet.balance}>
              {fmtUsd(balance.data)} {TOKEN_SYMBOL}
            </Link>
          )}
          {app ? (
            <ConnectButton />
          ) : (
            <Link href={path()} className="btn btn-primary !py-2 text-sm">
              {t.nav.openApp}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
