"use client";

import Link from "next/link";
import PurchaseLinkRecoveryForm from "@/app/resources/PurchaseLinkRecoveryForm";
import { GAME_READY_PATH, GAME_READY_RESOURCE_SLUG, GAME_READY_TITLE } from "@/lib/game-ready-shared";
import { PURCHASE_LINK_RECOVERY_CONFIRMATION } from "@/lib/resource-download-access-shared";

export default function GameReadyGuideAccessRecoveryClient() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-14 sm:py-20">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#52B788]">Game-Ready Hitter</p>
      <h1 className="mt-3 text-2xl font-semibold leading-tight text-white sm:text-3xl">{GAME_READY_TITLE}</h1>

      <div className="mt-10 rounded-2xl border border-[#18243a] bg-[#0b1324]/90 p-6">
        <h2 className="text-lg font-semibold text-white">Already bought this plan?</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-300">
          Enter the email you used at checkout and we&apos;ll send your guide link.
        </p>

        <PurchaseLinkRecoveryForm
          resourceSlug={GAME_READY_RESOURCE_SLUG}
          apiPath="/api/game-ready/request-guide-link"
          submitLabel="Email my guide link"
          confirmationMessage={PURCHASE_LINK_RECOVERY_CONFIRMATION}
        />
      </div>

      <p className="mt-8 text-center text-sm text-zinc-400">
        Haven&apos;t bought yet?{" "}
        <Link href={GAME_READY_PATH} className="font-semibold text-[#52B788] underline-offset-2 hover:underline">
          Get the plan
        </Link>
      </p>
    </div>
  );
}