import "server-only";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isGameReadyIncluded, type AccessUserFields } from "@/lib/access-shared";
import { toAccessUserFields, userAccessSelect } from "@/lib/access-server";
import { verifyGameReadyAccessToken } from "@/lib/game-ready-access-token";
import {
  GAME_READY_RESOURCE_SLUG,
  isGameReadyResourceSlug,
} from "@/lib/game-ready-shared";
import { lookupResourcePurchaseForEmail } from "@/lib/resource-download-access-server";
import { normalizeLeadEmail } from "@/lib/leads-shared";
import { prisma } from "@/lib/prisma";

export async function emailHasActiveGameReadyPurchase(email: string) {
  return emailHasActiveResourcePurchase(email, GAME_READY_RESOURCE_SLUG);
}

export async function emailHasActiveResourcePurchase(email: string, resourceSlug: string) {
  const normalized = normalizeLeadEmail(email);
  const purchase = await prisma.resourcePurchase.findFirst({
    where: {
      email: normalized,
      resourceSlug,
      refundedAt: null,
    },
    select: { id: true },
  });
  return Boolean(purchase);
}

export async function userHasActiveGameReadyPurchase(userId: string) {
  const purchase = await prisma.resourcePurchase.findFirst({
    where: {
      userId,
      resourceSlug: GAME_READY_RESOURCE_SLUG,
      refundedAt: null,
    },
    select: { id: true },
  });
  return Boolean(purchase);
}

export async function userHasGameReadyAdminGrant(userId: string) {
  const grant = await prisma.userGameReadyGrant.findUnique({
    where: { userId },
    select: { id: true },
  });
  return Boolean(grant);
}

export async function userHasGameReadyAccess(userId: string, email: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userAccessSelect,
  });
  if (user && isGameReadyIncluded(toAccessUserFields(user))) {
    return true;
  }
  if (await userHasGameReadyAdminGrant(userId)) {
    return true;
  }
  if (await userHasActiveGameReadyPurchase(userId)) {
    return true;
  }
  if (email && (await emailHasActiveGameReadyPurchase(email))) {
    return true;
  }
  return false;
}

export async function resolveGameReadyAccessEmail(params: {
  token?: string | null;
  sessionEmail?: string | null;
  sessionUserId?: string | null;
  access?: AccessUserFields | null;
}): Promise<string | null> {
  const token = params.token?.trim();
  if (token) {
    const payload = verifyGameReadyAccessToken(token);
    if (!payload || !isGameReadyResourceSlug(payload.resourceSlug)) {
      return null;
    }
    if (params.access && isGameReadyIncluded(params.access)) {
      return params.sessionEmail?.trim().toLowerCase() ?? payload.email;
    }
    if (params.sessionUserId) {
      if (await userHasGameReadyAdminGrant(params.sessionUserId)) {
        const user = await prisma.user.findUnique({
          where: { id: params.sessionUserId },
          select: { email: true },
        });
        return user?.email?.toLowerCase() ?? null;
      }
      if (await userHasActiveGameReadyPurchase(params.sessionUserId)) {
        const user = await prisma.user.findUnique({
          where: { id: params.sessionUserId },
          select: { email: true },
        });
        return user?.email?.toLowerCase() ?? null;
      }
    }
    const allowed = await emailHasActiveResourcePurchase(payload.email, payload.resourceSlug);
    return allowed ? payload.email : null;
  }

  if (params.access && isGameReadyIncluded(params.access)) {
    const sessionEmail = params.sessionEmail?.trim().toLowerCase();
    return sessionEmail ?? null;
  }

  const sessionUserId = params.sessionUserId?.trim();
  if (sessionUserId) {
    const grant = await prisma.userGameReadyGrant.findUnique({
      where: { userId: sessionUserId },
      select: { id: true },
    });
    if (grant) {
      const user = await prisma.user.findUnique({
        where: { id: sessionUserId },
        select: { email: true },
      });
      return user?.email?.toLowerCase() ?? null;
    }

    if (await userHasActiveGameReadyPurchase(sessionUserId)) {
      const user = await prisma.user.findUnique({
        where: { id: sessionUserId },
        select: { email: true },
      });
      return user?.email?.toLowerCase() ?? null;
    }
  }

  const sessionEmail = params.sessionEmail?.trim().toLowerCase();
  if (sessionEmail && (await emailHasActiveGameReadyPurchase(sessionEmail))) {
    return sessionEmail;
  }

  return null;
}

export async function assertGameReadyAccessFromRequest(params: { token?: string | null }) {
  const session = await getServerSession(authOptions);
  let access: AccessUserFields | null = null;
  if (session?.user?.id) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: userAccessSelect,
    });
    if (user) {
      access = toAccessUserFields(user);
    }
  }
  return resolveGameReadyAccessEmail({
    token: params.token,
    sessionEmail: session?.user?.email ?? null,
    sessionUserId: session?.user?.id ?? null,
    access,
  });
}

export type GameReadyPdfDownloadGate =
  | { kind: "allow" }
  | { kind: "invalid" | "refunded" | "not_authorized" };

export async function resolveGameReadyPdfDownloadGate(params: {
  token?: string | null;
}): Promise<GameReadyPdfDownloadGate> {
  const session = await getServerSession(authOptions);
  const token = params.token?.trim();

  let access: AccessUserFields | null = null;
  if (session?.user?.id) {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: userAccessSelect,
    });
    if (user) {
      access = toAccessUserFields(user);
    }
  }

  if (token) {
    const payload = verifyGameReadyAccessToken(token);
    if (!payload || !isGameReadyResourceSlug(payload.resourceSlug)) {
      return { kind: "invalid" };
    }
    const lookup = await lookupResourcePurchaseForEmail(payload.email, payload.resourceSlug);
    if (lookup.purchaseRefunded) {
      return { kind: "refunded" };
    }
    if (lookup.purchaseActive) {
      return { kind: "allow" };
    }
  }

  const allowedEmail = await resolveGameReadyAccessEmail({
    token: token ?? null,
    sessionEmail: session?.user?.email ?? null,
    sessionUserId: session?.user?.id ?? null,
    access,
  });
  if (allowedEmail) {
    return { kind: "allow" };
  }

  return token ? { kind: "not_authorized" } : { kind: "invalid" };
}