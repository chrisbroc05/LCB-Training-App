/** Default user access row shape for anonymous or missing DB rows (client-safe). */
export const emptyAccessUserRow = {
  membershipTier: "FREE" as const,
  membershipLevel: null,
  membershipLevelExpiresAt: null,
  playbookLegacyAccess: false,
  twelveWeekProgramEndsAt: null,
  organizationId: null,
  orgTeamId: null,
  orgTrialQuickReportUsed: false,
  coreQuickReportNextEligibleAt: null,
  organization: null,
  orgTeam: null,
};
