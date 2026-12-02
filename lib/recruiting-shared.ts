/**
 * Recruiting help form options and plain-text helpers (client-safe).
 */

import { getGraduationYearOptions, PLAYER_POSITIONS } from "@/lib/player-profile";

export const RECRUITING_LEVELS = [
  "D1",
  "D2",
  "D3",
  "NAIA",
  "JUCO",
  "Not sure",
] as const;

export const RECRUITING_LOCATIONS = [
  {
    value: "DRIVING_DISTANCE",
    label: "Within driving distance (about 4 hours)",
  },
  { value: "MIDWEST", label: "Midwest" },
  { value: "ANYWHERE_FLYING", label: "Anywhere, flying is OK" },
] as const;

/** Legacy values remapped in migration; still resolved for display. */
const RECRUITING_LOCATION_LEGACY_LABELS: Record<string, string> = {
  CLOSE_TO_HOME: "Within driving distance (about 4 hours)",
  ANYWHERE: "Anywhere, flying is OK",
};

export const RECRUITING_SCHOOL_SIZES = [
  { value: "SMALL", label: "Small" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LARGE", label: "Large" },
  { value: "NO_PREFERENCE", label: "No preference" },
] as const;

export const RECRUITING_GPA_RANGES = [
  "Under 2.5",
  "2.5-2.9",
  "3.0-3.4",
  "3.5-3.9",
  "4.0+",
  "Prefer not to say",
] as const;

export const RECRUITING_SCHOLARSHIP_IMPORTANCE = [
  { value: "VERY", label: "Very" },
  { value: "SOMEWHAT", label: "Somewhat" },
  { value: "NOT_A_FACTOR", label: "Not a factor" },
] as const;

export const RECRUITING_BATS = [
  { value: "R", label: "R" },
  { value: "L", label: "L" },
  { value: "S", label: "S" },
] as const;

export const RECRUITING_THROWS = [
  { value: "R", label: "R" },
  { value: "L", label: "L" },
] as const;

export const RECRUITING_POSITIONS = PLAYER_POSITIONS;

export const RECRUITING_HOMETOWN_LABEL = "Hometown (city, state)";
export const RECRUITING_SKILLS_VIDEO_LABEL =
  "Skills video link (coaches ask for this first)";

export type RecruitingLevel = (typeof RECRUITING_LEVELS)[number];
export type RecruitingLocation = (typeof RECRUITING_LOCATIONS)[number]["value"];
export type RecruitingSchoolSize = (typeof RECRUITING_SCHOOL_SIZES)[number]["value"];
export type RecruitingGpaRange = (typeof RECRUITING_GPA_RANGES)[number];
export type RecruitingScholarshipImportance =
  (typeof RECRUITING_SCHOLARSHIP_IMPORTANCE)[number]["value"];
export type RecruitingBats = (typeof RECRUITING_BATS)[number]["value"];
export type RecruitingThrows = (typeof RECRUITING_THROWS)[number]["value"];

export type RecruitingAnswersInput = {
  gradYear: number | null;
  primaryPosition: string | null;
  secondaryPosition: string | null;
  levelsOpenTo: string[];
  locationPreference: string | null;
  schoolSize: string | null;
  majorOrStudy: string | null;
  gpaRange: string | null;
  scholarshipImportance: string | null;
  videoUrl: string | null;
  notesForCoach: string | null;
  bats: string | null;
  throws: string | null;
  highSchool: string | null;
  graduationCityState: string | null;
  currentTravelTeam: string | null;
  height: string | null;
  weightLbs: number | null;
  sixtyYardTime: number | null;
  exitVeloMph: number | null;
  infieldThrowVeloMph: number | null;
  outfieldThrowVeloMph: number | null;
  pitchingVeloMph: number | null;
  statesInterestedIn: string | null;
  actSat: string | null;
};

export type RecruitingProfileView = RecruitingAnswersInput & {
  enabled: boolean;
  coachSchoolList: string | null;
  answersUpdatedAt: string | null;
  schoolListUpdatedAt: string | null;
};

export type RecruitingTestingMetricSnapshot = {
  key: string;
  label: string;
  unit: string;
  value: number;
  date: string;
};

export type RecruitingTestingSnapshot = {
  testDate: string | null;
  metrics: RecruitingTestingMetricSnapshot[];
};

export function getRecruitingGraduationYearOptions(referenceDate = new Date()) {
  return getGraduationYearOptions(referenceDate);
}

export function isRecruitingLevel(value: string): value is RecruitingLevel {
  return (RECRUITING_LEVELS as readonly string[]).includes(value);
}

export function isRecruitingLocation(value: string): value is RecruitingLocation {
  return RECRUITING_LOCATIONS.some((item) => item.value === value);
}

export function isRecruitingSchoolSize(value: string): value is RecruitingSchoolSize {
  return RECRUITING_SCHOOL_SIZES.some((item) => item.value === value);
}

export function isRecruitingGpaRange(value: string): value is RecruitingGpaRange {
  return (RECRUITING_GPA_RANGES as readonly string[]).includes(value);
}

export function isRecruitingScholarshipImportance(
  value: string,
): value is RecruitingScholarshipImportance {
  return RECRUITING_SCHOLARSHIP_IMPORTANCE.some((item) => item.value === value);
}

export function isRecruitingPosition(value: string) {
  return (RECRUITING_POSITIONS as readonly string[]).includes(value);
}

export function isRecruitingBats(value: string): value is RecruitingBats {
  return RECRUITING_BATS.some((item) => item.value === value);
}

export function isRecruitingThrows(value: string): value is RecruitingThrows {
  return RECRUITING_THROWS.some((item) => item.value === value);
}

export function labelForRecruitingLocation(value: string | null | undefined) {
  if (!value) {
    return "";
  }
  return (
    RECRUITING_LOCATIONS.find((item) => item.value === value)?.label ??
    RECRUITING_LOCATION_LEGACY_LABELS[value] ??
    value
  );
}

export function labelForRecruitingSchoolSize(value: string | null | undefined) {
  return RECRUITING_SCHOOL_SIZES.find((item) => item.value === value)?.label ?? value ?? "";
}

export function labelForRecruitingScholarship(value: string | null | undefined) {
  return (
    RECRUITING_SCHOLARSHIP_IMPORTANCE.find((item) => item.value === value)?.label ?? value ?? ""
  );
}

export function emptyRecruitingAnswers(): RecruitingAnswersInput {
  return {
    gradYear: null,
    primaryPosition: null,
    secondaryPosition: null,
    levelsOpenTo: [],
    locationPreference: null,
    schoolSize: null,
    majorOrStudy: null,
    gpaRange: null,
    scholarshipImportance: null,
    videoUrl: null,
    notesForCoach: null,
    bats: null,
    throws: null,
    highSchool: null,
    graduationCityState: null,
    currentTravelTeam: null,
    height: null,
    weightLbs: null,
    sixtyYardTime: null,
    exitVeloMph: null,
    infieldThrowVeloMph: null,
    outfieldThrowVeloMph: null,
    pitchingVeloMph: null,
    statesInterestedIn: null,
    actSat: null,
  };
}

function formatOptionalNumber(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) {
    return null;
  }
  return String(value);
}

export function serializeRecruitingProfile(profile: {
  enabled: boolean;
  gradYear: number | null;
  primaryPosition: string | null;
  secondaryPosition: string | null;
  levelsOpenTo: string[];
  locationPreference: string | null;
  schoolSize: string | null;
  majorOrStudy: string | null;
  gpaRange: string | null;
  scholarshipImportance: string | null;
  videoUrl: string | null;
  notesForCoach: string | null;
  bats?: string | null;
  throws?: string | null;
  highSchool?: string | null;
  graduationCityState?: string | null;
  currentTravelTeam?: string | null;
  height?: string | null;
  weightLbs?: number | null;
  sixtyYardTime?: number | null;
  exitVeloMph?: number | null;
  infieldThrowVeloMph?: number | null;
  outfieldThrowVeloMph?: number | null;
  pitchingVeloMph?: number | null;
  statesInterestedIn?: string | null;
  actSat?: string | null;
  coachSchoolList: string | null;
  answersUpdatedAt: Date | null;
  schoolListUpdatedAt: Date | null;
} | null): RecruitingProfileView {
  if (!profile) {
    return {
      enabled: false,
      ...emptyRecruitingAnswers(),
      coachSchoolList: null,
      answersUpdatedAt: null,
      schoolListUpdatedAt: null,
    };
  }

  return {
    enabled: profile.enabled,
    gradYear: profile.gradYear,
    primaryPosition: profile.primaryPosition,
    secondaryPosition: profile.secondaryPosition,
    levelsOpenTo: profile.levelsOpenTo.slice(),
    locationPreference: profile.locationPreference,
    schoolSize: profile.schoolSize,
    majorOrStudy: profile.majorOrStudy,
    gpaRange: profile.gpaRange,
    scholarshipImportance: profile.scholarshipImportance,
    videoUrl: profile.videoUrl,
    notesForCoach: profile.notesForCoach,
    bats: profile.bats ?? null,
    throws: profile.throws ?? null,
    highSchool: profile.highSchool ?? null,
    graduationCityState: profile.graduationCityState ?? null,
    currentTravelTeam: profile.currentTravelTeam ?? null,
    height: profile.height ?? null,
    weightLbs: profile.weightLbs ?? null,
    sixtyYardTime: profile.sixtyYardTime ?? null,
    exitVeloMph: profile.exitVeloMph ?? null,
    infieldThrowVeloMph: profile.infieldThrowVeloMph ?? null,
    outfieldThrowVeloMph: profile.outfieldThrowVeloMph ?? null,
    pitchingVeloMph: profile.pitchingVeloMph ?? null,
    statesInterestedIn: profile.statesInterestedIn ?? null,
    actSat: profile.actSat ?? null,
    coachSchoolList: profile.coachSchoolList,
    answersUpdatedAt: profile.answersUpdatedAt?.toISOString() ?? null,
    schoolListUpdatedAt: profile.schoolListUpdatedAt?.toISOString() ?? null,
  };
}

export function isRecruitingWaitingOnList(profile: {
  enabled: boolean;
  coachSchoolList: string | null;
} | null | undefined) {
  if (!profile?.enabled) {
    return false;
  }
  return !profile.coachSchoolList?.trim();
}

function formatOptionalLine(label: string, value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  return trimmed ? `${label}: ${trimmed}` : `${label}: --`;
}

export function buildRecruitingCopyForResearch(params: {
  firstName: string;
  ageGroupLabel: string | null;
  profile: RecruitingAnswersInput;
  testingSnapshot?: RecruitingTestingSnapshot | null;
}) {
  const levels =
    params.profile.levelsOpenTo.length > 0 ? params.profile.levelsOpenTo.join(", ") : "--";
  const batsThrows =
    params.profile.bats || params.profile.throws
      ? `${params.profile.bats ?? "--"} / ${params.profile.throws ?? "--"}`
      : null;
  const heightWeight =
    params.profile.height || params.profile.weightLbs != null
      ? `${params.profile.height?.trim() || "--"} / ${
          params.profile.weightLbs != null ? `${params.profile.weightLbs} lbs` : "--"
        }`
      : null;

  const lines = [
    `Player: ${params.firstName.trim() || "Player"}`,
    formatOptionalLine("Age group", params.ageGroupLabel),
    formatOptionalLine(
      "Grad year",
      params.profile.gradYear != null ? String(params.profile.gradYear) : null,
    ),
    formatOptionalLine("Primary position", params.profile.primaryPosition),
    formatOptionalLine("Secondary position", params.profile.secondaryPosition),
    `Levels open to: ${levels}`,
    formatOptionalLine("Bats / Throws", batsThrows),
    formatOptionalLine("High school", params.profile.highSchool),
    formatOptionalLine(RECRUITING_HOMETOWN_LABEL, params.profile.graduationCityState),
    formatOptionalLine("Current travel/club team", params.profile.currentTravelTeam),
    formatOptionalLine("Height / weight", heightWeight),
    formatOptionalLine("60-yard", formatOptionalNumber(params.profile.sixtyYardTime)),
    formatOptionalLine(
      "Exit velo",
      params.profile.exitVeloMph != null ? `${params.profile.exitVeloMph} mph` : null,
    ),
    formatOptionalLine(
      "Infield throw",
      params.profile.infieldThrowVeloMph != null
        ? `${params.profile.infieldThrowVeloMph} mph`
        : null,
    ),
    formatOptionalLine(
      "Outfield throw",
      params.profile.outfieldThrowVeloMph != null
        ? `${params.profile.outfieldThrowVeloMph} mph`
        : null,
    ),
    formatOptionalLine(
      "Pitching velo",
      params.profile.pitchingVeloMph != null ? `${params.profile.pitchingVeloMph} mph` : null,
    ),
    formatOptionalLine(
      "Location",
      labelForRecruitingLocation(params.profile.locationPreference) || null,
    ),
    formatOptionalLine("States interested in", params.profile.statesInterestedIn),
    formatOptionalLine(
      "School size",
      labelForRecruitingSchoolSize(params.profile.schoolSize) || null,
    ),
    formatOptionalLine("Major / area of study", params.profile.majorOrStudy),
    formatOptionalLine("GPA range", params.profile.gpaRange),
    formatOptionalLine("ACT/SAT", params.profile.actSat),
    formatOptionalLine(
      "Scholarship money",
      labelForRecruitingScholarship(params.profile.scholarshipImportance) || null,
    ),
    formatOptionalLine("Skills video", params.profile.videoUrl),
    formatOptionalLine("Notes for Coach Broc", params.profile.notesForCoach),
  ];

  const testing = params.testingSnapshot;
  if (testing && testing.metrics.length > 0) {
    lines.push("");
    lines.push(
      testing.testDate ? `LCB testing (${testing.testDate}):` : "LCB testing:",
    );
    for (const metric of testing.metrics) {
      const unit = metric.unit?.trim() ? ` ${metric.unit}` : "";
      lines.push(`${metric.label}: ${metric.value}${unit}`);
    }
  }

  return lines.join("\n");
}

export const RECRUITING_SCHOOL_LIST_PUSH_TITLE = "Coach Broc added your school list";
export const RECRUITING_SCHOOL_LIST_PUSH_BODY =
  "Open Recruiting on your profile to see Coach Broc's school list.";
export const RECRUITING_SCHOOL_LIST_PUSH_URL = "/profile";

export const RECRUITING_TESTING_METRIC_KEYS = [
  "sixty_yard",
  "exit_velo_tee",
  "bat_speed",
  "throw_velo_if",
  "throw_velo_of",
] as const;
