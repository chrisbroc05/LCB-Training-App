import "server-only";

import {
  emptyRecruitingAnswers,
  isRecruitingBats,
  isRecruitingGpaRange,
  isRecruitingLevel,
  isRecruitingLocation,
  isRecruitingPosition,
  isRecruitingScholarshipImportance,
  isRecruitingSchoolSize,
  isRecruitingThrows,
  RECRUITING_TESTING_METRIC_KEYS,
  type RecruitingAnswersInput,
  type RecruitingTestingSnapshot,
} from "@/lib/recruiting-shared";
import { getMyTestingSummaryForUser } from "@/lib/testing-server";
import { prisma } from "@/lib/prisma";

function optionalTrimmedString(value: unknown, maxLen: number) {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.slice(0, maxLen);
}

function optionalHttpUrl(value: unknown) {
  const trimmed = optionalTrimmedString(value, 500);
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

function optionalFloat(value: unknown): number | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || value === "") {
    return null;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

function optionalInt(value: unknown): number | null | undefined {
  const asFloat = optionalFloat(value);
  if (asFloat === undefined) {
    return undefined;
  }
  if (asFloat === null) {
    return null;
  }
  if (!Number.isInteger(asFloat)) {
    return undefined;
  }
  return asFloat;
}

export function parseRecruitingAnswersBody(body: unknown): {
  ok: true;
  answers: RecruitingAnswersInput;
} | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid recruiting answers." };
  }

  const raw = body as Record<string, unknown>;
  const answers = emptyRecruitingAnswers();

  if (raw.gradYear === null || raw.gradYear === "") {
    answers.gradYear = null;
  } else if (typeof raw.gradYear === "number" && Number.isInteger(raw.gradYear)) {
    answers.gradYear = raw.gradYear;
  } else if (typeof raw.gradYear === "string" && /^\d{4}$/.test(raw.gradYear.trim())) {
    answers.gradYear = Number(raw.gradYear.trim());
  } else if (raw.gradYear !== undefined) {
    return { ok: false, error: "Invalid grad year." };
  }

  const primary = optionalTrimmedString(raw.primaryPosition, 60);
  if (primary && !isRecruitingPosition(primary)) {
    return { ok: false, error: "Invalid primary position." };
  }
  answers.primaryPosition = primary;

  const secondary = optionalTrimmedString(raw.secondaryPosition, 60);
  if (secondary && !isRecruitingPosition(secondary)) {
    return { ok: false, error: "Invalid secondary position." };
  }
  answers.secondaryPosition = secondary;

  if (Array.isArray(raw.levelsOpenTo)) {
    const levels: string[] = [];
    for (const item of raw.levelsOpenTo) {
      if (typeof item !== "string" || !isRecruitingLevel(item)) {
        return { ok: false, error: "Invalid levels open to." };
      }
      if (!levels.includes(item)) {
        levels.push(item);
      }
    }
    answers.levelsOpenTo = levels;
  }

  const location = optionalTrimmedString(raw.locationPreference, 40);
  if (location && !isRecruitingLocation(location)) {
    return { ok: false, error: "Invalid location preference." };
  }
  answers.locationPreference = location;

  const schoolSize = optionalTrimmedString(raw.schoolSize, 40);
  if (schoolSize && !isRecruitingSchoolSize(schoolSize)) {
    return { ok: false, error: "Invalid school size." };
  }
  answers.schoolSize = schoolSize;

  answers.majorOrStudy = optionalTrimmedString(raw.majorOrStudy, 120);

  const gpaRange = optionalTrimmedString(raw.gpaRange, 40);
  if (gpaRange && !isRecruitingGpaRange(gpaRange)) {
    return { ok: false, error: "Invalid GPA range." };
  }
  answers.gpaRange = gpaRange;

  const scholarship = optionalTrimmedString(raw.scholarshipImportance, 40);
  if (scholarship && !isRecruitingScholarshipImportance(scholarship)) {
    return { ok: false, error: "Invalid scholarship importance." };
  }
  answers.scholarshipImportance = scholarship;

  const videoUrl = optionalHttpUrl(raw.videoUrl);
  if (typeof raw.videoUrl === "string" && raw.videoUrl.trim() && !videoUrl) {
    return { ok: false, error: "Skills video link must be an http or https URL." };
  }
  answers.videoUrl = videoUrl;

  answers.notesForCoach = optionalTrimmedString(raw.notesForCoach, 2000);

  const bats = optionalTrimmedString(raw.bats, 8);
  if (bats && !isRecruitingBats(bats)) {
    return { ok: false, error: "Invalid bats value." };
  }
  answers.bats = bats;

  const throwsHand = optionalTrimmedString(raw.throws, 8);
  if (throwsHand && !isRecruitingThrows(throwsHand)) {
    return { ok: false, error: "Invalid throws value." };
  }
  answers.throws = throwsHand;

  answers.highSchool = optionalTrimmedString(raw.highSchool, 120);
  answers.graduationCityState = optionalTrimmedString(raw.graduationCityState, 120);
  answers.currentTravelTeam = optionalTrimmedString(raw.currentTravelTeam, 120);
  answers.height = optionalTrimmedString(raw.height, 40);
  answers.statesInterestedIn = optionalTrimmedString(raw.statesInterestedIn, 200);
  answers.actSat = optionalTrimmedString(raw.actSat, 80);

  const weightLbs = optionalInt(raw.weightLbs);
  if (raw.weightLbs !== undefined && weightLbs === undefined) {
    return { ok: false, error: "Invalid weight." };
  }
  if (weightLbs !== undefined) {
    answers.weightLbs = weightLbs;
  }

  const sixtyYardTime = optionalFloat(raw.sixtyYardTime);
  if (raw.sixtyYardTime !== undefined && sixtyYardTime === undefined) {
    return { ok: false, error: "Invalid 60-yard time." };
  }
  if (sixtyYardTime !== undefined) {
    answers.sixtyYardTime = sixtyYardTime;
  }

  const exitVeloMph = optionalFloat(raw.exitVeloMph);
  if (raw.exitVeloMph !== undefined && exitVeloMph === undefined) {
    return { ok: false, error: "Invalid exit velo." };
  }
  if (exitVeloMph !== undefined) {
    answers.exitVeloMph = exitVeloMph;
  }

  const infieldThrowVeloMph = optionalFloat(raw.infieldThrowVeloMph);
  if (raw.infieldThrowVeloMph !== undefined && infieldThrowVeloMph === undefined) {
    return { ok: false, error: "Invalid infield throw velo." };
  }
  if (infieldThrowVeloMph !== undefined) {
    answers.infieldThrowVeloMph = infieldThrowVeloMph;
  }

  const outfieldThrowVeloMph = optionalFloat(raw.outfieldThrowVeloMph);
  if (raw.outfieldThrowVeloMph !== undefined && outfieldThrowVeloMph === undefined) {
    return { ok: false, error: "Invalid outfield throw velo." };
  }
  if (outfieldThrowVeloMph !== undefined) {
    answers.outfieldThrowVeloMph = outfieldThrowVeloMph;
  }

  const pitchingVeloMph = optionalFloat(raw.pitchingVeloMph);
  if (raw.pitchingVeloMph !== undefined && pitchingVeloMph === undefined) {
    return { ok: false, error: "Invalid pitching velo." };
  }
  if (pitchingVeloMph !== undefined) {
    answers.pitchingVeloMph = pitchingVeloMph;
  }

  return { ok: true, answers };
}

export async function getOrCreateRecruitingProfile(userId: string) {
  const existing = await prisma.recruitingProfile.findUnique({ where: { userId } });
  if (existing) {
    return existing;
  }
  return prisma.recruitingProfile.create({
    data: { userId, enabled: false },
  });
}

export function programAgeGroupLabel(ageGroup: string | null | undefined) {
  switch (ageGroup) {
    case "AGE_8_11":
      return "8-11";
    case "AGE_12_15":
      return "12-15";
    case "AGE_16_18":
      return "16-18";
    default:
      return ageGroup?.trim() || null;
  }
}

/** Players with recruiting help on and no coach school list yet. */
export async function countRecruitingWaitingOnList() {
  return prisma.recruitingProfile.count({
    where: {
      enabled: true,
      OR: [{ coachSchoolList: null }, { coachSchoolList: "" }],
      user: { isTestAccount: false },
    },
  });
}

export async function getRecruitingTestingSnapshotForUser(
  userId: string,
): Promise<RecruitingTestingSnapshot | null> {
  const summary = await getMyTestingSummaryForUser(userId);
  if (!summary || summary.metrics.length === 0) {
    return null;
  }

  const wanted = new Set<string>(RECRUITING_TESTING_METRIC_KEYS);
  const metrics = summary.metrics
    .filter((metric) => wanted.has(metric.key) && metric.latest && metric.latest.best != null)
    .map((metric) => ({
      key: metric.key,
      label: metric.label,
      unit: metric.unit,
      value: metric.latest!.best as number,
      date: metric.latest!.date,
    }));

  if (metrics.length === 0) {
    return null;
  }

  const dates = metrics.map((metric) => metric.date).sort();
  return {
    testDate: dates[dates.length - 1] ?? null,
    metrics,
  };
}
