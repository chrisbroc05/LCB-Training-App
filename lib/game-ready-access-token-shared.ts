export const GAME_READY_ACCESS_RESOURCE_SLUG = "game-ready-hitter";

export type GameReadyAccessTokenPayload = {
  email: string;
  resourceSlug: string;
};

export function encodeGameReadyAccessTokenPayload(payload: GameReadyAccessTokenPayload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeGameReadyAccessTokenPayload(
  encoded: string,
): GameReadyAccessTokenPayload | null {
  try {
    const json = Buffer.from(encoded, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as GameReadyAccessTokenPayload;
    if (
      !parsed ||
      typeof parsed.email !== "string" ||
      typeof parsed.resourceSlug !== "string"
    ) {
      return null;
    }
    return {
      email: parsed.email.trim().toLowerCase(),
      resourceSlug: parsed.resourceSlug.trim(),
    };
  } catch {
    return null;
  }
}