import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getFreeSwingAnalysisResponseMode } from "@/lib/free-swing-analysis-response-server";
import { getReportsQueueReviewTracks } from "@/lib/reports-queue-shared";
import { formatCoachingReviewTrackAdminLabel } from "@/lib/coaching-review-track-display-shared";
import { isPossibleDuplicateAmongSiblings } from "@/lib/swing-submission-admin-shared";

type SubmissionType = "swing" | "mental";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = (searchParams.get("type") ?? "swing") as SubmissionType;

  if (type === "mental") {
    const emailFilter = (searchParams.get("email") ?? "").trim().toLowerCase();
    const submissions = await prisma.mentalGameSubmission.findMany({
      where: emailFilter
        ? { userEmail: { contains: emailFilter, mode: "insensitive" } }
        : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        playerName: true,
        topic: true,
        createdAt: true,
        userEmail: true,
        status: true,
        memberVimeoLink: true,
        reviewTrack: true,
        user: { select: { programEnrollment: { select: { id: true } } } },
      },
    });

    return NextResponse.json({
      submissions: submissions.map((submission) => ({
        id: submission.id,
        playerName: submission.playerName,
        topic: submission.topic,
        createdAt: submission.createdAt,
        userEmail: submission.userEmail,
        status: submission.status,
        enrollmentId: submission.user.programEnrollment?.id ?? null,
        badgeStatus: submission.status === "PENDING" ? "PENDING" : "RESPONDED",
        hasMemberVimeoLink: Boolean(submission.memberVimeoLink),
        poolLabel: formatCoachingReviewTrackAdminLabel(submission.reviewTrack),
      })),
    });
  }

  const freeSwingMode = await getFreeSwingAnalysisResponseMode();
  const reportsQueueTracks = getReportsQueueReviewTracks(freeSwingMode);
  const emailFilter = (searchParams.get("email") ?? "").trim().toLowerCase();
  const includeHidden = searchParams.get("includeHidden") === "1";
  const possibleDuplicatesOnly = searchParams.get("possibleDuplicates") === "1";

  const videoQueueWhere = {
    OR: [{ reviewTrack: null }, { reviewTrack: { notIn: reportsQueueTracks } }],
  };

  const [submissions, siblingRows] = await Promise.all([
    prisma.swingAnalysisSubmission.findMany({
      where: {
        AND: [
          videoQueueWhere,
          includeHidden ? {} : { hiddenFromQueue: false },
          emailFilter
            ? { userEmail: { contains: emailFilter, mode: "insensitive" } }
            : {},
        ],
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userId: true,
        playerName: true,
        createdAt: true,
        userEmail: true,
        status: true,
        memberVimeoLink: true,
        reviewTrack: true,
        hiddenFromQueue: true,
        user: { select: { programEnrollment: { select: { id: true } } } },
      },
    }),
    // Include hidden rows so "Possible duplicate" stays accurate after mark-as-duplicate.
    prisma.swingAnalysisSubmission.findMany({
      where: videoQueueWhere,
      select: {
        id: true,
        userId: true,
        createdAt: true,
      },
    }),
  ]);

  const mapped = submissions.map((submission) => {
    const possibleDuplicate = isPossibleDuplicateAmongSiblings({
      id: submission.id,
      userId: submission.userId,
      createdAt: submission.createdAt,
      siblings: siblingRows,
    });

    return {
      id: submission.id,
      playerName: submission.playerName,
      createdAt: submission.createdAt,
      userEmail: submission.userEmail,
      status: submission.status,
      enrollmentId: submission.user.programEnrollment?.id ?? null,
      badgeStatus: submission.status === "PENDING" ? "PENDING" : "RESPONDED",
      hasMemberVimeoLink: Boolean(submission.memberVimeoLink),
      poolLabel: formatCoachingReviewTrackAdminLabel(submission.reviewTrack),
      hiddenFromQueue: submission.hiddenFromQueue,
      possibleDuplicate,
    };
  });

  return NextResponse.json({
    submissions: possibleDuplicatesOnly
      ? mapped.filter((submission) => submission.possibleDuplicate)
      : mapped,
  });
}
