import Image from "next/image";
import Link from "next/link";
import { AppFrame } from "@/components/AppFrame";
import { UmaInfo } from "@/components/UmaInfo";
import { localePath } from "@/i18n";
import { getDictionary, getLocale } from "@/i18n/server";
import { Lobby } from "./lobby/Lobby";

/** Home = the betting lobby. Below it: the two games, how it works, and who decides. */
export default async function Home() {
  const t = await getDictionary();
  const locale = await getLocale();
  const h = t.home;
  const l = t.lobby;
  const games = [
    { ...l.games.lion, href: "/lion-den", img: "/lion-leap.png", bg: "bg-[linear-gradient(120deg,#2b1420,#5a2417)]" },
    { ...l.games.owl, href: "/oracle", img: "/owl-funny.png", bg: "bg-[linear-gradient(120deg,#14182f,#24345e)]" },
  ];

  return (
    <AppFrame lobby>
      <h1 className="sr-only">{h.title}</h1>
      <Lobby />

      <section className="mt-12">
        <h2 className="font-display text-2xl font-extrabold">{l.games.title}</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {games.map((g) => (
            <Link
              key={g.href}
              href={localePath(locale, g.href)}
              className={`group relative flex min-h-40 items-center overflow-hidden rounded-[14px] border border-line p-5 text-white ${g.bg}`}
            >
              <div className="relative z-10 max-w-[55%]">
                <h3 className="font-display text-3xl font-extrabold leading-none">{g.name}</h3>
                <p className="mt-2 text-sm text-white/80">{g.text}</p>
                <span className="mt-3 inline-block font-bold text-[#ffcb61]">{l.games.play} →</span>
              </div>
              <Image
                src={g.img}
                alt=""
                width={220}
                height={200}
                className="absolute bottom-0 right-2 h-[92%] w-auto max-w-[48%] object-contain transition-transform duration-300 group-hover:scale-105"
              />
            </Link>
          ))}
        </div>
      </section>

      <section id="how" className="mt-12">
        <h2 className="font-display text-2xl font-extrabold">{l.howTitle}</h2>
        <ol className="mt-4 grid gap-6 md:grid-cols-3">
          {h.steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="font-display text-4xl font-extrabold leading-none text-accent-ink">{i + 1}</span>
              <div>
                <h3 className="font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link href={localePath(locale, "/start")} className="mt-5 inline-block font-bold text-accent-ink underline underline-offset-4">
          {h.ctaGuide}
        </Link>
      </section>

      <details id="rules" className="card mt-8 p-5">
        <summary className="cursor-pointer font-bold">{l.more}</summary>
        <div className="mt-5 grid gap-8 text-sm md:grid-cols-2">
          <div>
            <h3 className="font-display text-xl font-extrabold">{h.rulesTitle}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {h.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <UmaInfo className="mt-4" />
          </div>
          <div>
            <h3 className="font-display text-xl font-extrabold">{h.factsTitle}</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {h.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
          <div className="md:col-span-2">
            <h3 className="font-display text-xl font-extrabold">{h.whyTitle}</h3>
            <p className="mt-2 max-w-3xl leading-relaxed text-muted">{h.why}</p>
          </div>
        </div>
      </details>
    </AppFrame>
  );
}
