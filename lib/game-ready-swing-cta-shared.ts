/**
 * Route "Send me a game at-bat" to an upload path the player can actually use.
 * Never send buyers to a locked coaching-submissions state - except Plus with
 * no reviews left, where /coaching-submissions is the extra-review offer surface.
 */

import { getReviewAllowance, type AccessUserFields } from "@/lib/access-shared";
import type { CoachingSubmissionUserFields } from "@/lib/coaching-submissions-shared";
import { FREE_SWING_FORM_PATH } from "@/lib/free-swing-flow";

export type GameReadySwingCtaOptions = {
  /** Unused purchased Extra Review credits (Plus). */
  unusedExtraReviewCredits?: number;
  /**
   * True when the Extra Review purchase offer is live in-app for this player
   * (membership levels enabled + Plus). Routes to /coaching-submissions so they
   * see CoachingMonthlyLimitPanel + ExtraReviewOffer.
   */
  extraReviewOfferAvailable?: boolean;
};

export function resolveGameReadySwingCtaHref(
  user: AccessUserFields & CoachingSubmissionUserFields,
  now = new Date(),
  options: GameReadySwingCtaOptions = {},
): string {
  const allowance = getReviewAllowance(user, now);
  const unusedExtraReviewCredits = Math.max(0, options.unusedExtraReviewCredits ?? 0);

  if (allowance.canSubmit) {
    // Unused free swing: go straight to the free upload form.
    if (allowance.kind === "free_once") {
      return FREE_SWING_FORM_PATH;
    }
    // Core (report available), Plus (monthly left), Program, All-Access, etc.
    return "/coaching-submissions";
  }

  // Plus monthly used, but they still have a purchased credit to spend.
  if (unusedExtraReviewCredits > 0) {
    return "/coaching-submissions";
  }

  // Plus monthly used: extra-review buy flow lives on coaching-submissions.
  if (allowance.kind === "in_depth_monthly") {
    return options.extraReviewOfferAvailable ? "/coaching-submissions" : "/program";
  }

  // Core with no report available (waiting on 6-week window).
  if (allowance.kind === "quick_six_weeks") {
    return "/program";
  }

  // FREE (or similar) with free swing still unused - marketing landing, not a locked hub.
  if (!user.freeSubmissionUsed) {
    return "/free-swing-breakdown";
  }

  return "/program";
}
