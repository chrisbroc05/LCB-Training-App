import "server-only";

import { sendNotificationEmail } from "@/lib/email-delivery-server";
import { EMAIL_REPLY_TO } from "@/lib/email-layout";
import { isQuickWrittenReportTrack } from "@/lib/quick-written-report-shared";
import { prisma } from "@/lib/prisma";
import {
  addChicagoCalendarDays,
  getChicagoTodayDateKey,
} from "@/lib/program-schedule";
import {
  buildSwingReportFollowupEmailContent,
  resolveSwingReportEmailDrillFields,
  swingReportPlayerFirstName,
} from "@/lib/swing-report-email-shared";
import {
  resolveSwingReportDrillHref,
  resolveSwingReportEmailRecipients,
} from "@/lib/swing-report-email-recipient-server";
import {
  getSwingReportFollowupFeatureStartAt,
  SWING_REPORT_FOLLOWUP_MAX_DAYS,
  SWING_REPORT_FOLLOWUP_MIN_DAYS,
} from "@/lib/swing-report-followup-shared";

export type SwingReportFollowupPreview = {
  submissionId: string;
  playerName: string;
  respondedAt: string;
  recipientEmails: string[];
  subject: string;
  skipReason?: string;
};

export type SwingReportFollowupSchedulerResult = {
  scanned: number;
  sent: number;
  skipped: number;
  errors: string[];
  previews: SwingReportFollowupPreview[];
  featureStartAt: string;
  window: { minDays: number; maxDays: number; chicagoToday: string };
};

async function playerUploadedSwingAfter(params: {
  userId: string;
  anchorSubmissionId: string;
  after: Date;
}) {
  const newer = await prisma.swingAnalysisSubmission.findFirst({
    where: {
      userId: params.userId,
      id: { not: params.anchorSubmissionId },
      createdAt: { gt: params.after },
    },
    select: { id: true },
  });
  return Boolean(newer);
}

async function playerMessagedCoachAfter(params: { userId: string; after: Date }) {
  const direct = await prisma.conversation.findUnique({
    where: { userId: params.userId },
    select: { id: true },
  });
  const enrollment = direct
    ? null
    : await prisma.programEnrollment.findUnique({
        where: { userId: params.userId },
        select: { conversation: { select: { id: true } } },
      });
  const conversationId = direct?.id ?? enrollment?.conversation?.id ?? null;
  if (!conversationId) {
    return false;
  }

  const message = await prisma.message.findFirst({
    where: {
      conversationId,
      fromCoach: false,
      createdAt: { gt: params.after },
    },
    select: { id: true },
  });
  return Boolean(message);
}

function isRespondedAtInFollowupWindow(respondedAt: Date, now: Date) {
  const respondedKey = getChicagoTodayDateKey(respondedAt);
  const todayKey = getChicagoTodayDateKey(now);
  const minKey = addChicagoCalendarDays(todayKey, -SWING_REPORT_FOLLOWUP_MAX_DAYS);
  const maxKey = addChicagoCalendarDays(todayKey, -SWING_REPORT_FOLLOWUP_MIN_DAYS);
  return respondedKey >= minKey && respondedKey <= maxKey;
}

export async function runSwingReportFollowupEmails(params: {
  dryRun?: boolean;
  now?: Date;
}): Promise<SwingReportFollowupSchedulerResult> {
  const dryRun = Boolean(params.dryRun);
  const now = params.now ?? new Date();
  const featureStartAt = getSwingReportFollowupFeatureStartAt();
  const chicagoToday = getChicagoTodayDateKey(now);
  const result: SwingReportFollowupSchedulerResult = {
    scanned: 0,
    sent: 0,
    skipped: 0,
    errors: [],
    previews: [],
    featureStartAt: featureStartAt.toISOString(),
    window: {
      minDays: SWING_REPORT_FOLLOWUP_MIN_DAYS,
      maxDays: SWING_REPORT_FOLLOWUP_MAX_DAYS,
      chicagoToday,
    },
  };

  // Broad UTC filter, then refine with Chicago day keys.
  const earliest = new Date(now.getTime() - (SWING_REPORT_FOLLOWUP_MAX_DAYS + 2) * 24 * 60 * 60 * 1000);
  const latest = new Date(now.getTime() - (SWING_REPORT_FOLLOWUP_MIN_DAYS - 1) * 24 * 60 * 60 * 1000);

  const candidates = await prisma.swingAnalysisSubmission.findMany({
    where: {
      status: "COMPLETED",
      respondedAt: {
        not: null,
        gte: featureStartAt > earliest ? featureStartAt : earliest,
        lte: latest,
      },
      reportFollowupEmailSentAt: null,
      reviewTrack: { not: null },
    },
    select: {
      id: true,
      userId: true,
      playerName: true,
      respondedAt: true,
      reportAreasToImprove: true,
      reportRecommendedDrillLines: true,
      reportLibraryDrillIds: true,
      reviewTrack: true,
    },
    take: 250,
    orderBy: { respondedAt: "asc" },
  });

  result.scanned = candidates.length;

  for (const submission of candidates) {
    const respondedAt = submission.respondedAt;
    if (!respondedAt) {
      result.skipped += 1;
      continue;
    }

    if (!submission.reviewTrack || !isQuickWrittenReportTrack(submission.reviewTrack)) {
      result.skipped += 1;
      result.previews.push({
        submissionId: submission.id,
        playerName: submission.playerName,
        respondedAt: respondedAt.toISOString(),
        recipientEmails: [],
        subject: "",
        skipReason: "not_quick_written_report",
      });
      continue;
    }

    if (respondedAt < featureStartAt) {
      result.skipped += 1;
      result.previews.push({
        submissionId: submission.id,
        playerName: submission.playerName,
        respondedAt: respondedAt.toISOString(),
        recipientEmails: [],
        subject: "",
        skipReason: "before_feature_start",
      });
      continue;
    }

    if (!isRespondedAtInFollowupWindow(respondedAt, now)) {
      result.skipped += 1;
      result.previews.push({
        submissionId: submission.id,
        playerName: submission.playerName,
        respondedAt: respondedAt.toISOString(),
        recipientEmails: [],
        subject: "",
        skipReason: "outside_4_to_7_day_window",
      });
      continue;
    }

    try {
      if (
        await playerUploadedSwingAfter({
          userId: submission.userId,
          anchorSubmissionId: submission.id,
          after: respondedAt,
        })
      ) {
        result.skipped += 1;
        result.previews.push({
          submissionId: submission.id,
          playerName: submission.playerName,
          respondedAt: respondedAt.toISOString(),
          recipientEmails: [],
          subject: "",
          skipReason: "new_swing_uploaded",
        });
        continue;
      }

      if (await playerMessagedCoachAfter({ userId: submission.userId, after: respondedAt })) {
        result.skipped += 1;
        result.previews.push({
          submissionId: submission.id,
          playerName: submission.playerName,
          respondedAt: respondedAt.toISOString(),
          recipientEmails: [],
          subject: "",
          skipReason: "player_messaged_coach",
        });
        continue;
      }

      const recipients = await resolveSwingReportEmailRecipients(submission.userId);
      if (!recipients.ok) {
        result.skipped += 1;
        result.previews.push({
          submissionId: submission.id,
          playerName: submission.playerName,
          respondedAt: respondedAt.toISOString(),
          recipientEmails: [],
          subject: "",
          skipReason: recipients.reason,
        });
        continue;
      }

      const drillFields = resolveSwingReportEmailDrillFields({
        areasToImprove: submission.reportAreasToImprove,
        recommendedDrillLines: submission.reportRecommendedDrillLines,
        libraryDrillIds: submission.reportLibraryDrillIds,
      });
      const playerFirstName = swingReportPlayerFirstName(submission.playerName);
      const recipientEmails: string[] = [];
      let subject = "";

      for (const recipient of recipients.recipients) {
        const drillHref = await resolveSwingReportDrillHref({
          userId: submission.userId,
          submissionId: submission.id,
          drillId: drillFields.firstLibraryDrillId,
          canUseLibraryDrillLink: recipient.canUseLibraryDrillLink,
        });
        const content = buildSwingReportFollowupEmailContent({
          audience: recipient.audience,
          recipientFirstName:
            recipient.audience === "player" && playerFirstName
              ? playerFirstName
              : recipient.recipientFirstName,
          playerFirstName,
          firstDrillLabel: drillFields.firstDrillLabel,
          drillHref,
        });
        subject = content.subject;
        recipientEmails.push(recipient.toEmail);

        if (!dryRun) {
          await sendNotificationEmail({
            from: process.env.NOTIFICATION_EMAIL,
            to: recipient.toEmail,
            replyTo: EMAIL_REPLY_TO,
            subject: content.subject,
            text: content.text,
            html: content.html,
          });
        }
      }

      if (!dryRun) {
        await prisma.swingAnalysisSubmission.update({
          where: { id: submission.id },
          data: { reportFollowupEmailSentAt: now },
        });
      }

      result.sent += 1;
      result.previews.push({
        submissionId: submission.id,
        playerName: submission.playerName,
        respondedAt: respondedAt.toISOString(),
        recipientEmails,
        subject,
      });
    } catch (error) {
      result.errors.push(
        `${submission.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return result;
}
