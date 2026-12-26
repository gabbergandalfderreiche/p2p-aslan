"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Address } from "viem";
import { useConnection, useDisconnect } from "wagmi";
import { useConnectModal } from "./ConnectModal";
import { Magnet } from "./motion/Magnet";
import { fmtUsd, TOKEN_SYMBOL, useTokenBalance } from "@/lib/bets";
import { addressUrl } from "@/lib/network";
import { useT } from "@/i18n/client";

function short(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/** Header button: opens the sign-in dialog, or the account menu once signed in. */
export function ConnectButton() {
  const { t } = useT();
  const { address, isConnected } = useConnection();
  const { open } = useConnectModal();

  if (isConnected && address) return <AccountMenu address={address} />;
  return (
    <Magnet>
      <button className="btn btn-primary !py-2 text-sm" onClick={open}>
        {t.connect.login}
      </button>
    </Magnet>
  );
}

/** Balance, address and sign-out; the panel grows out of the button. */
function AccountMenu({ address }: { address: Address }) {
  const { t, path } = useT();
  const m = t.connect.menu;
  const disconnect = useDisconnect();
  const balance = useTokenBalance(address);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the explorer link below still shows the full address.
    }
  }

  const url = addressUrl(address);
  const item = "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-surface-2";
  return (
    <div ref={root} className="relative">
      <button ref={button} type="button" className="btn btn-ghost !py-2 text-sm" aria-expanded={open} aria-controls="account-menu" aria-label={`${m.label}, ${short(address)}`} onClick={() => setOpen(!open)}>
        <span className="h-2 w-2 rounded-full bg-good" />
        <span className="num">{short(address)}</span>
      </button>
      <div id="account-menu" inert={!open} data-open={open} className="menu card absolute right-0 top-[calc(100%+0.5rem)] w-64 p-2 shadow-[0_16px_50px_rgba(0,0,0,0.45)]">
        <div className="px-3 pb-3 pt-2">
          <div className="text-xs text-muted">{t.app.wallet.balance}</div>
          <div className="num font-display text-2xl font-extrabold">
            {balance.data === undefined ? "…" : fmtUsd(balance.data)} <span className="text-sm text-muted">{TOKEN_SYMBOL}</span>
          </div>
        </div>
        <Link href={path("/app")} className={item} onClick={() => setOpen(false)}>
          {t.lobby.nav.mine}
        </Link>
        <button type="button" className={item} onClick={copy}>
          <span aria-live="polite">{copied ? m.copied : m.copy}</span>
        </button>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className={item}>
            {m.explorer}
          </a>
        )}
        <button type="button" className={`${item} text-bad`} onClick={() => disconnect.mutate()}>
          {t.connect.logout}
        </button>
      </div>
    </div>
  );
}
