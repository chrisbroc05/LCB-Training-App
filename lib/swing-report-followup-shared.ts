/**
 * Follow-ups only for reports sent after this feature ships.
 * Override with SWING_REPORT_FOLLOWUP_START_AT (ISO) on deploy if needed.
 */
export function getSwingReportFollowupFeatureStartAt() {
  const raw = process.env.SWING_REPORT_FOLLOWUP_START_AT?.trim();
  if (raw) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date("2026-12-01T18:00:00.000Z");
}

export const SWING_REPORT_FOLLOWUP_MIN_DAYS = 4;
export const SWING_REPORT_FOLLOWUP_MAX_DAYS = 7;
