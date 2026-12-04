/**
 * Admin swing-submission helpers (client-safe).
 */

export const POSSIBLE_DUPLICATE_WINDOW_MS = 30 * 60 * 1000;

export const FREE_SWING_ALREADY_USED_MESSAGE =
  "You've already used your free swing breakdown. Coach Broc will get back to you soon.";

/** Free VIDEO submits use null track; written free uses FREE_ONCE. */
export function isFreeSwingReviewTrack(reviewTrack: string | null | undefined) {
  return reviewTrack == null || reviewTrack === "FREE_ONCE";
}

export function isPossibleDuplicateAmongSiblings(params: {
  id: string;
  userId: string;
  createdAt: Date | string;
  siblings: Array<{ id: string; userId: string; createdAt: Date | string }>;
  windowMs?: number;
}) {
  const windowMs = params.windowMs ?? POSSIBLE_DUPLICATE_WINDOW_MS;
  const createdAtMs = new Date(params.createdAt).getTime();
  if (!Number.isFinite(createdAtMs)) {
    return false;
  }

  return params.siblings.some((sibling) => {
    if (sibling.id === params.id || sibling.userId !== params.userId) {
      return false;
    }
    const siblingMs = new Date(sibling.createdAt).getTime();
    if (!Number.isFinite(siblingMs)) {
      return false;
    }
    return Math.abs(siblingMs - createdAtMs) <= windowMs;
  });
}
