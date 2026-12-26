import type { Metadata } from "next";
import { preload } from "react-dom";
import { AppFrame } from "@/components/AppFrame";
import { BRAND } from "@/lib/brand";
import { getDictionary } from "@/i18n/server";
import { LionDen } from "./LionDen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return { title: `${t.den.title} – ${BRAND.name}`, robots: { index: false, follow: false } };
}

/** The crash game: reached through the casino page or by double-clicking the lion. */
export default function LionDenPage() {
  // The lion should be there when the page is: start its first pictures with the HTML.
  preload("/lion/run.webp", { as: "fetch", crossOrigin: "anonymous" });
  return (
    <AppFrame>
      <LionDen />
    </AppFrame>
  );
}
