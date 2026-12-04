"use client";

import CoachingSubmissionConfirmation from "@/app/components/CoachingSubmissionConfirmation";
import ResponsiveOverlay from "@/app/components/mobile/ResponsiveOverlay";
import ProgramNoteField from "@/app/components/ProgramNoteField";
import SubmissionChipGroup from "@/app/components/SubmissionChipGroup";
import {
  SUBMISSION_LOOK_AT_LABEL,
  SUBMISSION_NOTE_LABEL,
  SUBMISSION_NOTE_PLACEHOLDER,
  SUBMISSION_VIDEO_CATEGORY_LABEL,
  SUBMISSION_VIDEO_CATEGORY_OPTIONS,
  SUBMISSION_WHERE_LABEL,
  SUBMISSION_WHERE_OPTIONS,
  getSubmissionLookAtOptions,
  validateSubmissionLookAt,
  validateSubmissionNote,
  validateSubmissionVideoCategory,
  validateSubmissionWhere,
  type SubmissionVideoCategory,
} from "@/lib/submission-form-shared";
import {
  MAX_SUBMISSION_VIDEO_BYTES,
  SUBMISSION_VIDEO_MAX_SIZE_LABEL,
  SUBMISSION_VIDEO_TOO_LARGE_MESSAGE,
  SUBMISSION_VIDEO_UPLOAD_FAILED_MESSAGE,
} from "@/lib/submission-video-limits";
import { uploadVideoPosterForR2Key } from "@/lib/video-poster-capture-client";
import {
  uploadVideoToPresignedUrl,
  type PresignedSwingUploadResponse,
} from "@/lib/swing-submission-upload-client";
import type {
  SwingResponsePreferenceValue,
  SwingSubmissionConfirmationVariant,
} from "@/lib/coaching-submission-confirmation-shared";
import CoachingSubmissionUsageNotice from "@/app/components/CoachingSubmissionUsageNotice";
import SwingAllowanceChoice from "@/app/coaching-submissions/SwingAllowanceChoice";
import type { formatReviewAllowanceDisplay } from "@/lib/coaching-submission-display-shared";
import type {
  CoachingAllowancePickerOption,
  CoachingAllowancePoolId,
} from "@/lib/coaching-submission-pool-shared";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

type SwingAnalysisFormProps = {
  confirmationVariant: SwingSubmissionConfirmationVariant;
  defaultHideResponsePreference?: boolean;
  /** When set (and not using playbook pool), hides the chooser and submits this preference. */
  forcedResponsePreference?: SwingResponsePreferenceValue | null;
  weeklyFocusTitle?: string | null;
  swingAllowanceOptions: CoachingAllowancePickerOption[];
  requiresSwingAllowanceChoice: boolean;
  coachingSubmissionPeriod: string | null;
  extraReviewUseByIso: string | null;
  quotaFallbackCopy: ReturnType<typeof formatReviewAllowanceDisplay>;
};

export default function SwingAnalysisForm({
  confirmationVariant,
  defaultHideResponsePreference = false,
  forcedResponsePreference = null,
  weeklyFocusTitle = null,
  swingAllowanceOptions,
  requiresSwingAllowanceChoice,
  coachingSubmissionPeriod,
  extraReviewUseByIso,
  quotaFallbackCopy,
}: SwingAnalysisFormProps) {
  const router = useRouter();
  const [playerName, setPlayerName] = useState("");
  const [videoFileName, setVideoFileName] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [handedness, setHandedness] = useState("Right-handed hitter");
  const [whereWasThis, setWhereWasThis] = useState<string | null>(null);
  const [videoCategory, setVideoCategory] = useState<SubmissionVideoCategory | null>(null);
  const [lookAtFocus, setLookAtFocus] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [responsePreference, setResponsePreference] = useState<"VIDEO_RESPONSE" | "WRITTEN_RESPONSE">(
    "VIDEO_RESPONSE",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [videoUploadProcessing, setVideoUploadProcessing] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedNotes, setSubmittedNotes] = useState("");
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [submissionComplete, setSubmissionComplete] = useState(false);
  const [selectedAllowancePool, setSelectedAllowancePool] = useState<CoachingAllowancePoolId | null>(
    null,
  );

  const resolvedAllowancePool = useMemo(() => {
    if (requiresSwingAllowanceChoice) {
      return selectedAllowancePool;
    }
    const submittable = swingAllowanceOptions.filter((option) => option.canSubmit);
    if (submittable.length === 1) {
      return submittable[0]!.poolId;
    }
    return null;
  }, [requiresSwingAllowanceChoice, selectedAllowancePool, swingAllowanceOptions]);

  const effectiveForcedPreference =
    resolvedAllowancePool === "playbook-lifetime"
      ? null
      : (forcedResponsePreference ??
        (defaultHideResponsePreference ? ("WRITTEN_RESPONSE" as const) : null));
  const showResponsePreference = effectiveForcedPreference == null;

  const submitButtonLabel = (() => {
    if (!isSubmitting) {
      return "Submit Coaching Submission";
    }

    if (uploadProgress !== null && uploadProgress < 100) {
      return `Uploading... ${uploadProgress}%`;
    }

    if (videoUploadProcessing) {
      return "Processing video...";
    }

    if (uploadProgress !== null) {
      return "Uploading...";
    }

    return "Uploading...";
  })();

  const finishAfterSubmit = () => {
    setSubmissionComplete(true);
    setShowConfirmationModal(true);
    window.history.replaceState(null, "", "/coaching-submissions?submitted=swing");
  };

  const closeConfirmation = () => {
    setShowConfirmationModal(false);
    router.replace("/coaching-submissions");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionComplete) {
      return;
    }
    setSubmitError("");
    setUploadProgress(null);
    setVideoUploadProcessing(false);

    if (!playerName.trim()) {
      setSubmitError("Please provide the player name.");
      return;
    }

    if (requiresSwingAllowanceChoice && !selectedAllowancePool) {
      setSubmitError("Choose what you want from Coach Broc before submitting.");
      return;
    }

    if (!resolvedAllowancePool) {
      setSubmitError("No coaching allowance is available for this submission.");
      return;
    }

    if (!videoFileName && !videoUrl.trim()) {
      setSubmitError("Please upload a video file or provide a video URL.");
      return;
    }

    if (videoFile && videoFile.size > MAX_SUBMISSION_VIDEO_BYTES) {
      setSubmitError(SUBMISSION_VIDEO_TOO_LARGE_MESSAGE);
      return;
    }

    const whereValidation = validateSubmissionWhere(whereWasThis ?? "");
    if (!whereValidation.ok) {
      setSubmitError(whereValidation.error);
      return;
    }

    const categoryValidation = validateSubmissionVideoCategory(videoCategory ?? "");
    if (!categoryValidation.ok) {
      setSubmitError(categoryValidation.error);
      return;
    }

    const lookAtValidation = validateSubmissionLookAt(
      lookAtFocus ?? "",
      categoryValidation.value,
    );
    if (!lookAtValidation.ok) {
      setSubmitError(lookAtValidation.error);
      return;
    }

    const noteValidation = validateSubmissionNote(notes);
    if (!noteValidation.ok) {
      setSubmitError(noteValidation.error);
      return;
    }

    setIsSubmitting(true);
    const trimmedNotes = noteValidation.note;

    try {
      let r2Key: string | undefined;
      let submittedVideoPosterR2Key: string | undefined;

      if (videoFile) {
        setUploadProgress(0);

        const uploadUrlResponse = await fetch("/api/swing-analysis/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: videoFile.name,
            contentType: videoFile.type || "video/mp4",
            fileSize: videoFile.size,
          }),
        });

        if (!uploadUrlResponse.ok) {
          const data = (await uploadUrlResponse.json().catch(() => ({}))) as { error?: string };
          setSubmitError(data.error ?? SUBMISSION_VIDEO_UPLOAD_FAILED_MESSAGE);
          return;
        }

        const presignedUpload = (await uploadUrlResponse.json()) as PresignedSwingUploadResponse;

        try {
          await uploadVideoToPresignedUrl(
            videoFile,
            presignedUpload.uploadUrl,
            presignedUpload.contentType,
            setUploadProgress,
          );
        } catch {
          setSubmitError(SUBMISSION_VIDEO_UPLOAD_FAILED_MESSAGE);
          return;
        }

        r2Key = presignedUpload.r2Key;
        setUploadProgress(100);
        setVideoUploadProcessing(true);
        submittedVideoPosterR2Key =
          (await uploadVideoPosterForR2Key({ videoR2Key: r2Key, source: videoFile })) ?? undefined;
        setVideoUploadProcessing(false);
      }

      const effectiveResponsePreference = showResponsePreference
        ? responsePreference
        : (effectiveForcedPreference ?? "WRITTEN_RESPONSE");

      const response = await fetch("/api/swing-analysis/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerName: playerName.trim(),
          handedness,
          whereWasThis: whereValidation.value,
          videoCategory: categoryValidation.value,
          lookAtFocus: lookAtValidation.value,
          notes: trimmedNotes,
          responsePreference: effectiveResponsePreference,
          videoUrl: videoUrl.trim() || undefined,
          r2Key,
          submittedVideoPosterR2Key,
          coachingAllowancePool: resolvedAllowancePool ?? undefined,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setSubmitError(
          data.error ?? "Unable to submit swing analysis. Please try again.",
        );
        return;
      }

      setSubmittedNotes(trimmedNotes);
      finishAfterSubmit();
      setPlayerName("");
      setVideoFileName("");
      setVideoFile(null);
      setVideoUrl("");
      setHandedness("Right-handed hitter");
      setWhereWasThis(null);
      setVideoCategory(null);
      setLookAtFocus(null);
      setNotes("");
      setResponsePreference("VIDEO_RESPONSE");
      setSelectedAllowancePool(null);
    } catch {
      setSubmitError(SUBMISSION_VIDEO_UPLOAD_FAILED_MESSAGE);
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
      setVideoUploadProcessing(false);
    }
  };

  if (submissionComplete && !showConfirmationModal) {
    return (
      <p className="mt-6 text-sm text-zinc-300">
        Your submission was received.{" "}
        <button
          type="button"
          onClick={() => router.replace("/coaching-submissions")}
          className="font-semibold text-[#52B788] underline-offset-2 hover:underline"
        >
          Back to Coaching Submissions
        </button>
      </p>
    );
  }

  return (
    <>
      <CoachingSubmissionUsageNotice
        poolId={resolvedAllowancePool}
        coachingSubmissionPeriod={coachingSubmissionPeriod}
        extraReviewUseByIso={extraReviewUseByIso}
        fallbackCopy={quotaFallbackCopy}
      />

      <form className="mt-6 space-y-5 sm:mt-8" onSubmit={handleSubmit}>
        {requiresSwingAllowanceChoice ? (
          <SwingAllowanceChoice
            options={swingAllowanceOptions}
            selectedPoolId={selectedAllowancePool}
            onSelect={setSelectedAllowancePool}
          />
        ) : null}

        <label className="block">
          <span className="text-sm text-zinc-300">Player name</span>
          <input
            type="text"
            value={playerName}
            onChange={(event) => setPlayerName(event.target.value)}
            className="mt-2 w-full rounded-lg border border-[#2b3650] bg-black px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-[#22c55e]"
            required
          />
        </label>

        <label className="block">
          <span className="text-sm text-zinc-300">Upload video</span>
          <input
            type="file"
            accept="video/*"
            className="mt-2 w-full rounded-lg border border-dashed border-[#3b4b6a] bg-black px-4 py-4 text-sm text-zinc-300 file:mr-4 file:rounded-md file:border-0 file:bg-[#22c55e] file:px-3 file:py-2 file:font-semibold file:text-black hover:file:bg-[#35db72]"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              if (file && file.size > MAX_SUBMISSION_VIDEO_BYTES) {
                setSubmitError(SUBMISSION_VIDEO_TOO_LARGE_MESSAGE);
                setVideoFile(null);
                setVideoFileName("");
                return;
              }

              setSubmitError("");
              setVideoFile(file);
              setVideoFileName(file?.name ?? "");
            }}
          />
          <p className="mt-2 text-xs text-zinc-400">
            Max file size is {SUBMISSION_VIDEO_MAX_SIZE_LABEL}. Please trim or compress larger videos before uploading.
          </p>
        </label>

        <label className="block">
          <span className="text-sm text-zinc-300">Or paste a video URL</span>
          <input
            type="url"
            placeholder="https://..."
            value={videoUrl}
            onChange={(event) => setVideoUrl(event.target.value)}
            className="mt-2 w-full rounded-lg border border-[#2b3650] bg-black px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-[#22c55e]"
          />
        </label>

        <label className="block">
          <span className="text-sm text-zinc-300">Handedness</span>
          <select
            value={handedness}
            onChange={(event) => setHandedness(event.target.value)}
            className="mt-2 w-full rounded-lg border border-[#2b3650] bg-black px-4 py-3 text-zinc-100 focus:border-[#22c55e]"
          >
            <option>Right-handed hitter</option>
            <option>Left-handed hitter</option>
            <option>Switch hitter</option>
          </select>
        </label>

        <SubmissionChipGroup
          label={SUBMISSION_WHERE_LABEL}
          options={SUBMISSION_WHERE_OPTIONS}
          value={whereWasThis}
          onChange={setWhereWasThis}
          required
        />

        <SubmissionChipGroup
          label={SUBMISSION_VIDEO_CATEGORY_LABEL}
          options={SUBMISSION_VIDEO_CATEGORY_OPTIONS.map((option) => option.label)}
          value={
            videoCategory
              ? (SUBMISSION_VIDEO_CATEGORY_OPTIONS.find((option) => option.value === videoCategory)
                  ?.label ?? null)
              : null
          }
          onChange={(label) => {
            const nextCategory = SUBMISSION_VIDEO_CATEGORY_OPTIONS.find(
              (option) => option.label === label,
            )?.value;
            if (nextCategory) {
              setVideoCategory(nextCategory);
              setLookAtFocus(null);
            }
          }}
          required
        />

        {videoCategory ? (
          <SubmissionChipGroup
            label={SUBMISSION_LOOK_AT_LABEL}
            options={getSubmissionLookAtOptions(videoCategory)}
            value={lookAtFocus}
            onChange={setLookAtFocus}
            required
          />
        ) : null}

        <label className="block">
          <span className="text-sm text-zinc-300">{SUBMISSION_NOTE_LABEL}</span>
          <div className="mt-2">
            <ProgramNoteField
              value={notes}
              onChange={setNotes}
              placeholder={SUBMISSION_NOTE_PLACEHOLDER}
            />
          </div>
        </label>

        {showResponsePreference ? (
          <fieldset>
            <legend className="text-sm text-zinc-300">Preferred response type</legend>
            <div className="mt-3 space-y-3">
              <label className="flex items-center gap-3 text-zinc-100">
                <input
                  type="radio"
                  name="responsePreference"
                  value="VIDEO_RESPONSE"
                  checked={responsePreference === "VIDEO_RESPONSE"}
                  onChange={() => setResponsePreference("VIDEO_RESPONSE")}
                  className="h-4 w-4 accent-[#22c55e]"
                />
                <span>Video Response from Coach</span>
              </label>
              <label className="flex items-center gap-3 text-zinc-100">
                <input
                  type="radio"
                  name="responsePreference"
                  value="WRITTEN_RESPONSE"
                  checked={responsePreference === "WRITTEN_RESPONSE"}
                  onChange={() => setResponsePreference("WRITTEN_RESPONSE")}
                  className="h-4 w-4 accent-[#22c55e]"
                />
                <span>Written Response</span>
              </label>
            </div>
          </fieldset>
        ) : null}

        {videoUploadProcessing && isSubmitting ? (
          <p className="text-sm text-zinc-300">Processing video...</p>
        ) : null}

        {uploadProgress !== null && isSubmitting && !videoUploadProcessing ? (
          <div className="rounded-lg border border-[#2b3650] bg-black/40 p-4">
            <div className="flex items-center justify-between text-sm text-zinc-300">
              <span>Uploading video</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#1a253a]">
              <div
                className="h-full rounded-full bg-[#22c55e] transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        ) : null}

        {submitError && <p className="text-sm text-red-300">{submitError}</p>}

        <button
          type="submit"
          disabled={isSubmitting || submissionComplete}
          className="w-full rounded-full bg-[#22c55e] px-6 py-3 font-semibold text-black transition hover:bg-[#35db72] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {submitButtonLabel}
        </button>
      </form>

      {showConfirmationModal ? (
        <ResponsiveOverlay
          open={showConfirmationModal}
          onClose={closeConfirmation}
          ariaLabel="Submission confirmation"
          desktopClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          desktopPanelClassName="w-[94vw] max-w-2xl overflow-y-auto rounded-2xl border border-[#18243a] bg-[#0b1324] p-0 shadow-2xl sm:max-w-3xl"
        >
          <CoachingSubmissionConfirmation
            variant={confirmationVariant}
            weeklyFocusTitle={weeklyFocusTitle}
            summary={
              <div className="rounded-xl border border-[#2b3650] bg-black/40 p-4">
                <p className="text-sm font-semibold text-zinc-200">Coaching Submission Summary</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">
                  {submittedNotes || "No notes provided."}
                </p>
              </div>
            }
            onClose={closeConfirmation}
          />
        </ResponsiveOverlay>
      ) : null}
    </>
  );
}
