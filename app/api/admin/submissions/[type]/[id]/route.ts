import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { memberProfileSelect, serializeMemberProfile } from "@/lib/player-profile";
import { formatCoachingReviewTrackAdminLabel } from "@/lib/coaching-review-track-display-shared";
import {
  permanentlyDeleteSwingSubmissions,
  setSwingSubmissionHiddenFromQueue,
} from "@/lib/admin-swing-submission-server";
import { prisma } from "@/lib/prisma";
import {
  POSSIBLE_DUPLICATE_WINDOW_MS,
  isPossibleDuplicateAmongSiblings,
} from "@/lib/swing-submission-admin-shared";

type RouteContext = {
  params: Promise<{
    type: string;
    id: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const params = await context.params;
  if (params.type === "mental") {
    const submission = await prisma.mentalGameSubmission.findUnique({
      where: { id: params.id },
      include: {
        user: {
          select: memberProfileSelect,
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const { user, ...submissionData } = submission;

    return NextResponse.json({
      submission: {
        ...submissionData,
        badgeStatus: submission.status === "PENDING" ? "PENDING" : "RESPONDED",
        poolLabel: formatCoachingReviewTrackAdminLabel(submission.reviewTrack),
        memberProfile: serializeMemberProfile(user),
      },
    });
  }

  if (params.type === "swing") {
    const submission = await prisma.swingAnalysisSubmission.findUnique({
      where: { id: params.id },
      include: {
        user: {
          select: memberProfileSelect,
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const createdAtMs = submission.createdAt.getTime();
    const siblingRows = await prisma.swingAnalysisSubmission.findMany({
      where: {
        userId: submission.userId,
        id: { not: submission.id },
        createdAt: {
          gte: new Date(createdAtMs - POSSIBLE_DUPLICATE_WINDOW_MS),
          lte: new Date(createdAtMs + POSSIBLE_DUPLICATE_WINDOW_MS),
        },
      },
      select: { id: true, userId: true, createdAt: true },
    });

    const possibleDuplicate = isPossibleDuplicateAmongSiblings({
      id: submission.id,
      userId: submission.userId,
      createdAt: submission.createdAt,
      siblings: [
        { id: submission.id, userId: submission.userId, createdAt: submission.createdAt },
        ...siblingRows,
      ],
    });

    const { user, ...submissionData } = submission;

    return NextResponse.json({
      submission: {
        ...submissionData,
        badgeStatus: submission.status === "PENDING" ? "PENDING" : "RESPONDED",
        poolLabel: formatCoachingReviewTrackAdminLabel(submission.reviewTrack),
        memberProfile: serializeMemberProfile(user),
        possibleDuplicate,
      },
    });
  }

  return NextResponse.json({ error: "Invalid submission type" }, { status: 400 });
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const params = await context.params;
  if (params.type !== "swing") {
    return NextResponse.json(
      { error: "Mark as duplicate is only available for swing submissions." },
      { status: 400 },
    );
  }

  let body: { hiddenFromQueue?: unknown };
  try {
    body = (await request.json()) as { hiddenFromQueue?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (typeof body.hiddenFromQueue !== "boolean") {
    return NextResponse.json({ error: "hiddenFromQueue boolean is required." }, { status: 400 });
  }

  try {
    const updated = await setSwingSubmissionHiddenFromQueue(params.id, body.hiddenFromQueue);
    return NextResponse.json({ submission: updated });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const params = await context.params;
  if (params.type !== "swing") {
    return NextResponse.json(
      { error: "Permanent delete is only available for swing submissions." },
      { status: 400 },
    );
  }

  const result = await permanentlyDeleteSwingSubmissions([params.id]);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }

  return NextResponse.json({
    deletedIds: result.deletedIds,
    deletedCount: result.deletedCount,
    r2Deleted: result.r2Deleted,
    r2Failed: result.r2Failed,
  });
}
