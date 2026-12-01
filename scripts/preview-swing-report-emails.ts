/**
 * Local preview: player + parent versions of ready and follow-up emails.
 * Usage: npx tsx scripts/preview-swing-report-emails.ts
 */
import {
  buildSwingReportFollowupEmailContent,
  buildSwingReportReadyEmailContent,
} from "../lib/swing-report-email-shared";

const sample = {
  playerFirstName: "Jordan",
  parentFirstName: "Chris",
  primaryFocus: "Keep the front shoulder closed longer through contact",
  firstDrillLabel: "Don't drift in your load",
  reportUrl: "https://www.lcbtraining.com/profile?type=swing&id=sample-report",
  pdfUrl: "https://www.lcbtraining.com/reports/sample-report/pdf?token=sample",
  drillHrefLibrary: "https://www.lcbtraining.com/drill-library?drill=1200422500",
  drillHrefReport: "https://www.lcbtraining.com/profile?type=swing&id=sample-report",
};

function section(title: string, subject: string, text: string, html: string) {
  console.log("\n" + "=".repeat(72));
  console.log(title);
  console.log("=".repeat(72));
  console.log("SUBJECT:", subject);
  console.log("\n--- TEXT ---\n");
  console.log(text);
  console.log("\n--- HTML (snippet) ---\n");
  const body = html.match(/<td[^>]*class="email-body"[^>]*>([\s\S]*?)<\/td>/i)?.[1]
    ?? html.replace(/\s+/g, " ").slice(0, 1200);
  console.log(body.trim().slice(0, 1800));
}

const playerReady = buildSwingReportReadyEmailContent({
  audience: "player",
  recipientFirstName: sample.playerFirstName,
  playerFirstName: sample.playerFirstName,
  primaryFocus: sample.primaryFocus,
  firstDrillLabel: sample.firstDrillLabel,
  drillHref: sample.drillHrefLibrary,
  reportUrl: sample.reportUrl,
  pdfUrl: sample.pdfUrl,
});

const parentReady = buildSwingReportReadyEmailContent({
  audience: "parent",
  recipientFirstName: sample.parentFirstName,
  playerFirstName: sample.playerFirstName,
  primaryFocus: sample.primaryFocus,
  firstDrillLabel: sample.firstDrillLabel,
  drillHref: sample.drillHrefReport,
  reportUrl: sample.reportUrl,
  pdfUrl: sample.pdfUrl,
});

const playerFollowup = buildSwingReportFollowupEmailContent({
  audience: "player",
  recipientFirstName: sample.playerFirstName,
  playerFirstName: sample.playerFirstName,
  firstDrillLabel: sample.firstDrillLabel,
  drillHref: sample.drillHrefLibrary,
});

const parentFollowup = buildSwingReportFollowupEmailContent({
  audience: "parent",
  recipientFirstName: sample.parentFirstName,
  playerFirstName: sample.playerFirstName,
  firstDrillLabel: sample.firstDrillLabel,
  drillHref: sample.drillHrefReport,
});

section("READY EMAIL - PLAYER", playerReady.subject, playerReady.text, playerReady.html);
section("READY EMAIL - PARENT", parentReady.subject, parentReady.text, parentReady.html);
section("FOLLOW-UP EMAIL - PLAYER", playerFollowup.subject, playerFollowup.text, playerFollowup.html);
section("FOLLOW-UP EMAIL - PARENT", parentFollowup.subject, parentFollowup.text, parentFollowup.html);

console.log("\nReply-To on send path: chrisbroc05@gmail.com (EMAIL_REPLY_TO)\n");
