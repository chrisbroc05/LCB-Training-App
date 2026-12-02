import "server-only";

import {
  buildRecruitingHelpAlertEmailContent,
  buildRecruitingHelpPlayerDisplayName,
  shouldNotifyRecruitingHelpFirstAnswersSave,
} from "@/lib/recruiting-help-alert-shared";
import { sendNotificationEmail } from "@/lib/email-delivery-server";
import { EMAIL_REPLY_TO } from "@/lib/email-layout";
import { getPublicAppUrl } from "@/lib/public-app-url";
import { prisma } from "@/lib/prisma";

export async function maybeSendRecruitingHelpFirstAnswersAlert(params: {
  userId: string;
  previousAnswersUpdatedAt: Date | null;
  nextEnabled: boolean;
  answersSavedInRequest: boolean;
}) {
  if (
    !shouldNotifyRecruitingHelpFirstAnswersSave({
      previousAnswersUpdatedAt: params.previousAnswersUpdatedAt,
      nextEnabled: params.nextEnabled,
      answersSavedInRequest: params.answersSavedInRequest,
    })
  ) {
    return { sent: false as const };
  }

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: {
      email: true,
      playerFirstName: true,
      playerLastName: true,
      isTestAccount: true,
    },
  });

  if (!user || user.isTestAccount) {
    return { sent: false as const };
  }

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required for recruiting help alerts.");
  }

  const playerName = buildRecruitingHelpPlayerDisplayName({
    playerFirstName: user.playerFirstName,
    playerLastName: user.playerLastName,
    email: user.email,
  });
  const { subject, text } = buildRecruitingHelpAlertEmailContent({
    playerName,
    userId: params.userId,
    appBaseUrl: getPublicAppUrl(),
  });

  // Coach-facing alert: land in Chris's inbox (EMAIL_REPLY_TO), not the
  // NOTIFICATION_EMAIL send account (often a no-reply / local outbox).
  await sendNotificationEmail({
    from: fromEmail,
    to: EMAIL_REPLY_TO,
    replyTo: EMAIL_REPLY_TO,
    subject,
    text,
  });
  return { sent: true as const };
}
