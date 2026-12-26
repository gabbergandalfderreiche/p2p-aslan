"use client";

import Link from "next/link";
import { CreateBet } from "./CreateBet";
import { useOwnDraft } from "@/lib/ownBet";
import { useT } from "@/i18n/client";

/** Custom claims between friends; football bets are made in the lobby. */
export function NewBet() {
  const { t, path } = useT();
  const draft = useOwnDraft();
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold">{t.matches.tabCustom}</h2>
        <Link href={path()} className="text-sm font-bold text-accent-ink underline underline-offset-2">
          {t.matches.tabFootball} →
        </Link>
      </div>
      <CreateBet key={draft?.id} draft={draft} embedded />
    </section>
  );
}
