import assert from "node:assert/strict";
import {
  buildRecruitingHelpAlertEmailContent,
  buildRecruitingHelpPlayerDisplayName,
  shouldNotifyRecruitingHelpFirstAnswersSave,
} from "../lib/recruiting-help-alert-shared";
import {
  buildRecruitingCopyForResearch,
  emptyRecruitingAnswers,
  isRecruitingWaitingOnList,
  labelForRecruitingLocation,
  RECRUITING_HOMETOWN_LABEL,
} from "../lib/recruiting-shared";

const answers = {
  ...emptyRecruitingAnswers(),
  gradYear: 2027,
  primaryPosition: "Shortstop",
  levelsOpenTo: ["D3", "NAIA"],
  locationPreference: "MIDWEST",
  schoolSize: "MEDIUM",
  scholarshipImportance: "SOMEWHAT",
  bats: "R",
  throws: "R",
  highSchool: "Lincoln HS",
  graduationCityState: "Naperville, IL",
  currentTravelTeam: "LCB Select",
  height: "5'10\"",
  weightLbs: 165,
  sixtyYardTime: 7.1,
  exitVeloMph: 88,
  infieldThrowVeloMph: 82,
  statesInterestedIn: "IL, IN, WI",
  actSat: "ACT 28",
  videoUrl: "https://example.com/skills",
};

const copy = buildRecruitingCopyForResearch({
  firstName: "Patrick",
  ageGroupLabel: "16-18",
  profile: answers,
  testingSnapshot: {
    testDate: "2026-11-01",
    metrics: [
      { key: "sixty_yard", label: "60-Yard Dash", unit: "sec", value: 7.05, date: "2026-11-01" },
      { key: "exit_velo_tee", label: "Exit Velo (Tee)", unit: "mph", value: 90, date: "2026-11-01" },
      { key: "bat_speed", label: "Bat Speed", unit: "mph", value: 68, date: "2026-11-01" },
    ],
  },
});

assert.ok(copy.includes("Player: Patrick"));
assert.ok(copy.includes("Age group: 16-18"));
assert.ok(copy.includes("Grad year: 2027"));
assert.ok(copy.includes("Levels open to: D3, NAIA"));
assert.ok(copy.includes("Bats / Throws: R / R"));
assert.ok(copy.includes(`${RECRUITING_HOMETOWN_LABEL}: Naperville, IL`));
assert.ok(copy.includes("Skills video: https://example.com/skills"));
assert.ok(copy.includes("LCB testing (2026-11-01):"));
assert.ok(copy.includes("60-Yard Dash: 7.05 sec"));
assert.ok(!copy.toLowerCase().includes("email"));
assert.ok(!copy.toLowerCase().includes("phone"));

assert.equal(
  labelForRecruitingLocation("DRIVING_DISTANCE"),
  "Within driving distance (about 4 hours)",
);
assert.equal(
  labelForRecruitingLocation("CLOSE_TO_HOME"),
  "Within driving distance (about 4 hours)",
);
assert.equal(labelForRecruitingLocation("ANYWHERE_FLYING"), "Anywhere, flying is OK");

assert.equal(
  isRecruitingWaitingOnList({ enabled: true, coachSchoolList: null }),
  true,
);
assert.equal(
  isRecruitingWaitingOnList({ enabled: true, coachSchoolList: " - School A" }),
  false,
);
assert.equal(
  isRecruitingWaitingOnList({ enabled: false, coachSchoolList: null }),
  false,
);

assert.equal(
  shouldNotifyRecruitingHelpFirstAnswersSave({
    previousAnswersUpdatedAt: null,
    nextEnabled: true,
    answersSavedInRequest: true,
  }),
  true,
);
assert.equal(
  shouldNotifyRecruitingHelpFirstAnswersSave({
    previousAnswersUpdatedAt: new Date(),
    nextEnabled: true,
    answersSavedInRequest: true,
  }),
  false,
);
assert.equal(
  shouldNotifyRecruitingHelpFirstAnswersSave({
    previousAnswersUpdatedAt: null,
    nextEnabled: true,
    answersSavedInRequest: false,
  }),
  false,
);
assert.equal(
  shouldNotifyRecruitingHelpFirstAnswersSave({
    previousAnswersUpdatedAt: null,
    nextEnabled: false,
    answersSavedInRequest: true,
  }),
  false,
);

assert.equal(
  buildRecruitingHelpPlayerDisplayName({
    playerFirstName: "Alex",
    playerLastName: "Rivera",
    email: "alex@example.com",
  }),
  "Alex Rivera",
);

const alert = buildRecruitingHelpAlertEmailContent({
  playerName: "Alex Rivera",
  userId: "user_123",
  appBaseUrl: "https://lcbtraining.com",
});
assert.equal(alert.subject, "Alex Rivera turned on recruiting help");
assert.ok(alert.text.includes("https://lcbtraining.com/admin/players/members?member=user_123"));

console.log("test-recruiting-shared: ok");
