import { buildAdminMemberUrl } from "@/lib/admin-routes-shared";

/**
 * First answers save while recruiting help is on -> notify coach once.
 * Later answer edits keep answersUpdatedAt set, so they do not re-notify.
 */
export function shouldNotifyRecruitingHelpFirstAnswersSave(params: {
  previousAnswersUpdatedAt: Date | string | null | undefined;
  nextEnabled: boolean;
  answersSavedInRequest: boolean;
}) {
  if (!params.answersSavedInRequest) {
    return false;
  }
  if (params.previousAnswersUpdatedAt) {
    return false;
  }
  return params.nextEnabled;
}

export function buildRecruitingHelpPlayerDisplayName(params: {
  playerFirstName?: string | null;
  playerLastName?: string | null;
  email: string;
}) {
  const combined = `${params.playerFirstName?.trim() ?? ""} ${params.playerLastName?.trim() ?? ""}`.trim();
  return combined || params.email.trim() || "Player";
}

export function buildRecruitingHelpAlertEmailContent(params: {
  playerName: string;
  userId: string;
  appBaseUrl: string;
}) {
  const subject = `${params.playerName} turned on recruiting help`;
  const adminUrl = buildAdminMemberUrl(params.userId, params.appBaseUrl);
  const text = [
    `${params.playerName} turned on recruiting help and saved their answers.`,
    "",
    "Open their Recruiting section in admin:",
    adminUrl,
  ].join("\n");

  return { subject, text, adminUrl };
}
