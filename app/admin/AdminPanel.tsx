"use client";
import { adminFetchJson, readAdminJsonResponse } from "@/lib/admin-fetch-shared";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import GoalCheckinsPanel from "@/app/admin/GoalCheckinsPanel";
import MembersPanel from "@/app/admin/MembersPanel";
import PlaybookReflectionsPanel from "@/app/admin/PlaybookReflectionsPanel";
import MemberProfileCard from "@/app/admin/MemberProfileCard";
import RecommendDrillsPicker from "@/app/admin/RecommendDrillsPicker";
import {
  getDrillCategoryLabel,
  getDrillLibraryVideosByIds,
} from "@/lib/drill-library-videos";
import { toVimeoEmbedUrl } from "@/lib/vimeo";
import AdminSubmissionVideoActions from "@/app/admin/AdminSubmissionVideoActions";
import R2PresignedVideoPlayer from "@/app/components/R2PresignedVideoPlayer";
import {
  getStreamableR2VideoUrl,
  isR2VideoReference,
  parseR2VideoReference,
} from "@/lib/r2-shared";
import {
  ADMIN_RESPONSE_VIDEO_MAX_SIZE_LABEL,
  ADMIN_RESPONSE_VIDEO_TOO_LARGE_MESSAGE,
  MAX_ADMIN_RESPONSE_VIDEO_BYTES,
  SUBMISSION_VIDEO_UPLOAD_FAILED_MESSAGE,
} from "@/lib/submission-video-limits";
import { formatDateTime, formatOptionalDateTime } from "@/lib/format-date";
import { saveAdminSubmissionResponseVideo } from "@/lib/admin-response-video-upload-client";
import { uploadVideoPosterForR2Key } from "@/lib/video-poster-capture-client";
import {
  uploadVideoToPresignedUrl,
  type PresignedSwingUploadResponse,
} from "@/lib/swing-submission-upload-client";

type ResponseVideoUploadPhase =
  | "idle"
  | "preparing"
  | "uploading"
  | "processing"
  | "attached"
  | "error";

type TabType = "swing" | "mental" | "goal" | "members" | "playbook";

type SubmissionListItem = {
  id: string;
  playerName: string;
  topic?: string | null;
  createdAt: string;
  userEmail: string;
  enrollmentId?: string | null;
  badgeStatus: "PENDING" | "RESPONDED";
  hasMemberVimeoLink?: boolean;
  poolLabel?: string | null;
  hiddenFromQueue?: boolean;
  possibleDuplicate?: boolean;
};

type MemberProfileSummary = {
  hasProfile: boolean;
  position: string | null;
  age: number | null;
  graduationYear: number | null;
  currentTeam: string | null;
  level: string | null;
  playerBio: string | null;
};

type SubmissionDetail = SubmissionListItem & {
  pitchType?: string;
  handedness?: string;
  whereWasThis?: string | null;
  lookAtFocus?: string | null;
  videoCategory?: string | null;
  notes?: string;
  submittedVideo?: string;
  playerAge?: string;
  message?: string;
  videoPath?: string | null;
  responsePreference?: "VIDEO_RESPONSE" | "WRITTEN_RESPONSE";
  responseText?: string | null;
  responseVideoUrl?: string | null;
  submittedVideoPosterR2Key?: string | null;
  responseVideoPosterR2Key?: string | null;
  recommendedDrills?: string[];
  respondedAt?: string | null;
  memberVimeoLink?: string | null;
  memberProfile?: MemberProfileSummary;
};

function canInlineResponseVideo(url: string) {
  return (
    url.startsWith("/api/submission-videos/") ||
    url.startsWith("/api/video/") ||
    url.startsWith("/api/admin/r2-video/") ||
    (url.startsWith("http") && !url.includes("vimeo.com"))
  );
}

function resolveInlineSubmissionVideoUrl(url: string) {
  if (isR2VideoReference(url)) {
    const key = parseR2VideoReference(url);
    return key ? getStreamableR2VideoUrl(key) : null;
  }

  return url;
}

function getResponseVideoDisplayName(url: string | null | undefined) {
  if (!url || !isR2VideoReference(url)) {
    return null;
  }

  const key = parseR2VideoReference(url);
  if (!key) {
    return "Response video";
  }

  const segment = key.split("/").pop() ?? "Response video";
  const dashIndex = segment.indexOf("-");
  if (dashIndex > 0 && /^\d+$/.test(segment.slice(0, dashIndex))) {
    return segment.slice(dashIndex + 1);
  }

  return segment;
}

type AdminPanelMode = "full" | "reviews" | "goal" | "members" | "playbook";

type AdminPanelProps = {
  mode?: AdminPanelMode;
};

export default function AdminPanel({ mode = "full" }: AdminPanelProps) {
  const searchParams = useSearchParams();
  const initialTab: TabType =
    mode === "goal"
      ? "goal"
      : mode === "members"
        ? "members"
        : mode === "playbook"
          ? "playbook"
          : "swing";
  const [tab, setTab] = useState<TabType>(initialTab);
  const [items, setItems] = useState<SubmissionListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [writtenResponse, setWrittenResponse] = useState("");
  const [coachFocusPreset, setCoachFocusPreset] = useState("");
  const [manualVideoUrl, setManualVideoUrl] = useState("");
  const [showVimeoInput, setShowVimeoInput] = useState(false);
  const [uploadedResponseFileName, setUploadedResponseFileName] = useState("");
  const [responseVideoInputKey, setResponseVideoInputKey] = useState(0);
  const responseVideoInputRef = useRef<HTMLInputElement>(null);
  const [sendError, setSendError] = useState("");
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [responseSummary, setResponseSummary] = useState("");
  const [memberVimeoPlayerKey, setMemberVimeoPlayerKey] = useState(0);
  const [uploadingResponseR2, setUploadingResponseR2] = useState(false);
  const [responseUploadPreparing, setResponseUploadPreparing] = useState(false);
  const [responseUploadProgress, setResponseUploadProgress] = useState<number | null>(null);
  const [responseR2UploadError, setResponseR2UploadError] = useState("");
  const [responseR2UploadSuccess, setResponseR2UploadSuccess] = useState(false);
  const [responseVideoPhase, setResponseVideoPhase] = useState<ResponseVideoUploadPhase>("idle");
  const [pendingResponseR2Key, setPendingResponseR2Key] = useState<string | null>(null);
  const [pendingPosterSource, setPendingPosterSource] = useState<File | null>(null);
  const [responseVideoUploadAttempted, setResponseVideoUploadAttempted] = useState(false);
  const [selectedRecommendedDrills, setSelectedRecommendedDrills] = useState<string[]>([]);
  const [emailFilterDraft, setEmailFilterDraft] = useState("");
  const [emailFilter, setEmailFilter] = useState("");
  const [possibleDuplicatesOnly, setPossibleDuplicatesOnly] = useState(false);
  const [includeHidden, setIncludeHidden] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cleanupBusy, setCleanupBusy] = useState(false);
  const [listReloadKey, setListReloadKey] = useState(0);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    const legacySubmission = searchParams.get("submission");
    if (tabParam === "swing" || tabParam === "mental") {
      setTab(tabParam);
    } else if (legacySubmission === "swing" || legacySubmission === "mental") {
      setTab(legacySubmission);
    }
  }, [searchParams]);

  useEffect(() => {
    if (tab === "goal" || tab === "members" || tab === "playbook") {
      return;
    }

    const loadList = async () => {
      setLoadingList(true);
      const params = new URLSearchParams({ type: tab });
      if (emailFilter.trim()) {
        params.set("email", emailFilter.trim());
      }
      if (tab === "swing" && possibleDuplicatesOnly) {
        params.set("possibleDuplicates", "1");
      }
      if (tab === "swing" && includeHidden) {
        params.set("includeHidden", "1");
      }
      const responseResult = await adminFetchJson(`/api/admin/submissions?${params.toString()}`);
      setLoadingList(false);
      if (!responseResult.ok) {
        setItems([]);
        setSelectedIds([]);
        return;
      }

      const data = (responseResult.data) as { submissions: SubmissionListItem[] };
      setItems(data.submissions);
      setSelectedIds((current) => current.filter((id) => data.submissions.some((item) => item.id === id)));
      const submissionId =
        searchParams.get("submissionId") ?? searchParams.get("id");
      setSelectedId((current) => {
        if (submissionId && data.submissions.some((item) => item.id === submissionId)) {
          return submissionId;
        }
        if (current && data.submissions.some((item) => item.id === current)) {
          return current;
        }
        return null;
      });
      setDetail((current) => {
        if (!current) {
          return null;
        }
        return data.submissions.some((item) => item.id === current.id) ? current : null;
      });
      setSendError("");
      setShowResponseModal(false);
      setResponseSummary("");
    };

    void loadList();
  }, [tab, searchParams, emailFilter, possibleDuplicatesOnly, includeHidden, listReloadKey]);

  useEffect(() => {
    if (tab === "goal" || !selectedId) {
      return;
    }

    const loadDetail = async () => {
      setLoadingDetail(true);
      const responseResult = await adminFetchJson(`/api/admin/submissions/${tab}/${selectedId}`);
      setLoadingDetail(false);
      if (!responseResult.ok) {
        setDetail(null);
        return;
      }
      const data = (responseResult.data) as { submission: SubmissionDetail };
      setDetail(data.submission);
      setWrittenResponse("");
      setManualVideoUrl("");
      setShowVimeoInput(false);
      setUploadedResponseFileName("");
      setResponseVideoInputKey((current) => current + 1);
      setSendError("");
      setShowResponseModal(false);
      setResponseSummary("");
      setResponseR2UploadError("");
      setResponseR2UploadSuccess(false);
      setResponseVideoPhase("idle");
      setPendingResponseR2Key(null);
      setPendingPosterSource(null);
      setResponseVideoUploadAttempted(false);
      setResponseUploadProgress(null);
      setUploadingResponseR2(false);
      setResponseUploadPreparing(false);
      setSelectedRecommendedDrills([]);
    };

    void loadDetail();
  }, [selectedId, tab]);

  const memberVimeoEmbedUrl = detail?.memberVimeoLink ? toVimeoEmbedUrl(detail.memberVimeoLink) : null;

  const hasUploadedR2Video = detail?.responseVideoUrl
    ? isR2VideoReference(detail.responseVideoUrl)
    : false;
  const responseVideoDisplayName =
    uploadedResponseFileName || getResponseVideoDisplayName(detail?.responseVideoUrl);
  const hasResponseVideoReady =
    hasUploadedR2Video || responseVideoPhase === "attached" || Boolean(uploadedResponseFileName);
  const responseVideoBusy =
    uploadingResponseR2 ||
    responseVideoPhase === "preparing" ||
    responseVideoPhase === "uploading" ||
    responseVideoPhase === "processing";
  const canSendResponse =
    !responseVideoBusy &&
    Boolean(writtenResponse.trim() || hasUploadedR2Video || manualVideoUrl.trim());

  useEffect(() => {
    if (!responseVideoBusy) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [responseVideoBusy]);

  const fallbackVideoUrl = useMemo(() => {
    if (!detail) {
      return null;
    }

    const storedVideo = detail.submittedVideo || detail.videoPath || null;
    if (!storedVideo) {
      return null;
    }

    return resolveInlineSubmissionVideoUrl(storedVideo);
  }, [detail]);

  const canInlineFallbackVideo = fallbackVideoUrl ? canInlineResponseVideo(fallbackVideoUrl) : false;
  const storedSubmissionVideo = detail?.submittedVideo || detail?.videoPath || null;

  function toggleSelectedId(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  async function reloadSwingList() {
    setListReloadKey((value) => value + 1);
  }

  async function markSelectedAsDuplicate(hiddenFromQueue: boolean) {
    if (tab !== "swing" || !selectedId) {
      return;
    }
    const confirmed = window.confirm(
      hiddenFromQueue
        ? "Hide this submission from the video reviews queue? The record and videos stay saved."
        : "Show this submission in the video reviews queue again?",
    );
    if (!confirmed) {
      return;
    }

    setCleanupBusy(true);
    setSendError("");
    const result = await adminFetchJson(`/api/admin/submissions/swing/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hiddenFromQueue }),
    });
    setCleanupBusy(false);
    if (!result.ok) {
      setSendError(result.userMessage || "Could not update duplicate status.");
      return;
    }
    if (hiddenFromQueue && !includeHidden) {
      setSelectedId(null);
      setDetail(null);
    }
    await reloadSwingList();
  }

  async function permanentlyDeleteIds(ids: string[]) {
    if (tab !== "swing" || ids.length === 0) {
      return;
    }
    const label = ids.length === 1 ? "this submission" : `${ids.length} submissions`;
    const confirmed = window.confirm(
      `Permanently delete ${label}? This cannot be undone. It removes the database record and deletes uploaded videos/posters/response media/evaluation PDFs from R2 storage. The member account stays.`,
    );
    if (!confirmed) {
      return;
    }

    setCleanupBusy(true);
    setSendError("");
    const result =
      ids.length === 1
        ? await adminFetchJson(`/api/admin/submissions/swing/${ids[0]}`, { method: "DELETE" })
        : await adminFetchJson(`/api/admin/submissions/bulk-delete`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "swing", ids }),
          });
    setCleanupBusy(false);
    if (!result.ok) {
      setSendError(result.userMessage || "Could not delete submission(s).");
      return;
    }

    if (selectedId && ids.includes(selectedId)) {
      setSelectedId(null);
      setDetail(null);
    }
    setSelectedIds((current) => current.filter((id) => !ids.includes(id)));
    await reloadSwingList();
  }


  const handleSendResponse = async () => {
    if (!detail) {
      return;
    }

    setSendError("");
    if (responseVideoBusy) {
      setSendError("Wait for the video upload to finish before sending.");
      return;
    }
    if (pendingResponseR2Key && !hasUploadedR2Video) {
      setSendError(
        "Your video is in storage but not attached to this submission. Use Retry attach below.",
      );
      return;
    }
    if (
      responseVideoUploadAttempted &&
      !hasUploadedR2Video &&
      !manualVideoUrl.trim() &&
      responseVideoPhase === "error"
    ) {
      setSendError(
        "Video upload failed. Retry the upload or send without video before submitting.",
      );
      return;
    }
    if (!canSendResponse) {
      setSendError("Provide a written response or upload a video.");
      return;
    }

    const formData = new FormData();
    formData.set("writtenResponse", writtenResponse.trim());
    formData.set("recommendedDrills", JSON.stringify(selectedRecommendedDrills));
    if (tab === "swing" && coachFocusPreset.trim()) {
      formData.set("coachFocusPreset", coachFocusPreset.trim());
    }
    if (manualVideoUrl.trim()) {
      formData.set("responseVideoUrl", manualVideoUrl.trim());
    }

    const response = await fetch(`/api/admin/submissions/${tab}/${detail.id}/respond`, {
      method: "POST",
      body: formData,
    });
    const parsed = await readAdminJsonResponse<{ error?: string }>(
      response,
      response.url || `/api/admin/submissions/${tab}/${detail.id}/respond`,
      { context: "admin-submission-respond", okUserMessage: "Unable to send response." },
    );
    if (!parsed.ok) {
      setSendError(parsed.userMessage);
      return;
    }

    const summaryParts: string[] = [];
    if (writtenResponse.trim()) {
      summaryParts.push(
        `Written response: "${writtenResponse.trim().slice(0, 180)}${writtenResponse.trim().length > 180 ? "..." : ""}"`,
      );
    }
    if (hasUploadedR2Video) {
      summaryParts.push("Video response sent using uploaded file.");
    } else if (manualVideoUrl.trim()) {
      summaryParts.push("Video response sent using external video link.");
    }
    if (selectedRecommendedDrills.length > 0) {
      summaryParts.push(
        `Recommended ${selectedRecommendedDrills.length} drill${selectedRecommendedDrills.length === 1 ? "" : "s"}.`,
      );
    }
    setResponseSummary(summaryParts.join(" "));
    setShowResponseModal(true);

    const refreshedResult = await adminFetchJson(`/api/admin/submissions/${tab}/${detail.id}`);
    if (refreshedResult.ok) {
      const data = (refreshedResult.data) as { submission: SubmissionDetail };
      setDetail(data.submission);
    } else {
      setDetail({
        ...detail,
        badgeStatus: "RESPONDED",
      });
    }

    setItems((previous) =>
      previous.map((item) =>
        item.id === detail.id
          ? {
              ...item,
              badgeStatus: "RESPONDED",
            }
          : item,
      ),
    );
  };

  const finalizeResponseVideoUpload = async (params: {
    r2Key: string;
    file: File;
  }): Promise<boolean> => {
    if (!detail || (tab !== "swing" && tab !== "mental")) {
      return false;
    }

    setResponseVideoPhase("processing");
    setResponseUploadProgress(100);
    setResponseR2UploadError("");
    setResponseR2UploadSuccess(false);

    try {
      const responseVideoPosterR2Key =
        (await uploadVideoPosterForR2Key({
          videoR2Key: params.r2Key,
          source: params.file,
          uploadUrlPath: "/api/admin/video-poster/upload-url",
        })) ?? undefined;

      const saved = await saveAdminSubmissionResponseVideo({
        submissionId: detail.id,
        submissionType: tab,
        r2Key: params.r2Key,
        responseVideoPosterR2Key,
      });

      setPendingResponseR2Key(null);
      setPendingPosterSource(null);
      setResponseR2UploadSuccess(true);
      setResponseVideoPhase("attached");
      setUploadedResponseFileName(params.file.name);
      setDetail({
        ...detail,
        responseVideoUrl: saved.responseVideoUrl,
      });
      return true;
    } catch (error) {
      setResponseVideoPhase("error");
      setPendingResponseR2Key(params.r2Key);
      setPendingPosterSource(params.file);
      setResponseR2UploadError(
        error instanceof Error ? error.message : "Unable to attach response video.",
      );
      return false;
    }
  };

  const handleRetryAttachResponseVideo = async () => {
    if (!pendingResponseR2Key || !pendingPosterSource) {
      return;
    }
    setUploadingResponseR2(true);
    await finalizeResponseVideoUpload({
      r2Key: pendingResponseR2Key,
      file: pendingPosterSource,
    });
    setUploadingResponseR2(false);
    setResponseUploadProgress(null);
  };

  const handleUploadResponseVideo = async (file: File | null) => {
    if (!detail || !file) {
      return;
    }

    if (tab !== "swing" && tab !== "mental") {
      return;
    }

    if (file.size > MAX_ADMIN_RESPONSE_VIDEO_BYTES) {
      setResponseR2UploadError(ADMIN_RESPONSE_VIDEO_TOO_LARGE_MESSAGE);
      setResponseVideoPhase("error");
      return;
    }

    setResponseVideoUploadAttempted(true);
    setUploadingResponseR2(true);
    setResponseUploadPreparing(true);
    setResponseVideoPhase("preparing");
    setResponseUploadProgress(null);
    setResponseR2UploadError("");
    setResponseR2UploadSuccess(false);
    setPendingResponseR2Key(null);
    setPendingPosterSource(null);

    try {
      const uploadUrlResponse = await fetch("/api/admin/response-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: detail.id,
          filename: file.name,
          contentType: file.type || "video/mp4",
          fileSize: file.size,
        }),
      });
      const uploadParsed = await readAdminJsonResponse<
        { error?: string } & PresignedSwingUploadResponse
      >(uploadUrlResponse, uploadUrlResponse.url || "/api/admin/response-upload-url", {
        context: "admin-response-upload-url",
        okUserMessage: "Unable to prepare response video upload.",
      });
      if (!uploadParsed.ok) {
        throw new Error(uploadParsed.userMessage);
      }

      const presignedUpload = uploadParsed.data;

      setResponseUploadPreparing(false);
      setResponseUploadProgress(0);
      setResponseVideoPhase("uploading");

      try {
        await uploadVideoToPresignedUrl(
          file,
          presignedUpload.uploadUrl,
          presignedUpload.contentType,
          setResponseUploadProgress,
        );
      } catch {
        throw new Error(SUBMISSION_VIDEO_UPLOAD_FAILED_MESSAGE);
      }

      const attached = await finalizeResponseVideoUpload({
        r2Key: presignedUpload.r2Key,
        file,
      });
      if (attached) {
        setResponseUploadProgress(null);
      }
    } catch (error) {
      setResponseVideoPhase("error");
      setResponseR2UploadError(
        error instanceof Error ? error.message : "Unable to upload response video.",
      );
      setResponseUploadProgress(null);
    } finally {
      setUploadingResponseR2(false);
      setResponseUploadPreparing(false);
    }
  };

  const handleReplaceResponseVideo = async () => {
    if (!detail) {
      return;
    }

    if (tab !== "swing" && tab !== "mental") {
      return;
    }

    setResponseR2UploadError("");
    setResponseR2UploadSuccess(false);
    setResponseVideoPhase("idle");
    setPendingResponseR2Key(null);
    setPendingPosterSource(null);
    setResponseVideoUploadAttempted(false);
    setResponseUploadProgress(null);
    setUploadedResponseFileName("");
    setResponseVideoInputKey((current) => current + 1);

    if (hasUploadedR2Video) {
      const formData = new FormData();
      formData.set("submissionId", detail.id);
      formData.set("submissionType", tab);

      try {
        const response = await fetch("/api/admin/clear-response-video", {
          method: "POST",
          body: formData,
        });
        const cleared = await readAdminJsonResponse<{ error?: string }>(
          response,
          response.url || "/api/admin/clear-response-video",
          { context: "admin-clear-response-video", okUserMessage: "Unable to clear uploaded video." },
        );
        if (!cleared.ok) {
          throw new Error(cleared.userMessage);
        }

        setDetail({
          ...detail,
          responseVideoUrl: null,
        });
      } catch (error) {
        setResponseR2UploadError(
          error instanceof Error ? error.message : "Unable to clear uploaded video.",
        );
      }
    }
  };

  const showSwingMental = mode === "full" || mode === "reviews";
  const showGoal = mode === "full" || mode === "goal";
  const showMembers = mode === "full" || mode === "members";
  const showPlaybook = mode === "full" || mode === "playbook";

  const showTabBar = mode === "full" || mode === "reviews";

  return (
    <div className="mt-6">
      {showTabBar ? (
        <div className="flex flex-wrap gap-2">
          {showSwingMental ? (
            <>
              <button
                type="button"
                onClick={() => setTab("swing")}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold sm:px-4 sm:py-2 sm:text-sm ${
                  tab === "swing"
                    ? "bg-[#22c55e] text-black"
                    : "border border-[#2b3650] text-zinc-200 hover:border-[#7f9434]"
                }`}
              >
                Swing Analysis
              </button>
              <button
                type="button"
                onClick={() => setTab("mental")}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold sm:px-4 sm:py-2 sm:text-sm ${
                  tab === "mental"
                    ? "bg-[#22c55e] text-black"
                    : "border border-[#2b3650] text-zinc-200 hover:border-[#7f9434]"
                }`}
              >
                Mental Game
              </button>
            </>
          ) : null}
          {showGoal ? (
            <button
              type="button"
              onClick={() => setTab("goal")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold sm:px-4 sm:py-2 sm:text-sm ${
                tab === "goal"
                  ? "bg-[#22c55e] text-black"
                  : "border border-[#2b3650] text-zinc-200 hover:border-[#7f9434]"
              }`}
            >
              Goal Check-Ins
            </button>
          ) : null}
          {showMembers ? (
            <button
              type="button"
              onClick={() => setTab("members")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold sm:px-4 sm:py-2 sm:text-sm ${
                tab === "members"
                  ? "bg-[#22c55e] text-black"
                  : "border border-[#2b3650] text-zinc-200 hover:border-[#7f9434]"
              }`}
            >
              Members
            </button>
          ) : null}
          {showPlaybook ? (
            <button
              type="button"
              onClick={() => setTab("playbook")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold sm:px-4 sm:py-2 sm:text-sm ${
                tab === "playbook"
                  ? "bg-[#22c55e] text-black"
                  : "border border-[#2b3650] text-zinc-200 hover:border-[#7f9434]"
              }`}
            >
              Playbook Reflections
            </button>
          ) : null}
        </div>
      ) : null}

      {tab === "members" ? (
        <MembersPanel />
      ) : tab === "playbook" ? (
        <PlaybookReflectionsPanel />
      ) : tab === "goal" ? (
        <GoalCheckinsPanel />
      ) : (
    <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-[360px_1fr]">
      <aside className="rounded-2xl border border-[#18243a] bg-black/30 p-3 sm:p-4">
        <div className="space-y-3 border-b border-[#18243a] pb-3">
          <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-400">
            Filter by email
            <div className="mt-1 flex gap-2">
              <input
                type="search"
                value={emailFilterDraft}
                onChange={(event) => setEmailFilterDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    setEmailFilter(emailFilterDraft.trim());
                  }
                }}
                placeholder="name@email.com"
                className="w-full rounded-lg border border-[#2b3650] bg-[#0b1324] px-3 py-2 text-sm text-zinc-100"
              />
              <button
                type="button"
                onClick={() => setEmailFilter(emailFilterDraft.trim())}
                className="rounded-lg border border-[#2b3650] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#7f9434]"
              >
                Apply
              </button>
            </div>
          </label>
          {tab === "swing" ? (
            <div className="space-y-2 text-sm text-zinc-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={possibleDuplicatesOnly}
                  onChange={(event) => setPossibleDuplicatesOnly(event.target.checked)}
                />
                Possible duplicates only
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeHidden}
                  onChange={(event) => setIncludeHidden(event.target.checked)}
                />
                Show hidden duplicates
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={cleanupBusy || selectedIds.length === 0}
                  onClick={() => void permanentlyDeleteIds(selectedIds)}
                  className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-200 hover:border-red-400 disabled:opacity-50"
                >
                  Delete selected ({selectedIds.length})
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <div className="mt-4 space-y-3">
          {loadingList && <p className="text-sm text-zinc-400">Loading submissions...</p>}
          {!loadingList && items.length === 0 && (
            <p className="text-sm text-zinc-400">No submissions yet.</p>
          )}
          {items.map((item) => (
            <div
              key={item.id}
              className={`w-full rounded-xl border p-3 text-left transition ${
                selectedId === item.id
                  ? "border-[#22c55e]/70 bg-[#22c55e]/10"
                  : "border-[#2b3650] bg-[#0b1324]/80 hover:border-[#7f9434]"
              }`}
            >
              {tab === "swing" ? (
                <label className="mb-2 flex items-center gap-2 text-xs text-zinc-400">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={() => toggleSelectedId(item.id)}
                    onClick={(event) => event.stopPropagation()}
                  />
                  Select
                </label>
              ) : null}
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="w-full text-left"
              >
              <div className="flex items-center justify-between gap-2">
                {item.enrollmentId ? (
                  <Link
                    href={`/admin/coaching/program/${item.enrollmentId}`}
                    onClick={(event) => event.stopPropagation()}
                    className="text-sm font-semibold text-zinc-100 hover:text-[#52B788]"
                  >
                    {item.playerName}
                  </Link>
                ) : (
                  <p className="text-sm font-semibold text-zinc-100">{item.playerName}</p>
                )}
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center"
                    title={item.hasMemberVimeoLink ? "Member video available" : "Member video needed"}
                  >
                    {item.hasMemberVimeoLink ? (
                      <svg
                        viewBox="0 0 20 20"
                        className="h-4 w-4 text-[#22c55e]"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 0 1 0 1.414l-8 8a1 1 0 0 1-1.414 0l-4-4a1 1 0 1 1 1.414-1.414L8 12.586l7.293-7.293a1 1 0 0 1 1.414 0Z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : (
                      <span className="text-sm font-semibold text-zinc-500">-</span>
                    )}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      item.badgeStatus === "PENDING"
                        ? "bg-yellow-500/20 text-yellow-200"
                        : "bg-[#22c55e]/20 text-[#9df3bd]"
                    }`}
                  >
                    {item.badgeStatus === "PENDING" ? "Pending" : "Responded"}
                  </span>
                </div>
              </div>
              {tab === "mental" && item.topic && (
                <p className="mt-1 text-xs uppercase tracking-wide text-zinc-400">{item.topic}</p>
              )}
              {item.poolLabel ? (
                <p className="mt-1 text-xs font-medium text-[#9df3bd]">{item.poolLabel}</p>
              ) : null}
              <p className="mt-2 text-xs text-zinc-400">{item.userEmail}</p>
              <p className="mt-1 text-xs text-zinc-500">
                {formatDateTime(item.createdAt)}
              </p>
              {item.possibleDuplicate ? (
                <p className="mt-2 text-xs font-semibold text-amber-200">Possible duplicate</p>
              ) : null}
              {item.hiddenFromQueue ? (
                <p className="mt-1 text-xs font-semibold text-zinc-400">Hidden from queue</p>
              ) : null}
              </button>
            </div>
          ))}
        </div>
      </aside>

      <section className="rounded-2xl border border-[#18243a] bg-black/30 p-4 sm:p-5">
        {!selectedId && <p className="text-zinc-400">Select a submission to view details.</p>}
        {loadingDetail && <p className="text-zinc-400">Loading submission details...</p>}
        {!loadingDetail && detail && (
            <div className="space-y-4 sm:space-y-5">
            <div>
              <h2 className="break-words text-xl font-semibold leading-tight text-zinc-100 sm:text-2xl">{detail.playerName}</h2>
              <p className="mt-1 text-sm text-zinc-300">Submitted by {detail.userEmail}</p>
              <p className="mt-1 text-sm text-zinc-400">
                {formatDateTime(detail.createdAt)} -{" "}
                {detail.badgeStatus === "PENDING" ? "Pending" : "Responded"}
              </p>
              {detail.poolLabel ? (
                <p className="mt-2 text-sm font-medium text-[#9df3bd]">{detail.poolLabel}</p>
              ) : null}
            </div>

            {detail.memberProfile ? (
              <MemberProfileCard profile={detail.memberProfile} />
            ) : null}

            <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4 text-sm text-zinc-200">
              {tab === "mental" ? (
                <div className="space-y-2">
                  <p>
                    <span className="font-semibold text-zinc-100">Topic:</span> {detail.topic}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-100">Player age:</span>{" "}
                    {detail.playerAge}
                  </p>
                  <p className="whitespace-pre-wrap">
                    <span className="font-semibold text-zinc-100">Note:</span> {detail.message}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {detail.pitchType ? (
                    <p>
                      <span className="font-semibold text-zinc-100">Pitch focus:</span>{" "}
                      {detail.pitchType}
                    </p>
                  ) : null}
                  {detail.videoCategory ? (
                    <p>
                      <span className="font-semibold text-zinc-100">Video type:</span>{" "}
                      {detail.videoCategory === "FIELDING" ? "Fielding" : "Hitting"}
                    </p>
                  ) : null}
                  {detail.whereWasThis ? (
                    <p>
                      <span className="font-semibold text-zinc-100">Where:</span>{" "}
                      {detail.whereWasThis}
                    </p>
                  ) : null}
                  {detail.lookAtFocus ? (
                    <p>
                      <span className="font-semibold text-zinc-100">Look at:</span>{" "}
                      {detail.lookAtFocus}
                    </p>
                  ) : null}
                  <p>
                    <span className="font-semibold text-zinc-100">Handedness:</span>{" "}
                    {detail.handedness}
                  </p>
                  <p className="whitespace-pre-wrap">
                    <span className="font-semibold text-zinc-100">Note:</span> {detail.notes}
                  </p>
                </div>
              )}
              <p className="mt-3">
                <span className="font-semibold text-zinc-100">Preferred response:</span>{" "}
                {detail.responsePreference === "VIDEO_RESPONSE"
                  ? "Video Response from Coach"
                  : "Written Response"}
              </p>
            </div>

            <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
              {tab === "swing" ? (
                <div className="mb-4 flex flex-wrap gap-2">
                  {detail.possibleDuplicate ? (
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-100">
                      Possible duplicate
                    </span>
                  ) : null}
                  {detail.hiddenFromQueue ? (
                    <span className="rounded-full bg-zinc-500/20 px-2.5 py-1 text-xs font-semibold text-zinc-200">
                      Hidden from queue
                    </span>
                  ) : null}
                  <button
                    type="button"
                    disabled={cleanupBusy}
                    onClick={() => void markSelectedAsDuplicate(!(detail.hiddenFromQueue ?? false))}
                    className="rounded-lg border border-[#2b3650] px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:border-[#7f9434] disabled:opacity-50"
                  >
                    {detail.hiddenFromQueue ? "Unhide from queue" : "Mark as duplicate"}
                  </button>
                  <button
                    type="button"
                    disabled={cleanupBusy || !selectedId}
                    onClick={() => selectedId && void permanentlyDeleteIds([selectedId])}
                    className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-200 hover:border-red-400 disabled:opacity-50"
                  >
                    Delete permanently
                  </button>
                </div>
              ) : null}
              <h3 className="text-lg font-semibold text-zinc-100">Member Submission Video</h3>

              {memberVimeoEmbedUrl ? (
                <div className="mt-4 overflow-hidden rounded-xl border border-[#2b3650] bg-black">
                  <div className="aspect-video w-full">
                    <iframe
                      key={`${memberVimeoPlayerKey}-${memberVimeoEmbedUrl}`}
                      src={memberVimeoEmbedUrl}
                      title="Member submission video"
                      className="h-full w-full"
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : fallbackVideoUrl ? (
                <div className="mt-4 space-y-3">
                  <div className="overflow-hidden rounded-xl border border-[#2b3650] bg-black">
                    <div className="aspect-video w-full">
                      {storedSubmissionVideo && isR2VideoReference(storedSubmissionVideo) ? (
                        <R2PresignedVideoPlayer
                          storedVideo={storedSubmissionVideo}
                          posterR2Key={detail.submittedVideoPosterR2Key}
                          title="Member submission video"
                        />
                      ) : canInlineFallbackVideo ? (
                        <video src={fallbackVideoUrl} controls className="h-full w-full" />
                      ) : (
                        <div className="flex h-full items-center justify-center px-4 text-center text-sm text-zinc-400">
                          Use the button below to download this submission video.
                        </div>
                      )}
                    </div>
                    {storedSubmissionVideo ? (
                      <AdminSubmissionVideoActions
                        storedVideo={storedSubmissionVideo}
                        inlineVideoUrl={fallbackVideoUrl}
                      />
                    ) : null}
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-zinc-400">No member submission video available.</p>
              )}
            </div>

            {detail.badgeStatus === "RESPONDED" ? (
              <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-zinc-100">Your Response</h3>
                  <span className="rounded-full bg-[#22c55e]/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#9df3bd]">
                    Responded
                  </span>
                </div>
                <p className="mt-2 text-sm text-zinc-400">
                  Sent {formatOptionalDateTime(detail.respondedAt)}
                </p>

                {detail.responseText ? (
                  <p className="mt-4 whitespace-pre-wrap text-sm text-zinc-200">{detail.responseText}</p>
                ) : null}

                {detail.responseVideoUrl ? (
                  <div className="mt-4 overflow-hidden rounded-xl border border-[#2b3650] bg-black">
                    {toVimeoEmbedUrl(detail.responseVideoUrl) ? (
                      <div className="aspect-video w-full">
                        <iframe
                          src={toVimeoEmbedUrl(detail.responseVideoUrl) ?? undefined}
                          title="Coach response video"
                          className="h-full w-full"
                          allow="autoplay; fullscreen; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : isR2VideoReference(detail.responseVideoUrl) ? (
                      <div className="aspect-video w-full">
                        <R2PresignedVideoPlayer
                          storedVideo={detail.responseVideoUrl}
                          posterR2Key={detail.responseVideoPosterR2Key}
                          title="Coach Broc response video"
                        />
                      </div>
                    ) : (() => {
                      const inlineResponseUrl =
                        resolveInlineSubmissionVideoUrl(detail.responseVideoUrl ?? "") ??
                        detail.responseVideoUrl;
                      return canInlineResponseVideo(inlineResponseUrl) ? (
                        <div className="aspect-video w-full">
                          <video src={inlineResponseUrl} controls className="h-full w-full" />
                        </div>
                      ) : (
                        <div className="px-4 py-3">
                          <a
                            href={detail.responseVideoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-[#8fd7ff] underline"
                          >
                            Open response video
                          </a>
                        </div>
                      );
                    })()}
                  </div>
                ) : null}

                {!detail.responseText && !detail.responseVideoUrl ? (
                  <p className="mt-4 text-sm text-zinc-400">No response content saved for this submission.</p>
                ) : null}

                {detail.recommendedDrills && detail.recommendedDrills.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm font-semibold text-zinc-100">Recommended Drills</p>
                    <ul className="space-y-2">
                      {getDrillLibraryVideosByIds(detail.recommendedDrills).map((drill) => (
                        <li
                          key={drill.url}
                          className="rounded-lg border border-[#2b3650] bg-black/30 px-3 py-2 text-sm text-zinc-300"
                        >
                          <span className="font-medium text-zinc-100">{drill.title}</span>
                          <span className="mt-1 block text-xs uppercase tracking-wide text-zinc-500">
                            {getDrillCategoryLabel(drill.category)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="rounded-xl border border-[#2b3650] bg-[#0b1324]/70 p-4">
                <h3 className="text-lg font-semibold text-zinc-100">Send Response</h3>
                <div className="mt-4 space-y-4">
                  <textarea
                    rows={6}
                    value={writtenResponse}
                    onChange={(event) => setWrittenResponse(event.target.value)}
                    placeholder="Write your response here..."
                    className="w-full rounded-lg border border-[#2b3650] bg-black px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-[#22c55e]"
                  />

                  {tab === "swing" ? (
                    <label className="block text-sm text-zinc-300">
                      2-week coach focus (optional)
                      <input
                        type="text"
                        value={coachFocusPreset}
                        onChange={(event) => setCoachFocusPreset(event.target.value)}
                        placeholder="e.g. Stay through contact on middle pitches"
                        className="mt-2 w-full rounded-lg border border-[#2b3650] bg-black px-4 py-3 text-zinc-100 placeholder:text-zinc-500 focus:border-[#22c55e]"
                      />
                    </label>
                  ) : null}

                  <div className="space-y-3">
                    <input
                      key={responseVideoInputKey}
                      ref={responseVideoInputRef}
                      type="file"
                      accept="video/*"
                      disabled={responseVideoBusy}
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        void handleUploadResponseVideo(file);
                        event.target.value = "";
                      }}
                      className="hidden"
                    />

                    {hasResponseVideoReady ? (
                      <div className="space-y-3">
                        {detail.responseVideoUrl && isR2VideoReference(detail.responseVideoUrl) ? (
                          <div className="overflow-hidden rounded-xl border border-[#2b3650] bg-black">
                            <div className="aspect-video w-full">
                              <R2PresignedVideoPlayer
                                storedVideo={detail.responseVideoUrl}
                                title="Coach response video"
                                className="h-full w-full"
                              />
                            </div>
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-3">
                          <p className="text-sm text-zinc-300">
                            {responseVideoDisplayName ?? "Response video uploaded"}
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleReplaceResponseVideo()}
                            disabled={responseVideoBusy}
                            className="rounded-full border border-[#52B788]/40 px-4 py-1.5 text-xs font-semibold text-[#52B788] transition hover:border-[#52B788] hover:text-[#9df3bd] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Replace Video
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => responseVideoInputRef.current?.click()}
                        disabled={responseVideoBusy}
                        className="rounded-full bg-[#52B788] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-[#9df3bd] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Upload Response Video
                      </button>
                    )}

                    {responseUploadPreparing ? (
                      <p className="text-sm text-zinc-400">Preparing video...</p>
                    ) : null}

                    {responseVideoPhase === "processing" ? (
                      <p className="text-sm text-zinc-300">Processing video...</p>
                    ) : null}

                    {responseUploadProgress !== null &&
                    (responseVideoPhase === "uploading" || responseVideoPhase === "preparing") ? (
                      <div className="rounded-lg border border-[#2b3650] bg-black/40 p-4">
                        <div className="flex items-center justify-between text-sm text-zinc-300">
                          <span>Uploading response video</span>
                          <span>{responseUploadProgress}%</span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#1a253a]">
                          <div
                            className="h-full rounded-full bg-[#52B788] transition-all duration-150"
                            style={{ width: `${responseUploadProgress}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    {!responseVideoBusy && !hasResponseVideoReady ? (
                      <p className="text-xs text-zinc-500">
                        Max file size is {ADMIN_RESPONSE_VIDEO_MAX_SIZE_LABEL}.
                      </p>
                    ) : null}

                    {responseR2UploadError ? (
                      <div className="space-y-2">
                        <p className="text-sm text-red-300">{responseR2UploadError}</p>
                        {pendingResponseR2Key ? (
                          <button
                            type="button"
                            onClick={() => void handleRetryAttachResponseVideo()}
                            disabled={responseVideoBusy}
                            className="rounded-full border border-[#52B788]/40 px-4 py-1.5 text-xs font-semibold text-[#52B788] transition hover:border-[#52B788] hover:text-[#9df3bd] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Retry attach video
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => responseVideoInputRef.current?.click()}
                            disabled={responseVideoBusy}
                            className="rounded-full border border-[#52B788]/40 px-4 py-1.5 text-xs font-semibold text-[#52B788] transition hover:border-[#52B788] hover:text-[#9df3bd] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Retry upload
                          </button>
                        )}
                      </div>
                    ) : null}
                    {responseR2UploadSuccess || responseVideoPhase === "attached" ? (
                      <p className="text-sm font-medium text-[#9df3bd]">Video attached.</p>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    {!showVimeoInput ? (
                      <button
                        type="button"
                        onClick={() => setShowVimeoInput(true)}
                        className="text-xs text-zinc-500 transition hover:text-zinc-300"
                      >
                        Or paste a Vimeo link instead
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <input
                          type="url"
                          value={manualVideoUrl}
                          onChange={(event) => setManualVideoUrl(event.target.value)}
                          placeholder="https://..."
                          className="w-full rounded-lg border border-[#2b3650] bg-black px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#22c55e]"
                        />
                      </div>
                    )}
                  </div>

                  <RecommendDrillsPicker
                    selectedIds={selectedRecommendedDrills}
                    onChange={setSelectedRecommendedDrills}
                  />

                  {sendError && <p className="text-sm text-red-300">{sendError}</p>}

                  <button
                    type="button"
                    onClick={handleSendResponse}
                    disabled={!canSendResponse}
                    className="w-full rounded-full bg-[#22c55e] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-[#35db72] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    Send Response
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
      {showResponseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#2b3650] bg-[#0b1324] p-5 sm:p-6 shadow-2xl">
            <h3 className="text-xl font-semibold text-zinc-100 sm:text-2xl">Response Sent</h3>
            <p className="mt-3 text-sm text-zinc-300">
              Coach response was sent successfully and the submission has been marked as Responded.
            </p>
            <div className="mt-4 rounded-xl border border-[#2b3650] bg-black/30 p-4">
              <p className="text-xs uppercase tracking-wide text-zinc-400">Summary</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-200">
                {responseSummary || "Response sent successfully."}
              </p>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowResponseModal(false);
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="w-full rounded-full bg-[#22c55e] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-[#35db72] sm:w-auto"
              >
                Return to Inbox
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
      )}
    </div>
  );
}
