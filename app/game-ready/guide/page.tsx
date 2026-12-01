import type { Metadata } from "next";
import GameReadyGuideAccessRecoveryClient from "@/app/game-ready/GameReadyGuideAccessRecoveryClient";
import GameReadyGuidePageClient from "@/app/game-ready/GameReadyGuidePageClient";
import { createGameReadyAccessToken } from "@/lib/game-ready-access-token";
import { assertGameReadyAccessFromRequest } from "@/lib/game-ready-access-server";
import { loadGameReadyGuidePageData } from "@/lib/game-ready-guide-page-server";
import { GAME_READY_RESOURCE_SLUG, GAME_READY_TITLE } from "@/lib/game-ready-shared";
import { buildPublicPageMetadata } from "@/lib/public-seo";

type GameReadyGuidePageProps = {
  searchParams: Promise<{ token?: string }>;
};

export const metadata: Metadata = {
  ...buildPublicPageMetadata({
    path: "/game-ready/guide",
    title: `${GAME_READY_TITLE} Guide | LCB Training`,
    description:
      "Your private Game-Ready Hitter guide with approach-by-count videos, the 7-day practice plan, and PDF download.",
  }),
  robots: { index: false, follow: false },
};

export default async function GameReadyGuidePage({ searchParams }: GameReadyGuidePageProps) {
  const { token } = await searchParams;

  const accessEmail = await assertGameReadyAccessFromRequest({
    token: token ?? null,
  });

  if (!accessEmail) {
    return <GameReadyGuideAccessRecoveryClient />;
  }

  const accessToken =
    token?.trim() || createGameReadyAccessToken({ email: accessEmail, resourceSlug: GAME_READY_RESOURCE_SLUG });

  const pageData = await loadGameReadyGuidePageData();

  return (
    <GameReadyGuidePageClient
      accessToken={accessToken}
      initialProgress={pageData.progress}
      canSaveProgress={pageData.canSaveProgress}
      swingCtaHref={pageData.swingCtaHref}
      isLoggedIn={pageData.isLoggedIn}
    />
  );
}
