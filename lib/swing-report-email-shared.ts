import {
  buildEmailButton,
  buildMemberEmailHtml,
  escapeHtml,
} from "@/lib/email-layout";
import { getDrillLibraryVideosByIds } from "@/lib/drill-library-videos";
import { formatWrittenReportLineForDisplay } from "@/lib/written-report-line-shared";

export type SwingReportEmailAudience = "player" | "parent";

export type SwingReportEmailContentInput = {
  audience: SwingReportEmailAudience;
  recipientFirstName: string;
  playerFirstName: string;
  primaryFocus: string | null;
  firstDrillLabel: string | null;
  drillHref: string;
  reportUrl: string;
  pdfUrl: string;
};

export type SwingReportFollowupContentInput = {
  audience: SwingReportEmailAudience;
  recipientFirstName: string;
  playerFirstName: string;
  firstDrillLabel: string | null;
  drillHref: string;
};

function firstToken(value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return "";
  }
  return trimmed.split(/\s+/)[0] ?? "";
}

export function swingReportPlayerFirstName(playerName: string) {
  return firstToken(playerName);
}

export function swingReportRecipientFirstName(params: {
  fullName?: string | null;
  fallbackEmail?: string | null;
}) {
  const fromName = firstToken(params.fullName);
  if (fromName) {
    return fromName;
  }
  const email = params.fallbackEmail?.trim() ?? "";
  if (!email) {
    return "";
  }
  return firstToken(email.split("@")[0] ?? "") || "";
}

export function buildSwingReportReadySubject(
  audience: SwingReportEmailAudience,
  playerFirstName: string,
) {
  if (audience === "player") {
    return playerFirstName
      ? `Your swing report is ready, ${playerFirstName}`
      : "Your swing report is ready";
  }
  if (playerFirstName) {
    return `${playerFirstName}'s swing report is ready`;
  }
  return "Your swing report is ready";
}

export function buildSwingReportFollowupSubject(
  audience: SwingReportEmailAudience,
  playerFirstName: string,
) {
  if (audience === "player") {
    return playerFirstName
      ? `Did you try the drill, ${playerFirstName}?`
      : "Did you try the drill?";
  }
  if (playerFirstName) {
    return `Did ${playerFirstName} try the drill?`;
  }
  return "Did you try the drill?";
}

function greetingLine(recipientFirstName: string) {
  return recipientFirstName ? `Hi ${recipientFirstName},` : "Hi,";
}

function winterQuestion(audience: SwingReportEmailAudience, playerFirstName: string) {
  if (audience === "parent") {
    const who = playerFirstName || "your player";
    return `Quick question: what's the one thing ${who} wants to get better at this winter? Just hit reply and tell me. I read every one.`;
  }
  return "Quick question: what's the one thing you want to get better at this winter? Just hit reply and tell me. I read every one.";
}

function practiceLine(audience: SwingReportEmailAudience, playerFirstName: string) {
  if (audience === "parent") {
    const who = playerFirstName || "your player";
    return `Work on the drill for 2-3 weeks, then send me a new swing from ${who} and I'll show you what changed.`;
  }
  return "Work on the drill for 2-3 weeks, then send me a new swing and I'll show you what changed.";
}

function paragraphHtml(text: string) {
  return `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;">${escapeHtml(text)}</p>`;
}

function headingHtml(text: string) {
  return `<h1 style="margin:0 0 20px 0; font-family:Arial, Helvetica, sans-serif; font-size:28px; line-height:1.3; font-weight:700; color:#0A1628;">${escapeHtml(text)}</h1>`;
}

export function normalizeSwingReportFocusLine(value: string | null | undefined) {
  const formatted = formatWrittenReportLineForDisplay(value ?? "");
  return formatted.trim() || null;
}

export function normalizeSwingReportDrillLabel(value: string | null | undefined) {
  const formatted = formatWrittenReportLineForDisplay(value ?? "");
  return formatted.trim() || null;
}

export function resolveSwingReportEmailDrillFields(params: {
  areasToImprove: string[];
  recommendedDrillLines: string[];
  libraryDrillIds: string[];
}) {
  const primaryFocus = normalizeSwingReportFocusLine(params.areasToImprove[0] ?? "");
  const firstLibraryId = params.libraryDrillIds[0]?.trim() || null;
  const libraryTitle = firstLibraryId
    ? getDrillLibraryVideosByIds([firstLibraryId])[0]?.title ?? null
    : null;
  const firstDrillLabel =
    normalizeSwingReportDrillLabel(libraryTitle) ??
    normalizeSwingReportDrillLabel(params.recommendedDrillLines[0] ?? "");

  return {
    primaryFocus,
    firstDrillLabel,
    firstLibraryDrillId: firstLibraryId,
  };
}

function readyOpenParagraphs(input: SwingReportEmailContentInput) {
  const player = input.playerFirstName || "your player";
  const focus = input.primaryFocus;
  const drill = input.firstDrillLabel;
  const paragraphs: string[] = [greetingLine(input.recipientFirstName)];

  if (focus) {
    if (input.audience === "parent") {
      paragraphs.push(
        `I finished ${player}'s swing report. Here's the #1 thing I want ${player} working on:`,
      );
    } else {
      paragraphs.push("I finished your swing report. Here's the #1 thing I want you working on:");
    }
    paragraphs.push(focus);
  } else if (input.audience === "parent") {
    paragraphs.push(`I finished ${player}'s swing report.`);
  } else {
    paragraphs.push("I finished your swing report.");
  }

  if (drill) {
    paragraphs.push(`Start with this drill: "${drill}"`);
  }

  paragraphs.push(winterQuestion(input.audience, input.playerFirstName));
  paragraphs.push(practiceLine(input.audience, input.playerFirstName));
  return paragraphs;
}

export function buildSwingReportReadyEmailContent(input: SwingReportEmailContentInput) {
  const subject = buildSwingReportReadySubject(input.audience, input.playerFirstName);
  const bodyParagraphs = readyOpenParagraphs(input);
  const drill = input.firstDrillLabel;

  const bodyContentHtml = [
    headingHtml("Swing report is ready"),
    ...bodyParagraphs.map(paragraphHtml),
    drill
      ? `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;"><a href="${escapeHtml(input.drillHref)}" style="color:#2D6A4F; text-decoration:underline;">Open the drill</a></p>`
      : "",
    buildEmailButton("View in the app", input.reportUrl),
    buildEmailButton("Download PDF", input.pdfUrl),
    paragraphHtml("Coach Broc"),
  ]
    .filter(Boolean)
    .join("\n");

  const html = buildMemberEmailHtml({ title: subject, bodyContentHtml });
  const text = [
    ...bodyParagraphs,
    drill ? `Open the drill: ${input.drillHref}` : null,
    `View in the app: ${input.reportUrl}`,
    `Download PDF: ${input.pdfUrl}`,
    "Coach Broc",
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject, html, text };
}

export function buildSwingReportFollowupEmailContent(input: SwingReportFollowupContentInput) {
  const subject = buildSwingReportFollowupSubject(input.audience, input.playerFirstName);
  const player = input.playerFirstName || "your player";
  const drill = input.firstDrillLabel;
  const paragraphs: string[] = [greetingLine(input.recipientFirstName)];

  if (drill) {
    if (input.audience === "parent") {
      paragraphs.push(
        `How's ${player} doing with the "${drill}" drill? It takes a couple weeks to stick.`,
      );
    } else {
      paragraphs.push(
        `How's the "${drill}" drill going? Keep at it, it takes a couple weeks to stick.`,
      );
    }
  } else if (input.audience === "parent") {
    paragraphs.push(
      `How's ${player} doing with the drill from the swing report? It takes a couple weeks to stick.`,
    );
  } else {
    paragraphs.push(
      "How's the drill from the swing report going? Keep at it, it takes a couple weeks to stick.",
    );
  }

  if (input.audience === "parent") {
    paragraphs.push(
      `Reply with a quick video of ${player} or a question and I'll take a look.`,
    );
  } else {
    paragraphs.push("Reply with a quick video or question and I'll take a look.");
  }

  const bodyContentHtml = [
    headingHtml("Did you try the drill?"),
    ...paragraphs.map(paragraphHtml),
    `<p style="margin:0 0 16px 0; font-family:Arial, Helvetica, sans-serif; font-size:16px; line-height:1.7; color:#0A1628;"><a href="${escapeHtml(input.drillHref)}" style="color:#2D6A4F; text-decoration:underline;">${drill ? "Open the drill" : "View the report"}</a></p>`,
    paragraphHtml("Coach Broc"),
  ].join("\n");

  const html = buildMemberEmailHtml({ title: subject, bodyContentHtml });
  const text = [
    ...paragraphs,
    `${drill ? "Open the drill" : "View the report"}: ${input.drillHref}`,
    "Coach Broc",
  ].join("\n\n");

  return { subject, html, text };
}
