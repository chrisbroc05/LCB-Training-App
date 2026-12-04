import "server-only";

import { prisma } from "@/lib/prisma";
import { deleteR2Object, parseR2VideoReference } from "@/lib/r2";
import { isValidR2ObjectKey } from "@/lib/r2-shared";

function collectSwingSubmissionR2Keys(submission: {
  submittedVideo: string;
  submittedVideoPosterR2Key: string | null;
  responseVideoUrl: string | null;
  responseVideoPosterR2Key: string | null;
  evaluationPdfR2Key: string | null;
}) {
  const keys = new Set<string>();

  const submittedKey = parseR2VideoReference(submission.submittedVideo);
  if (submittedKey) {
    keys.add(submittedKey);
  }

  const responseKey = submission.responseVideoUrl
    ? parseR2VideoReference(submission.responseVideoUrl)
    : null;
  if (responseKey) {
    keys.add(responseKey);
  }

  for (const key of [
    submission.submittedVideoPosterR2Key,
    submission.responseVideoPosterR2Key,
    submission.evaluationPdfR2Key,
  ]) {
    if (key && isValidR2ObjectKey(key)) {
      keys.add(key);
    }
  }

  return [...keys];
}

async function deleteR2KeysBestEffort(keys: string[]) {
  const deleted: string[] = [];
  const failed: Array<{ key: string; error: string }> = [];

  for (const key of keys) {
    try {
      await deleteR2Object(key);
      deleted.push(key);
    } catch (error) {
      failed.push({
        key,
        error: error instanceof Error ? error.message : "Unknown R2 delete error",
      });
    }
  }

  return { deleted, failed };
}

export async function setSwingSubmissionHiddenFromQueue(id: string, hiddenFromQueue: boolean) {
  const updated = await prisma.swingAnalysisSubmission.update({
    where: { id },
    data: { hiddenFromQueue },
    select: {
      id: true,
      hiddenFromQueue: true,
      playerName: true,
      userEmail: true,
    },
  });
  return updated;
}

export async function permanentlyDeleteSwingSubmissions(ids: string[]) {
  const uniqueIds = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) {
    return {
      ok: false as const,
      error: "No submission ids provided.",
      deletedIds: [] as string[],
      r2Deleted: [] as string[],
      r2Failed: [] as Array<{ key: string; error: string }>,
    };
  }

  const submissions = await prisma.swingAnalysisSubmission.findMany({
    where: { id: { in: uniqueIds } },
    select: {
      id: true,
      submittedVideo: true,
      submittedVideoPosterR2Key: true,
      responseVideoUrl: true,
      responseVideoPosterR2Key: true,
      evaluationPdfR2Key: true,
    },
  });

  if (submissions.length === 0) {
    return {
      ok: false as const,
      error: "No matching swing submissions found.",
      deletedIds: [] as string[],
      r2Deleted: [] as string[],
      r2Failed: [] as Array<{ key: string; error: string }>,
    };
  }

  const r2Keys = [
    ...new Set(submissions.flatMap((submission) => collectSwingSubmissionR2Keys(submission))),
  ];
  const r2Result = await deleteR2KeysBestEffort(r2Keys);

  const deleted = await prisma.swingAnalysisSubmission.deleteMany({
    where: { id: { in: submissions.map((submission) => submission.id) } },
  });

  return {
    ok: true as const,
    deletedCount: deleted.count,
    deletedIds: submissions.map((submission) => submission.id),
    r2Deleted: r2Result.deleted,
    r2Failed: r2Result.failed,
  };
}
