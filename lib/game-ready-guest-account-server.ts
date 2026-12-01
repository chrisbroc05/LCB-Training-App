import "server-only";

import { randomBytes } from "crypto";
import { hash } from "bcryptjs";
import { createClinicSetPasswordToken } from "@/lib/clinics-account-server";
import { GAME_READY_GUIDE_PATH, GAME_READY_RESOURCE_SLUG } from "@/lib/game-ready-shared";
import { createGameReadyAccessToken } from "@/lib/game-ready-access-token";
import { LEGAL_DOCS_VERSION } from "@/lib/legal-shared";
import { normalizeLeadEmail } from "@/lib/leads-shared";
import { isTestAccountEmail } from "@/lib/test-account-shared";
import { prisma } from "@/lib/prisma";

export async function findUserIdByEmail(email: string) {
  const normalized = normalizeLeadEmail(email);
  const user = await prisma.user.findUnique({
    where: { email: normalized },
    select: { id: true },
  });
  return user?.id ?? null;
}

export async function createGameReadyGuestUser(params: { email: string; firstName: string }) {
  const email = normalizeLeadEmail(params.email);
  const firstName = params.firstName.trim() || "Player";
  const passwordHash = await hash(randomBytes(32).toString("hex"), 12);
  const acceptedAt = new Date();

  const user = await prisma.user.create({
    data: {
      email,
      password: passwordHash,
      name: firstName,
      playerFirstName: firstName,
      playerLastName: "Player",
      accountRole: "PLAYER",
      membershipTier: "FREE",
      signupDate: acceptedAt,
      termsVersion: LEGAL_DOCS_VERSION,
      termsAcceptedAt: acceptedAt,
      acceptedByName: firstName,
      acceptedAsParent: false,
      isTestAccount: isTestAccountEmail(email),
    },
    select: { id: true, email: true },
  });

  return user;
}

export async function buildGameReadySetPasswordUrlWithGuideCallback(userId: string, guideEmail: string) {
  const guideToken = createGameReadyAccessToken({
    email: guideEmail,
    resourceSlug: GAME_READY_RESOURCE_SLUG,
  });
  const callbackUrl = `${GAME_READY_GUIDE_PATH}?token=${encodeURIComponent(guideToken)}`;
  const token = await createClinicSetPasswordToken(userId);
  const resetUrl = new URL(token.resetUrl);
  resetUrl.searchParams.set("callbackUrl", callbackUrl);
  return resetUrl.toString();
}

export async function ensureGameReadyBuyerAccount(params: {
  buyerEmail: string;
  firstName: string;
}): Promise<{ userId: string; setPasswordUrl: string | null; createdAccount: boolean }> {
  const existingUserId = await findUserIdByEmail(params.buyerEmail);
  if (existingUserId) {
    return { userId: existingUserId, setPasswordUrl: null, createdAccount: false };
  }

  const user = await createGameReadyGuestUser({
    email: params.buyerEmail,
    firstName: params.firstName,
  });
  const setPasswordUrl = await buildGameReadySetPasswordUrlWithGuideCallback(user.id, user.email);
  return { userId: user.id, setPasswordUrl, createdAccount: true };
}