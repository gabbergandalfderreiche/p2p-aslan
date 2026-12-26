import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { Providers } from "../providers";
import { BRAND } from "@/lib/brand";
import { LOCALES } from "@/i18n";
import { LocaleProvider } from "@/i18n/client";
import { getDictionary, getLocale } from "@/i18n/server";
import { SCROLL_INIT_SCRIPT, THEME_INIT_SCRIPT } from "@/lib/initScripts";
import "../globals.css";

const body = Barlow({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const display = Barlow_Condensed({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

// Absolute URLs for hreflang links and link previews; previews use their Vercel URL.
const siteUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : BRAND.url;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  const locale = await getLocale();
  const title = `${BRAND.name} – ${t.brand.tagline}`;
  return {
    metadataBase: new URL(siteUrl),
    title,
    description: t.brand.description,
    alternates: { languages: { de: "/de", en: "/en" } },
    openGraph: { title, description: t.brand.description, url: `/${locale}`, siteName: BRAND.name },
    // Testnet beta: keep it out of search engines until the legal questions are settled.
    robots: { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  return (
    // suppressHydrationWarning: the theme script sets data-theme on <html> before React hydrates.
    <html
      lang={locale}
      className={`${body.variable} ${display.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT + ";" + SCROLL_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <LocaleProvider locale={locale}>
          <Providers>{children}</Providers>
        </LocaleProvider>
        {/* Cookieless page-view statistics; described in the privacy policy. */}
        <Analytics />
        {/* Our own anonymous counter for all Hamstr sites, shown on hamstr.online/admin. */}
        <Script src="https://www.hamstr.online/hs.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
