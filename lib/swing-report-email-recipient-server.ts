import "server-only";

import { canViewDrill } from "@/lib/access-shared";
import { loadDrillLibraryAccessForUser } from "@/lib/drill-library-access-context-server";
import {
  buildDrillLibraryUrl,
  buildSubmissionResponseUrl,
} from "@/lib/email-layout";
import { isUnder13PlayerAge, isMinorPlayerAge } from "@/lib/legal-shared";
import { prisma } from "@/lib/prisma";
import {
  swingReportRecipientFirstName,
  type SwingReportEmailAudience,
} from "@/lib/swing-report-email-shared";
import { shouldSendNotificationEmail } from "@/lib/user-notification-preferences";

export type SwingReportEmailRecipient = {
  toEmail: string;
  audience: SwingReportEmailAudience;
  recipientFirstName: string;
  /** When true, library drill deep-links are allowed for this recipient. */
  canUseLibraryDrillLink: boolean;
};

export type SwingReportEmailRecipientResult =
  | { ok: true; recipients: SwingReportEmailRecipient[] }
  | { ok: false; reason: string };

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function pickParentEmail(user: {
  email: string;
  parentConsentEmail: string | null;
  programEnrollment: {
    parentEmail: string | null;
    parentEmailsEnabled: boolean;
    parentName: string | null;
  } | null;
}): { email: string; name: string | null } | null {
  const accountEmail = normalizeEmail(user.email);

  if (
    user.programEnrollment?.parentEmailsEnabled &&
    user.programEnrollment.parentEmail?.trim()
  ) {
    const parentEmail = user.programEnrollment.parentEmail.trim();
    if (normalizeEmail(parentEmail) !== accountEmail) {
      return {
        email: parentEmail,
        name: user.programEnrollment.parentName,
      };
    }
  }

  const consentEmail = user.parentConsentEmail?.trim();
  if (consentEmail && normalizeEmail(consentEmail) !== accountEmail) {
    return { email: consentEmail, name: null };
  }

  return null;
}

/**
 * Ready + follow-up recipient rules:
 * - honor notifySubmissionResponse opt-out
 * - under-13 (non-PARENT accounts): parent-only; skip if no parent email
 * - other minors: route primary to parent when on file
 * - PARENT accounts: treat as parent audience on the account email
 * - also send a distinct parent copy when program parent email differs
 */
export async function resolveSwingReportEmailRecipients(
  userId: string,
): Promise<SwingReportEmailRecipientResult> {
  const allowed = await shouldSendNotificationEmail(userId, "notifySubmissionResponse");
  if (!allowed) {
    return { ok: false, reason: "opted_out_submission_response" };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      name: true,
      accountRole: true,
      accountHolderName: true,
      playerFirstName: true,
      playerAge: true,
      parentConsentEmail: true,
      programEnrollment: {
        select: {
          parentEmail: true,
          parentName: true,
          parentEmailsEnabled: true,
        },
      },
    },
  });

  if (!user?.email?.trim()) {
    return { ok: false, reason: "user_email_missing" };
  }

  const accountEmail = user.email.trim();
  const isParentAccount = user.accountRole === "PARENT";
  const under13 = isUnder13PlayerAge(user.playerAge);
  const minor = isMinorPlayerAge(user.playerAge);
  const parent = pickParentEmail(user);
  const recipients: SwingReportEmailRecipient[] = [];
  const seen = new Set<string>();

  const pushRecipient = (recipient: SwingReportEmailRecipient) => {
    const key = normalizeEmail(recipient.toEmail);
    if (!key || seen.has(key)) {
      return;
    }
    seen.add(key);
    recipients.push(recipient);
  };

  if (under13 && !isParentAccount) {
    if (!parent) {
      return { ok: false, reason: "under13_parent_only_no_parent_email" };
    }
    pushRecipient({
      toEmail: parent.email,
      audience: "parent",
      recipientFirstName: swingReportRecipientFirstName({
        fullName: parent.name,
        fallbackEmail: parent.email,
      }),
      canUseLibraryDrillLink: false,
    });
    return { ok: true, recipients };
  }

  if (isParentAccount) {
    pushRecipient({
      toEmail: accountEmail,
      audience: "parent",
      recipientFirstName: swingReportRecipientFirstName({
        fullName: user.accountHolderName ?? user.name,
        fallbackEmail: accountEmail,
      }),
      canUseLibraryDrillLink: true,
    });
  } else if (minor && parent) {
    pushRecipient({
      toEmail: parent.email,
      audience: "parent",
      recipientFirstName: swingReportRecipientFirstName({
        fullName: parent.name,
        fallbackEmail: parent.email,
      }),
      canUseLibraryDrillLink: false,
    });
  } else {
    pushRecipient({
      toEmail: accountEmail,
      audience: "player",
      recipientFirstName: swingReportRecipientFirstName({
        fullName: user.playerFirstName ?? user.name,
        fallbackEmail: accountEmail,
      }),
      canUseLibraryDrillLink: true,
    });
  }

  // Distinct program parent copy when primary already went to the player account.
  if (
    parent &&
    !seen.has(normalizeEmail(parent.email)) &&
    user.programEnrollment?.parentEmailsEnabled
  ) {
    pushRecipient({
      toEmail: parent.email,
      audience: "parent",
      recipientFirstName: swingReportRecipientFirstName({
        fullName: parent.name,
        fallbackEmail: parent.email,
      }),
      canUseLibraryDrillLink: false,
    });
  }

  if (recipients.length === 0) {
    return { ok: false, reason: "no_recipients" };
  }

  return { ok: true, recipients };
}

export async function resolveSwingReportDrillHref(params: {
  userId: string;
  submissionId: string;
  drillId: string | null;
  canUseLibraryDrillLink: boolean;
}) {
  const reportUrl = buildSubmissionResponseUrl("SWING_ANALYSIS", params.submissionId);
  if (!params.drillId || !params.canUseLibraryDrillLink) {
    return reportUrl;
  }

  const access = await loadDrillLibraryAccessForUser(params.userId);
  if (canViewDrill(access.drillContext, params.drillId)) {
    return buildDrillLibraryUrl(params.drillId);
  }
  return reportUrl;
}
