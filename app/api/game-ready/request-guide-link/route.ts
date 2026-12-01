import { NextResponse } from "next/server";
import { emailHasActiveGameReadyPurchase } from "@/lib/game-ready-access-server";
import { GAME_READY_RESOURCE_SLUG } from "@/lib/game-ready-shared";
import { normalizeLeadEmail } from "@/lib/leads-shared";
import { PURCHASE_LINK_RECOVERY_CONFIRMATION } from "@/lib/resource-download-access-shared";
import { sendGameReadyPlanAccessLinkEmail } from "@/lib/resource-emails-server";

export async function POST(request: Request) {
  let body: { email?: string };
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const email = normalizeLeadEmail(body.email ?? "");
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
  }

  const hasPurchase = await emailHasActiveGameReadyPurchase(email);
  if (hasPurchase) {
    try {
      await sendGameReadyPlanAccessLinkEmail({ toEmail: email, resourceSlug: GAME_READY_RESOURCE_SLUG });
    } catch (err) {
      console.error("sendGameReadyPlanAccessLinkEmail failed", err);
    }
  }

  return NextResponse.json({
    ok: true,
    message: PURCHASE_LINK_RECOVERY_CONFIRMATION,
  });
}