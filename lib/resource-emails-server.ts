import "server-only";

import { sendNotificationEmail } from "@/lib/email-delivery-server";
import {
  buildEmailButton,
  buildEmailFooterText,
  buildMemberEmailHtml,
  EMAIL_REPLY_TO,
  escapeHtml,
  getPublicAppUrl,
} from "@/lib/email-layout";
import { buildLeadUnsubscribeUrl } from "@/lib/lead-unsubscribe-token";
import { createFixItPlanAccessToken } from "@/lib/fix-it-plan-access-token";
import { buildFixItPlanPath, isFixItResourceSlug } from "@/lib/fix-it-plans-shared";
import { createGameReadyAccessToken } from "@/lib/game-ready-access-token";
import { buildGameReadyGuidePath, isGameReadyResourceSlug } from "@/lib/game-ready-shared";
import { getResourceDefinition, getResourceDownloadLabel } from "@/lib/resources-shared";
import {
  buildLeadResourceEmailDownloadUrl,
  buildPurchaseResourceEmailDownloadUrl,
} from "@/lib/resource-email-download-token";
import { normalizeLeadEmail } from "@/lib/leads-shared";
import {
  buildLegacyLeadFreeAccountInviteEmailContent,
  buildLeadDay3FreeAccountInviteEmailContent,
} from "@/lib/lead-free-account-invite-email-shared";
import { assertCompanyMailingAddressForMarketing } from "@/lib/marketing-email-guard-server";
import { prisma } from "@/lib/prisma";

const RESOURCE_EMAIL_DOWNLOAD_COPY =
  "Use the links below to download. These email links stay valid for a long time; each time you open one, we generate a fresh secure download for you.";

async function lookupActivePurchaseId(email: string, resourceSlug: string) {
  const normalized = normalizeLeadEmail(email);
  const purchase = await prisma.resourcePurchase.findFirst({
    where: { email: normalized, resourceSlug, refundedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return purchase?.id ?? null;
}

function buildLeadDownloadLink(leadId: string, resourceSlug: string, fileKey: string) {
  return buildLeadResourceEmailDownloadUrl(leadId, resourceSlug, fileKey);
}

function buildPurchaseDownloadLink(purchaseId: string, fileKey: string) {
  return buildPurchaseResourceEmailDownloadUrl(purchaseId, fileKey);
}

function buildLeadUnsubscribeFooterHtml(leadId: string) {
  const url = buildLeadUnsubscribeUrl(leadId);
  return `<p style="margin:24px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:12px; line-height:1.6; color:#6B7280;"><a href="${escapeHtml(url)}" style="color:#2D6A4F; text-decoration:underline;">Unsubscribe from training tips and offers</a></p>`;
}

function buildLeadUnsubscribeFooterText(leadId: string) {
  return `\nUnsubscribe: ${buildLeadUnsubscribeUrl(leadId)}`;
}

export async function sendResourceDeliveryEmail(params: {
  toEmail: string;
  firstName: string;
  resourceSlug: string;
  leadId: string;
}) {
  const resource = getResourceDefinition(params.resourceSlug);
  if (!resource?.downloadFileKeys?.length) {
    throw new Error("Resource has no downloadable files.");
  }

  const linksHtml = resource.downloadFileKeys
    .map((fileKey) => {
      const label = getResourceDownloadLabel(fileKey);
      const href = buildLeadDownloadLink(params.leadId, params.resourceSlug, fileKey);
      return `<li style="margin:0 0 8px 0;"><a href="${escapeHtml(href)}" style="color:#2D6A4F; text-decoration:underline;">${escapeHtml(label)}</a></li>`;
    })
    .join("");

  const linksText = resource.downloadFileKeys
    .map((fileKey) => {
      const label = getResourceDownloadLabel(fileKey);
      const href = buildLeadDownloadLink(params.leadId, params.resourceSlug, fileKey);
      return `- ${label}: ${href}`;
    })
    .join("\n");

  const subject = `Your ${resource.title} from LCB Training`;
  const bodyHtml = `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Hi ${escapeHtml(params.firstName)},</p>
<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Thanks for grabbing <strong>${escapeHtml(resource.title)}</strong>. ${escapeHtml(RESOURCE_EMAIL_DOWNLOAD_COPY)}</p>
<ul style="margin:0 0 16px 20px; padding:0; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:1.7; color:#0A1628;">${linksHtml}</ul>
${buildLeadUnsubscribeFooterHtml(params.leadId)}`;

  const text = `Hi ${params.firstName},

Thanks for grabbing ${resource.title}. ${RESOURCE_EMAIL_DOWNLOAD_COPY}

${linksText}${buildLeadUnsubscribeFooterText(params.leadId)}

${buildEmailFooterText()}`;

  const html = buildMemberEmailHtml({
    title: subject,
    bodyContentHtml: bodyHtml,
  });

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required.");
  }

  await sendNotificationEmail({
    from: `"Coach Broc | LCB Training" <${fromEmail}>`,
    to: params.toEmail,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html,
    text,
  });
}

export async function sendResourceDownloadLinksEmail(params: {
  toEmail: string;
  resourceSlug: string;
}) {
  const resource = getResourceDefinition(params.resourceSlug);
  if (!resource?.downloadFileKeys?.length) {
    throw new Error("Resource has no downloadable files.");
  }

  const purchaseId = await lookupActivePurchaseId(params.toEmail, params.resourceSlug);
  if (!purchaseId) {
    throw new Error("No active purchase found for this email and resource.");
  }

  const linksHtml = resource.downloadFileKeys
    .map((fileKey) => {
      const label = getResourceDownloadLabel(fileKey);
      const href = buildPurchaseDownloadLink(purchaseId, fileKey);
      return `<li style="margin:0 0 8px 0;"><a href="${escapeHtml(href)}" style="color:#2D6A4F; text-decoration:underline;">${escapeHtml(label)}</a></li>`;
    })
    .join("");

  const subject = `Your ${resource.title} download links`;
  const bodyHtml = `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Here are download links for <strong>${escapeHtml(resource.title)}</strong>. ${escapeHtml(RESOURCE_EMAIL_DOWNLOAD_COPY)}</p>
<ul style="margin:0 0 16px 20px; padding:0; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:1.7; color:#0A1628;">${linksHtml}</ul>`;

  const linksText = resource.downloadFileKeys
    .map((fileKey) => {
      const label = getResourceDownloadLabel(fileKey);
      const href = buildPurchaseDownloadLink(purchaseId, fileKey);
      return `- ${label}: ${href}`;
    })
    .join("\n");

  const text = `Download links for ${resource.title}. ${RESOURCE_EMAIL_DOWNLOAD_COPY}\n\n${linksText}\n\n${buildEmailFooterText()}`;

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required.");
  }

  await sendNotificationEmail({
    from: `"Coach Broc | LCB Training" <${fromEmail}>`,
    to: params.toEmail,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: buildMemberEmailHtml({ title: subject, bodyContentHtml: bodyHtml }),
    text,
  });
}

export async function sendFixItPlanAccessLinkEmail(params: {
  toEmail: string;
  resourceSlug: string;
}) {
  const resource = getResourceDefinition(params.resourceSlug);
  if (!resource || !isFixItResourceSlug(params.resourceSlug)) {
    throw new Error("Invalid Fix-It resource slug.");
  }

  const planToken = createFixItPlanAccessToken({
    email: params.toEmail,
    resourceSlug: params.resourceSlug,
  });
  const planUrl = `${getPublicAppUrl()}${buildFixItPlanPath(params.resourceSlug)}?token=${encodeURIComponent(planToken)}`;

  const subject = `Your ${resource.title} plan link`;
  const bodyHtml = `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Here is your private plan page with drill videos:</p>
${buildEmailButton("Open your Fix-It plan", planUrl)}
<p style="margin:16px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; line-height:1.7; color:#6B7280;">Bookmark this link or save the PDF from your plan page.</p>`;

  const text = `Your private Fix-It plan page:\n${planUrl}\n\n${buildEmailFooterText()}`;

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required.");
  }

  await sendNotificationEmail({
    from: `"Coach Broc | LCB Training" <${fromEmail}>`,
    to: params.toEmail,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: buildMemberEmailHtml({ title: subject, bodyContentHtml: bodyHtml }),
    text,
  });
}

export async function sendGameReadyPlanAccessLinkEmail(params: {
  toEmail: string;
  resourceSlug: string;
}) {
  const resource = getResourceDefinition(params.resourceSlug);
  if (!resource || !isGameReadyResourceSlug(params.resourceSlug)) {
    throw new Error("Invalid Game-Ready resource slug.");
  }

  const planToken = createGameReadyAccessToken({
    email: params.toEmail,
    resourceSlug: params.resourceSlug,
  });
  const planUrl = `${getPublicAppUrl()}${buildGameReadyGuidePath(planToken)}`;

  const subject = `Your ${resource.title} guide link`;
  const bodyHtml = `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Here is your private guide with videos and PDF:</p>
${buildEmailButton("Open your guide", planUrl)}
<p style="margin:16px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; line-height:1.7; color:#6B7280;">Bookmark this link or save the PDF from your guide page.</p>`;

  const text = `Your private Game-Ready guide:\n${planUrl}\n\n${buildEmailFooterText()}`;

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required.");
  }

  await sendNotificationEmail({
    from: `"Coach Broc | LCB Training" <${fromEmail}>`,
    to: params.toEmail,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: buildMemberEmailHtml({ title: subject, bodyContentHtml: bodyHtml }),
    text,
  });
}

export async function sendResourcePurchaseReceiptEmail(params: {
  toEmail: string;
  firstName: string;
  resourceSlug: string;
  purchaseId: string;
  setPasswordUrl?: string | null;
}) {
  const resource = getResourceDefinition(params.resourceSlug);
  if (!resource?.downloadFileKeys?.length) {
    throw new Error("Resource has no downloadable files.");
  }

  const successUrl = `${getPublicAppUrl()}/resources/success`;
  const planPageHtml = isFixItResourceSlug(params.resourceSlug)
    ? (() => {
        const planToken = createFixItPlanAccessToken({
          email: params.toEmail,
          resourceSlug: params.resourceSlug,
        });
        const planUrl = `${getPublicAppUrl()}${buildFixItPlanPath(params.resourceSlug)}?token=${encodeURIComponent(planToken)}`;
        return `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Your private plan page with drill videos: <a href="${escapeHtml(planUrl)}" style="color:#2D6A4F; text-decoration:underline;">Open your Fix-It plan</a></p>`;
      })()
    : isGameReadyResourceSlug(params.resourceSlug)
      ? (() => {
          const planToken = createGameReadyAccessToken({
            email: params.toEmail,
            resourceSlug: params.resourceSlug,
          });
          const planUrl = `${getPublicAppUrl()}${buildGameReadyGuidePath(planToken)}`;
          return `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Your private guide with videos: <a href="${escapeHtml(planUrl)}" style="color:#2D6A4F; text-decoration:underline;">Open your Game-Ready guide</a></p>`;
        })()
      : "";

  const setPasswordHtml = params.setPasswordUrl
    ? `<p style="margin:16px 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Want it in the app too? Set your password (link valid 7 days) and jump straight into the guide:</p>
${buildEmailButton("Set your password and open the guide", params.setPasswordUrl)}`
    : "";

  const linksHtml = resource.downloadFileKeys
    .map((fileKey) => {
      const label = getResourceDownloadLabel(fileKey);
      const href = buildPurchaseDownloadLink(params.purchaseId, fileKey);
      return `<li style="margin:0 0 8px 0;"><a href="${escapeHtml(href)}" style="color:#2D6A4F; text-decoration:underline;">${escapeHtml(label)}</a></li>`;
    })
    .join("");

  const subject = `Receipt: ${resource.title}`;
  const bodyHtml = `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Hi ${escapeHtml(params.firstName)},</p>
<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Thank you for your purchase of <strong>${escapeHtml(resource.title)}</strong>.</p>
${planPageHtml}
<p style="margin:0 0 8px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">Download your PDF now:</p>
<ul style="margin:0 0 16px 20px; padding:0; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:1.7; color:#0A1628;">${linksHtml}</ul>
${setPasswordHtml}
<p style="margin:16px 0 0 0; font-family:Arial, Helvetica, sans-serif; font-size:14px; line-height:1.7; color:#6B7280;">You can also open <a href="${escapeHtml(successUrl)}" style="color:#2D6A4F; text-decoration:underline;">your downloads page</a> any time while logged in.</p>`;

  const text = `Hi ${params.firstName},

Thank you for your purchase of ${resource.title}.
${
    isFixItResourceSlug(params.resourceSlug)
      ? `\nPlan page: ${getPublicAppUrl()}${buildFixItPlanPath(params.resourceSlug)}?token=${encodeURIComponent(
          createFixItPlanAccessToken({
            email: params.toEmail,
            resourceSlug: params.resourceSlug,
          }),
        )}\n`
      : isGameReadyResourceSlug(params.resourceSlug)
        ? `\nGuide: ${getPublicAppUrl()}${buildGameReadyGuidePath(
            createGameReadyAccessToken({
              email: params.toEmail,
              resourceSlug: params.resourceSlug,
            }),
          )}\n`
        : ""
  }
${params.setPasswordUrl ? `\nSet your password: ${params.setPasswordUrl}\n` : ""}
${resource.downloadFileKeys
  .map(
    (fileKey) =>
      `${getResourceDownloadLabel(fileKey)}: ${buildPurchaseDownloadLink(params.purchaseId, fileKey)}`,
  )
  .join("\n")}

${buildEmailFooterText()}`;

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required.");
  }

  await sendNotificationEmail({
    from: `"Coach Broc | LCB Training" <${fromEmail}>`,
    to: params.toEmail,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: buildMemberEmailHtml({ title: subject, bodyContentHtml: bodyHtml }),
    text,
  });
}

export async function sendLeadFreeAccountInviteEmail(params: {
  toEmail: string;
  firstName: string;
  leadId: string;
  resourceTitle?: string | null;
}) {
  assertCompanyMailingAddressForMarketing();

  const content = buildLeadDay3FreeAccountInviteEmailContent({
    firstName: params.firstName,
    leadId: params.leadId,
    resourceTitle: params.resourceTitle,
  });

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required.");
  }

  await sendNotificationEmail({
    from: `"Coach Broc | LCB Training" <${fromEmail}>`,
    to: params.toEmail,
    replyTo: EMAIL_REPLY_TO,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}

export async function sendLegacyLeadFreeAccountInviteEmail(params: {
  toEmail: string;
  firstName: string;
  leadId: string;
}) {
  assertCompanyMailingAddressForMarketing();

  const content = buildLegacyLeadFreeAccountInviteEmailContent({
    firstName: params.firstName,
    leadId: params.leadId,
  });

  const fromEmail = process.env.NOTIFICATION_EMAIL;
  if (!fromEmail) {
    throw new Error("NOTIFICATION_EMAIL is required.");
  }

  await sendNotificationEmail({
    from: `"Coach Broc | LCB Training" <${fromEmail}>`,
    to: params.toEmail,
    replyTo: EMAIL_REPLY_TO,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
}
