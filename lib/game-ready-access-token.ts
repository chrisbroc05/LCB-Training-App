import { createHmac, timingSafeEqual } from "crypto";
import {
  decodeGameReadyAccessTokenPayload,
  encodeGameReadyAccessTokenPayload,
  type GameReadyAccessTokenPayload,
} from "@/lib/game-ready-access-token-shared";

function getGameReadyAccessSecret() {
  return process.env.NEXTAUTH_SECRET ?? "lcb-training-dev-game-ready-access";
}

function signPayload(encodedPayload: string) {
  return createHmac("sha256", getGameReadyAccessSecret()).update(encodedPayload).digest("base64url");
}

export function createGameReadyAccessToken(params: { email: string; resourceSlug: string }) {
  const payload: GameReadyAccessTokenPayload = {
    email: params.email.trim().toLowerCase(),
    resourceSlug: params.resourceSlug.trim(),
  };
  const encoded = encodeGameReadyAccessTokenPayload(payload);
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function verifyGameReadyAccessToken(token: string): GameReadyAccessTokenPayload | null {
  const separatorIndex = token.lastIndexOf(".");
  if (separatorIndex <= 0) {
    return null;
  }

  const encoded = token.slice(0, separatorIndex);
  const providedSignature = token.slice(separatorIndex + 1);
  const expectedSignature = signPayload(encoded);

  const provided = Buffer.from(providedSignature);
  const expected = Buffer.from(expectedSignature);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return null;
  }

  return decodeGameReadyAccessTokenPayload(encoded);
}