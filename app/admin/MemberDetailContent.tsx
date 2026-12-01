"use client";

import { useState } from "react";
import SendCoachVideoPanel from "@/app/admin/SendCoachVideoPanel";
import MemberProfileCard from "@/app/admin/MemberProfileCard";
import {
  formatAssessmentCallDateTime,
  toAssessmentCallInputValues,
} from "@/lib/assessment-call";
import { formatOptionalDate, formatOptionalDateTime } from "@/lib/format-date";
import { formatDatabaseTierLabel, validDatabaseTiers, type DatabaseTier } from "@/lib/membership";
import AdminFixItGrantPanel from "@/app/admin/AdminFixItGrantPanel";
import AdminGameReadyGrantPanel from "@/app/admin/AdminGameReadyGrantPanel";
import AdminProductAccessPanel from "@/app/admin/AdminProductAccessPanel";
import AdminMemberPlanBadge from "@/app/admin/AdminMemberPlanBadge";
import AdminMembershipLevelSection from "@/app/admin/AdminMembershipLevelSection";
import AdminMembershipSubscriptionPanel from "@/app/admin/AdminMembershipSubscriptionPanel";
import AdminMemberCommissionPanel from "@/app/admin/AdminMemberCommissionPanel";
import AdminMemberClubReportPanel from "@/app/admin/AdminMemberClubReportPanel";
import AdminMemberRecruitingPanel from "@/app/admin/AdminMemberRecruitingPanel";
import AdminMediaOptOutToggle from "@/app/admin/AdminMediaOptOutToggle";
import type { MembershipBillingIntervalKey } from "@/lib/membership-billing-shared";
import type { MembershipLevelKey } from "@/lib/membership-levels-shared";
import type { MemberProductAccessSummary } from "@/lib/admin-product-access-shared";
import type { InPersonTrainingInfo } from "@/lib/in-person-training-shared";

export type MemberDetail = {
  id: string;
  name: string | null;
  email: string;
  membershipTier: DatabaseTier;
  membershipLevel: MembershipLevelKey | null;
  membershipLevelExpiresAt: string | null;
  planDisplayLabel: string;
  planBadgeLabel: string;
  planExpiryLabel: string | null;
  baseTierLabel: string;
  productAccessCompact: string;
  productAccess: MemberProductAccessSummary;
  signupDate: string;
  lastActiveAt: string | null;
  submissionCount: number;
  assessmentCallBooked: boolean;
  assessmentCallDate: string | null;
  twelveWeekCallBooked: boolean;
  twelveWeekCallScheduledAt: string | null;
  monthlySubmissionsRemaining: number | null;
  playbookSubmissionsRemaining: number | null;
  playbookSubmissionsLimit: number | null;
  organizationId: string | null;
  organizationName: string | null;
  clubReportExcluded: boolean;
  adminNotes: string | null;
  legalAcceptance: {
    termsVersion: string | null;
    termsAcceptedAt: string | null;
    termsAcceptedAtLabel: string;
    acceptedByName: string | null;
    acceptedAsParent: boolean;
    agreementRoleLabel: string;
    mediaConsent: boolean;
    mediaOptOutAll: boolean;
    mediaConsentLabel: string;
    mediaDisplayStatus: import("@/lib/media-consent-shared").MediaDisplayStatus;
  };
  inPersonTraining: InPersonTrainingInfo;
  hasStripeSubscription: boolean;
  stripeCustomerId: string | null;
  membershipSubscription: {
    level: MembershipLevelKey;
    levelLabel: string;
    status: string;
    statusLabel: string;
    billingInterval: MembershipBillingIntervalKey;
    billingLine: string;
    foundingDiscountLine: string | null;
    pendingChangeNotices: string[];
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
    pendingLevel: MembershipLevelKey | null;
    pendingBillingInterval: MembershipBillingIntervalKey | null;
    startedAt: string;
    showNextBilling: boolean;
    canceledOnLabel: string | null;
    annualRefund: {
      canRefund: boolean;
      refundWindowLabel: string | null;
      refundLines: string[];
      totalRefundableCents: number;
      confirmMessage: string;
    } | null;
  } | null;
  memberProfile: {
    hasProfile: boolean;
    position: string | null;
    age: number | null;
    graduationYear: number | null;
    currentTeam: string | null;
    level: string | null;
    playerBio: string | null;
  };
  coachingSubmissions: Array<{
    id: string;
    type: "SWING" | "MENTAL";
    title: string;
    subtitle: string;
    createdAt: string;
    status: string;
  }>;
  goalCheckins: Array<{
    id: number;
    monthlyFocus: string;
    createdAt: string;
    status: string;
  }>;
  marketingEmailsSent: Array<{
    id: string;
    type: string;
    typeLabel: string;
    subject: string | null;
    deliveryToEmail: string | null;
    sentAt: string;
  }>;
  playbook: {
    overallComplete: boolean;
    completedAt: string | null;
    coachNotes: string | null;
    percentComplete: number;
    chapters: Array<{
      chapterNumber: number;
      chapterTitle: string;
      completed: boolean;
      completedAt: string | null;
      sharedAt: string | null;
      sharedReflections: Array<{
        questionNumber: number;
        questionText: string;
        answer: string | null;
        sharedAt: string | null;
      }>;
    }>;
  } | null;
  commission: {
    orgId: string;
    orgName: string;
    commissionEligible: boolean;
    commissionIneligibleReason: string | null;
    commissionEligibleAdminOverride: boolean;
    commissionOverrideNote: string | null;
    eligibilityLabel: string;
  } | null;
  dailyChallenge?: {
    completedAllTime: number;
    completedThisMonth: number;
    currentStreak: number;
    longestStreak: number;
  };
};

type MemberDetailContentProps = {
  detail: MemberDetail;
  tierDraft: DatabaseTier;
  notesDraft: string;
  playbookNotesDraft: string;
  callDate: string;
  callTime: string;
  tierError: string;
  tierSuccess: string;
  notesError: string;
  notesSuccess: string;
  playbookNotesError: string;
  playbookNotesSuccess: string;
  callError: string;
  callSuccess: string;
  showCallForm: boolean;
  isSavingTier: boolean;
  isSavingNotes: boolean;
  isSavingPlaybookNotes: boolean;
  isSavingCall: boolean;
  hideStickyActions?: boolean;
  onTierDraftChange: (tier: DatabaseTier) => void;
  onNotesDraftChange: (notes: string) => void;
  onPlaybookNotesDraftChange: (notes: string) => void;
  onCallDateChange: (date: string) => void;
  onCallTimeChange: (time: string) => void;
  onSaveTier: () => void;
  onSaveNotes: () => void;
  onSavePlaybookNotes: () => void;
  onSaveCall: () => void;
  onClearCall: () => void;
  onOpenCallEditForm: () => void;
  onCancelCallForm: () => void;
  onMemberUpdated: (member: MemberDetail) => void;
};

export default function MemberDetailContent({
  detail,
  tierDraft,
  notesDraft,
  playbookNotesDraft,
  callDate,
  callTime,
  tierError,
  tierSuccess,
  notesError,
  notesSuccess,
  playbookNotesError,
  playbookNotesSuccess,
  callError,
  callSuccess,
  showCallForm,
  isSavingTier,
  isSavingNotes,
  isSavingPlaybookNotes,
  isSavingCall,
  hideStickyActions = false,
  onTierDraftChange,
  onNotesDraftChange,
  onPlaybookNotesDraftChange,
  onCallDateChange,
  onCallTimeChange,
  onSaveTier,
  onSaveNotes,
  onSavePlaybookNotes,
  onSaveCall,
  onClearCall,
  onOpenCallEditForm,
  onCancelCallForm,
  onMemberUpdated,
}: MemberDetailContentProps) {
  const isTwelveWeekMember = detail.membershipTier === "TWELVE_WEEK";
  const callBooked = isTwelveWeekMember
    ? detail.twelveWeekCallBooked
    : detail.assessmentCallBooked;
  const callScheduledAt = isTwelveWeekMember
    ? detail.twelveWeekCallScheduledAt
    : detail.assessmentCallDate;
  const callSectionTitle = isTwelveWeekMember ? "Scheduled Check-In Call" : "Assessment Call";
  const [showSendVideo, setShowSendVideo] = useState(false);

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-zinc-100">
          {detail.name?.trim() || "Unnamed member"}
        </h3>
        <p className="mt-1 text-sm text-zinc-300">{detail.email}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex flex-col gap-1">
            <AdminMemberPlanBadge
              planBadgeLabel={detail.planBadgeLabel}
              planTooltipLabel={detail.planDisplayLabel}
              planExpiryLabel={detail.planExpiryLabel}
            />
            <p className="text-xs text-zinc-500">Base tier: {detail.baseTierLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowSendVideo((current) => !current)}
            className="rounded-full bg-[#22c55e] px-4 py-2 text-sm font-semibold text-black"
          >
            Send video
          </button>
        </div>
      </div>

      {showSendVideo ? (
        <SendCoachVideoPanel
          userId={detail.id}
          playerLabel={detail.name?.trim() || detail.email}
          onClose={() => setShowSendVideo(false)}
        />
      ) : null}

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4 text-sm text-zinc-300">
        <p>
          <span className="font-semibold text-zinc-100">Member since:</span>{" "}
          {formatOptionalDate(detail.signupDate)}
        </p>
        <p className="mt-2">
          <span className="font-semibold text-zinc-100">Last active:</span>{" "}
          {detail.lastActiveAt ? formatOptionalDateTime(detail.lastActiveAt) : "Not available"}
        </p>
        <p className="mt-2">
          <span className="font-semibold text-zinc-100">Submission count:</span>{" "}
          {detail.submissionCount}
        </p>
        {(detail.membershipTier === "FREE" || isTwelveWeekMember) && (
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Call status:</span>{" "}
            {callBooked && callScheduledAt ? (
              <>Booked - {formatAssessmentCallDateTime(new Date(callScheduledAt))}</>
            ) : (
              "Not Booked"
            )}
          </p>
        )}
        {isTwelveWeekMember ? (
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Coaching submissions:</span> Unlimited
          </p>
        ) : detail.playbookSubmissionsRemaining !== null &&
          detail.playbookSubmissionsLimit !== null ? (
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Submissions left:</span>{" "}
            {detail.playbookSubmissionsRemaining} of {detail.playbookSubmissionsLimit}
          </p>
        ) : detail.monthlySubmissionsRemaining !== null ? (
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Monthly submissions remaining:</span>{" "}
            {detail.monthlySubmissionsRemaining}
          </p>
        ) : null}
        {detail.membershipSubscription ? (
          <AdminMembershipSubscriptionPanel detail={detail} onMemberUpdated={onMemberUpdated} />
        ) : detail.hasStripeSubscription ? (
          <p className="mt-2 text-yellow-100">Legacy Stripe subscription on file.</p>
        ) : null}
        {detail.commission ? (
          <div className="mt-4">
            <AdminMemberCommissionPanel
              memberId={detail.id}
              commission={detail.commission}
              onUpdated={onMemberUpdated}
            />
          </div>
        ) : null}
        {detail.organizationId && detail.organizationName ? (
          <div className="mt-4">
            <AdminMemberClubReportPanel
              memberId={detail.id}
              organizationName={detail.organizationName}
              clubReportExcluded={detail.clubReportExcluded}
              onUpdated={onMemberUpdated}
            />
          </div>
        ) : null}
      </div>

      <MemberProfileCard profile={detail.memberProfile} />

      <div className="mt-4">
        <AdminMemberRecruitingPanel memberId={detail.id} />
      </div>

      {detail.dailyChallenge ? (
        <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4 text-sm text-zinc-300">
          <p className="font-semibold text-zinc-100">Daily Challenge</p>
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Completed (all time):</span>{" "}
            {detail.dailyChallenge.completedAllTime}
          </p>
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Completed (this month):</span>{" "}
            {detail.dailyChallenge.completedThisMonth}
          </p>
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Current streak:</span>{" "}
            {detail.dailyChallenge.currentStreak} day
            {detail.dailyChallenge.currentStreak === 1 ? "" : "s"}
          </p>
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Longest streak:</span>{" "}
            {detail.dailyChallenge.longestStreak} day
            {detail.dailyChallenge.longestStreak === 1 ? "" : "s"}
          </p>
        </div>
      ) : null}

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4 text-sm text-zinc-300">
        <p className="font-semibold text-zinc-100">Legal agreement</p>
        <p className="mt-2">
          <span className="font-semibold text-zinc-100">Terms version:</span>{" "}
          {detail.legalAcceptance.termsVersion ?? "Not accepted"}
        </p>
        <p className="mt-2">
          <span className="font-semibold text-zinc-100">Accepted:</span>{" "}
          {detail.legalAcceptance.termsAcceptedAtLabel}
        </p>
        {detail.legalAcceptance.acceptedByName ? (
          <p className="mt-2">
            <span className="font-semibold text-zinc-100">Agreed by:</span>{" "}
            {detail.legalAcceptance.acceptedByName} ({detail.legalAcceptance.agreementRoleLabel})
          </p>
        ) : null}
        <AdminMediaOptOutToggle
          memberId={detail.id}
          mediaOptOutAll={detail.legalAcceptance.mediaOptOutAll}
          mediaDisplayStatus={detail.legalAcceptance.mediaDisplayStatus}
        />
      </div>

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4 text-sm text-zinc-300">
        <p className="font-semibold text-zinc-100">In-person training info</p>
        <p className="mt-2">
          <span className="font-semibold text-zinc-100">Trains in person:</span>{" "}
          {detail.inPersonTraining.trainsInPerson ? "Yes" : "No"}
        </p>
        {detail.inPersonTraining.trainsInPerson ? (
          <>
            <p className="mt-2">
              <span className="font-semibold text-zinc-100">Emergency contact:</span>{" "}
              {detail.inPersonTraining.emergencyContactName &&
              detail.inPersonTraining.emergencyContactPhone
                ? `${detail.inPersonTraining.emergencyContactName} (${detail.inPersonTraining.emergencyContactPhone})`
                : "Not set"}
            </p>
            <p className="mt-2">
              <span className="font-semibold text-zinc-100">Medical notes:</span>{" "}
              {detail.inPersonTraining.medicalNotes?.trim() || "None"}
            </p>
          </>
        ) : null}
      </div>

      {detail.membershipTier === "FREE" || isTwelveWeekMember ? (
        <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
          <p className="text-sm font-semibold text-zinc-100">{callSectionTitle}</p>
          {!showCallForm ? (
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenCallEditForm}
                className="inline-flex rounded-full bg-[#22c55e] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#35db72]"
              >
                {callBooked ? "Edit Call Booking" : "Mark Call Booked"}
              </button>
              {callBooked ? (
                <button
                  type="button"
                  onClick={onClearCall}
                  disabled={isSavingCall}
                  className="inline-flex rounded-full border border-[#2b3650] bg-black/40 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:border-[#7f9434] hover:text-[#98b144] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Clear Call
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <p className="text-xs text-zinc-400">
                Enter the date and time in Central Time (America/Chicago).
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-zinc-300">
                  Call date
                  <input
                    type="date"
                    value={callDate}
                    onChange={(event) => onCallDateChange(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-[#2b3650] bg-black/40 px-3 py-2 text-zinc-100"
                  />
                </label>
                <label className="block text-sm text-zinc-300">
                  Call time
                  <input
                    type="time"
                    value={callTime}
                    onChange={(event) => onCallTimeChange(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-[#2b3650] bg-black/40 px-3 py-2 text-zinc-100"
                  />
                </label>
              </div>
              {callError ? <p className="text-sm text-red-300">{callError}</p> : null}
              {callSuccess ? <p className="text-sm text-[#9df3bd]">{callSuccess}</p> : null}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onSaveCall}
                  disabled={isSavingCall}
                  className="inline-flex rounded-full bg-[#22c55e] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#35db72] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingCall ? "Saving..." : "Save Call"}
                </button>
                <button
                  type="button"
                  onClick={onCancelCallForm}
                  disabled={isSavingCall}
                  className="inline-flex rounded-full border border-[#2b3650] bg-black/40 px-4 py-2 text-sm font-semibold text-zinc-200 transition hover:border-[#7f9434] hover:text-[#98b144] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
        <p className="text-sm font-semibold text-zinc-100">Coaching Submissions</p>
        {detail.coachingSubmissions.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-400">No coaching submissions yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {detail.coachingSubmissions.map((submission) => (
              <div
                key={`${submission.type}-${submission.id}`}
                className="rounded-lg border border-[#2b3650] bg-black/30 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-zinc-100">{submission.title}</p>
                  <span className="rounded-full bg-[#22c55e]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#9df3bd]">
                    {submission.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  {submission.type === "SWING" ? "Swing Analysis" : "Mental Game"} -{" "}
                  {submission.subtitle}
                </p>
                <p className="mt-1 text-xs text-zinc-500">{formatOptionalDateTime(submission.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
        <p className="text-sm font-semibold text-zinc-100">Goal Check-Ins</p>
        {detail.goalCheckins.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-400">No goal check-ins yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {detail.goalCheckins.map((checkin) => (
              <div
                key={checkin.id}
                className="rounded-lg border border-[#2b3650] bg-black/30 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-zinc-100">{checkin.monthlyFocus}</p>
                  <span className="rounded-full bg-[#22c55e]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#9df3bd]">
                    {checkin.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-500">{formatOptionalDateTime(checkin.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
        <p className="text-sm font-semibold text-zinc-100">Marketing emails sent</p>
        <p className="mt-1 text-xs text-zinc-500">
          Logged marketing pipeline sends (welcome, reminders, follow-ups). Older rows may omit subject or
          delivery address.
        </p>
        {detail.marketingEmailsSent.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-400">No marketing emails logged for this account.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm text-zinc-200">
              <thead>
                <tr className="border-b border-[#2b3650] text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3">Sent to</th>
                  <th className="py-2">Sent</th>
                </tr>
              </thead>
              <tbody>
                {detail.marketingEmailsSent.map((row) => (
                  <tr key={row.id} className="border-b border-[#2b3650]/60">
                    <td className="py-2 pr-3 align-top">
                      <span className="text-zinc-100">{row.typeLabel}</span>
                      <span className="ml-2 font-mono text-xs text-zinc-500">({row.type})</span>
                    </td>
                    <td className="py-2 pr-3 align-top text-zinc-300">
                      {row.subject?.trim() || "-"}
                    </td>
                    <td className="py-2 pr-3 align-top font-mono text-xs text-zinc-400">
                      {row.deliveryToEmail?.trim() || "-"}
                    </td>
                    <td className="py-2 align-top text-xs text-zinc-500">
                      {formatOptionalDateTime(row.sentAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
        <p className="text-sm font-semibold text-zinc-100">Playbook</p>
        {!detail.playbook ? (
          <p className="mt-3 text-sm text-zinc-400">No playbook progress yet.</p>
        ) : (
          <div className="mt-3 space-y-4">
            <p className="text-sm text-zinc-300">
              <span className="font-semibold text-zinc-100">Overall completion:</span>{" "}
              {detail.playbook.percentComplete}%
            </p>
            <div className="space-y-2">
              {detail.playbook.chapters.map((chapter) => (
                <p key={chapter.chapterNumber} className="text-sm text-zinc-300">
                  Chapter {chapter.chapterNumber}: {chapter.chapterTitle} -{" "}
                  {chapter.completed ? "Complete" : "In progress"}
                </p>
              ))}
            </div>

            {detail.playbook.chapters.some((chapter) => chapter.sharedReflections.length > 0) ? (
              <div className="space-y-4">
                <p className="text-sm font-semibold text-zinc-100">
                  Shared Reflections With Coach Broc
                </p>
                {detail.playbook.chapters.map((chapter) => {
                  if (chapter.sharedReflections.length === 0) {
                    return null;
                  }

                  return (
                    <div
                      key={chapter.chapterNumber}
                      className="rounded-lg border border-[#2b3650] bg-black/30 p-3"
                    >
                      <p className="text-sm font-semibold text-zinc-100">
                        Chapter {chapter.chapterNumber}: {chapter.chapterTitle}
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Shared {formatOptionalDateTime(chapter.sharedAt)}
                      </p>
                      <div className="mt-3 space-y-3">
                        {chapter.sharedReflections.map((reflection) => (
                          <div key={reflection.questionNumber}>
                            <p className="text-xs font-medium text-[#9df3bd]">
                              {reflection.questionText}
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-200">
                              {reflection.answer?.trim() || "No answer provided."}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-zinc-400">No shared reflections yet.</p>
            )}

            <div>
              <p className="text-sm font-semibold text-zinc-100">Private Playbook Coach Notes</p>
              <textarea
                value={playbookNotesDraft}
                onChange={(event) => onPlaybookNotesDraftChange(event.target.value)}
                rows={4}
                placeholder="Add private notes about this member's playbook reflections..."
                className="mt-3 w-full rounded-lg border border-[#2b3650] bg-black/40 px-3 py-2 text-sm text-zinc-100"
              />
              {playbookNotesError ? (
                <p className="mt-3 text-sm text-red-300">{playbookNotesError}</p>
              ) : null}
              {playbookNotesSuccess ? (
                <p className="mt-3 text-sm text-[#9df3bd]">{playbookNotesSuccess}</p>
              ) : null}
              <button
                type="button"
                onClick={onSavePlaybookNotes}
                disabled={isSavingPlaybookNotes}
                className="mt-4 inline-flex rounded-full bg-[#22c55e] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#35db72] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingPlaybookNotes ? "Saving..." : "Save Playbook Notes"}
              </button>
            </div>
          </div>
        )}
      </div>

      <AdminProductAccessPanel
        memberId={detail.id}
        memberEmail={detail.email}
        productAccess={detail.productAccess}
        onUpdated={onMemberUpdated}
      />

      <AdminFixItGrantPanel
        memberId={detail.id}
        membershipLevel={detail.membershipLevel}
        onUpdated={onMemberUpdated}
      />

      <AdminGameReadyGrantPanel
        memberId={detail.id}
        membershipLevel={detail.membershipLevel}
        onUpdated={onMemberUpdated}
      />

      <AdminMembershipLevelSection detail={detail} onUpdated={onMemberUpdated} />

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
        <p className="text-sm font-semibold text-zinc-100">Manual Tier Override</p>
        <p className="mt-2 text-xs text-zinc-400">
          Update this member&apos;s tier directly without Stripe checkout. Stripe billing fields are
          cleared when you save.
        </p>
        <label className="mt-4 block text-sm text-zinc-300">
          Membership tier
          <select
            value={tierDraft}
            onChange={(event) => onTierDraftChange(event.target.value as DatabaseTier)}
            className="mt-2 w-full rounded-lg border border-[#2b3650] bg-black/40 px-3 py-2 text-zinc-100"
          >
            {validDatabaseTiers.map((tier) => (
              <option key={tier} value={tier}>
                {formatDatabaseTierLabel(tier)}
              </option>
            ))}
          </select>
        </label>
        {tierError && !hideStickyActions ? (
          <p className="mt-3 text-sm text-red-300">{tierError}</p>
        ) : null}
        {tierSuccess && !hideStickyActions ? (
          <p className="mt-3 text-sm text-[#9df3bd]">{tierSuccess}</p>
        ) : null}
        {!hideStickyActions ? (
          <button
            type="button"
            onClick={onSaveTier}
            disabled={isSavingTier}
            className="mt-4 inline-flex rounded-full bg-[#22c55e] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#35db72] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSavingTier ? "Saving..." : "Save Tier"}
          </button>
        ) : null}
      </div>

      <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
        <p className="text-sm font-semibold text-zinc-100">Private Coach Notes</p>
        <p className="mt-2 text-xs text-zinc-400">These notes are only visible in the admin portal.</p>
        <textarea
          value={notesDraft}
          onChange={(event) => onNotesDraftChange(event.target.value)}
          rows={5}
          placeholder="Add private notes about this member..."
          className="mt-4 w-full rounded-lg border border-[#2b3650] bg-black/40 px-3 py-2 text-sm text-zinc-100"
        />
        {notesError && !hideStickyActions ? (
          <p className="mt-3 text-sm text-red-300">{notesError}</p>
        ) : null}
        {notesSuccess && !hideStickyActions ? (
          <p className="mt-3 text-sm text-[#9df3bd]">{notesSuccess}</p>
        ) : null}
        {!hideStickyActions ? (
          <button
            type="button"
            onClick={onSaveNotes}
            disabled={isSavingNotes}
            className="mt-4 inline-flex rounded-full bg-[#22c55e] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#35db72] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSavingNotes ? "Saving..." : "Save Notes"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
