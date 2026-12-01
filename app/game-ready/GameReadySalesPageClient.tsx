"use client";

import { useState } from "react";
import DigitalProductSalesFinalNotice from "@/app/resources/DigitalProductSalesFinalNotice";
import ResourceLeadModal from "@/app/resources/ResourceLeadModal";
import {
  followResourceLeadAction,
  postResourceLeadAction,
  readLeadIdFromCookie,
} from "@/lib/resources-lead-client";
import {
  GAME_READY_LEAD_SOURCE,
  GAME_READY_PRICE_DISPLAY,
  GAME_READY_RESOURCE_SLUG,
  GAME_READY_TITLE,
} from "@/lib/game-ready-shared";
import { getResourceDefinition } from "@/lib/resources-shared";

type GameReadySalesPageClientProps = {
  isLoggedIn: boolean;
};

export default function GameReadySalesPageClient({ isLoggedIn }: GameReadySalesPageClientProps) {
  const [leadOpen, setLeadOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const resource = getResourceDefinition(GAME_READY_RESOURCE_SLUG);

  const runLeadAction = async (leadId?: string) => {
    if (!resource) {
      return;
    }
    setBusy(true);
    try {
      const result = await postResourceLeadAction({
        resourceSlug: GAME_READY_RESOURCE_SLUG,
        source: GAME_READY_LEAD_SOURCE,
        ...(leadId ? { leadId } : {}),
      });
      followResourceLeadAction(result);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  };

  const handleBuy = async () => {
    if (!resource) {
      return;
    }
    if (isLoggedIn) {
      await runLeadAction();
      return;
    }
    const leadId = readLeadIdFromCookie();
    if (leadId) {
      await runLeadAction(leadId);
      return;
    }
    setLeadOpen(true);
  };

  if (!resource) {
    return null;
  }

  return (
    <>
      <section className="rounded-2xl border border-[#52B788]/40 bg-[#0d1c31] p-6 text-center shadow-lg shadow-black/20 sm:p-8">
        <p className="text-xl font-semibold text-white">{GAME_READY_TITLE}</p>
        <p className="mt-2 text-sm font-medium text-[#52B788]">{GAME_READY_PRICE_DISPLAY}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleBuy()}
          className="mt-6 min-h-[52px] w-full max-w-md rounded-full bg-[#2D6A4F] py-3.5 text-sm font-semibold text-white hover:bg-[#52B788] disabled:opacity-70"
        >
          Get the Plan
        </button>
        <DigitalProductSalesFinalNotice className="mt-2 text-xs leading-relaxed text-zinc-500" />
      </section>

      {leadOpen ? (
        <ResourceLeadModal
          resource={resource}
          source={GAME_READY_LEAD_SOURCE}
          onClose={() => setLeadOpen(false)}
        />
      ) : null}
    </>
  );
}