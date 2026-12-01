import "server-only";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { resolveEffectiveLevel, toAccessUserFields, userAccessSelect } from "@/lib/access-server";
import { countUnusedExtraReviewCredits } from "@/lib/extra-review-server";
import { getGameReadyProgressForUser } from "@/lib/game-ready-progress-server";
import { emptyGameReadyProgress, type GameReadyProgressState } from "@/lib/game-ready-progress-shared";
import { resolveGameReadySwingCtaHref } from "@/lib/game-ready-swing-cta-shared";
import { isPublicMembershipLevelsEnabled } from "@/lib/membership-levels-shared";
import { prisma } from "@/lib/prisma";

export type GameReadyGuidePageData = {
  progress: GameReadyProgressState;
  canSaveProgress: boolean;
  swingCtaHref: string;
  isLoggedIn: boolean;
};

export async function loadGameReadyGuidePageData(): Promise<GameReadyGuidePageData> {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id?.trim() ?? null;

  if (!userId) {
    return {
      progress: emptyGameReadyProgress(),
      canSaveProgress: false,
      swingCtaHref: "/free-swing-breakdown",
      isLoggedIn: false,
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...userAccessSelect,
      freeSubmissionUsed: true,
      playbookSubmissionsUsed: true,
      coachingSubmissionsUsedThisMonth: true,
      coachingSubmissionPeriod: true,
      eliteRolloverCredits: true,
    },
  });

  if (!user) {
    return {
      progress: emptyGameReadyProgress(),
      canSaveProgress: false,
      swingCtaHref: "/free-swing-breakdown",
      isLoggedIn: false,
    };
  }

  const access = toAccessUserFields(user);
  const progress = await getGameReadyProgressForUser(userId);
  const effective = resolveEffectiveLevel(access);
  const membershipLevelsLive = isPublicMembershipLevelsEnabled();
  const unusedExtraReviewCredits =
    membershipLevelsLive && effective === "PLUS"
      ? await countUnusedExtraReviewCredits(userId)
      : 0;
  const extraReviewOfferAvailable = membershipLevelsLive && effective === "PLUS";

  return {
    progress,
    canSaveProgress: true,
    swingCtaHref: resolveGameReadySwingCtaHref(
      {
        ...access,
        freeSubmissionUsed: user.freeSubmissionUsed,
        playbookSubmissionsUsed: user.playbookSubmissionsUsed,
        coachingSubmissionsUsedThisMonth: user.coachingSubmissionsUsedThisMonth,
        coachingSubmissionPeriod: user.coachingSubmissionPeriod,
        eliteRolloverCredits: user.eliteRolloverCredits,
      },
      new Date(),
      { unusedExtraReviewCredits, extraReviewOfferAvailable },
    ),
    isLoggedIn: true,
  };
}
