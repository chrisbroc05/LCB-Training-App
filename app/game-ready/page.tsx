import type { Metadata } from "next";
import Image from "next/image";
import { getServerSession } from "next-auth";
import GameReadySalesPageClient from "@/app/game-ready/GameReadySalesPageClient";
import { authOptions } from "@/lib/auth";
import {
  GAME_READY_HERO_IMAGE_PATH,
  GAME_READY_OG_IMAGE_PATH,
  GAME_READY_PRICE_DISPLAY,
  GAME_READY_TITLE,
} from "@/lib/game-ready-shared";
import { PUBLIC_PAGE_SEO, buildPublicPageMetadata } from "@/lib/public-seo";

export const metadata: Metadata = buildPublicPageMetadata({
  path: PUBLIC_PAGE_SEO.gameReady.path,
  title: PUBLIC_PAGE_SEO.gameReady.title,
  description: PUBLIC_PAGE_SEO.gameReady.description,
  imagePath: GAME_READY_OG_IMAGE_PATH,
  imageAlt: GAME_READY_TITLE,
});

const WHATS_INSIDE = [
  "Why cage success disappears when the lights turn on",
  "The 30-second reset for a loud mind",
  "An at-bat plan for every count",
  "A simple on-deck routine",
  "A 7-day plan to make practice feel like a game",
  "A printable at-bat journal",
];

export default async function GameReadySalesPage() {
  const session = await getServerSession(authOptions);
  const isLoggedIn = Boolean(session?.user?.id);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 md:py-16">
      <header className="overflow-hidden rounded-3xl border border-[#18243a] bg-[#0b1324]/90">
        <div className="relative aspect-[16/9] w-full sm:aspect-[21/9]">
          <Image
            src={GAME_READY_HERO_IMAGE_PATH}
            alt=""
            fill
            priority
            className="object-cover object-center"
            sizes="(max-width: 768px) 100vw, 1152px"
          />
        </div>
        <div className="p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#52B788]">Hitting mindset</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight text-white sm:text-4xl">{GAME_READY_TITLE}</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-300">
            Cage rakes that disappear in games. A reset, an at-bat plan by count, a 7-day practice plan, and a
            printable journal.
          </p>
          <p className="mt-2 text-sm font-semibold text-[#52B788]">{GAME_READY_PRICE_DISPLAY}</p>
        </div>
      </header>

      <div className="mt-8 rounded-2xl border border-[#18243a] bg-[#0b1324]/80 p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-white">What&apos;s inside</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-zinc-300">
          {WHATS_INSIDE.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="mt-10">
        <GameReadySalesPageClient isLoggedIn={isLoggedIn} />
      </div>
    </div>
  );
}