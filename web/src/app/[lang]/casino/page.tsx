import type { Metadata } from "next";
import { AppFrame } from "@/components/AppFrame";
import { BRAND } from "@/lib/brand";
import { getDictionary } from "@/i18n/server";
import { GameCards } from "../lobby/GameCards";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: `${t.lobby.games.title} – ${BRAND.name}`, robots: { index: false, follow: false } };
}

/** Both games against the house in one place, so the menu needs only one entry for them. */
export default function CasinoPage() {
  return (
    <AppFrame>
      <GameCards page />
    </AppFrame>
  );
}
