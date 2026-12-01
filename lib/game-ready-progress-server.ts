import "server-only";

import {
  emptyGameReadyProgress,
  normalizeGameReadyDaysDone,
  type GameReadyProgressState,
} from "@/lib/game-ready-progress-shared";
import { prisma } from "@/lib/prisma";

export async function getGameReadyProgressForUser(userId: string): Promise<GameReadyProgressState> {
  const row = await prisma.userGameReadyProgress.findUnique({
    where: { userId },
    select: { pickYourWord: true, bestPitch: true, daysDone: true },
  });
  if (!row) {
    return emptyGameReadyProgress();
  }
  return {
    pickYourWord: row.pickYourWord ?? "",
    bestPitch: row.bestPitch ?? "",
    daysDone: normalizeGameReadyDaysDone(row.daysDone),
  };
}

export async function upsertGameReadyProgressForUser(
  userId: string,
  patch: Partial<GameReadyProgressState>,
): Promise<GameReadyProgressState> {
  const current = await getGameReadyProgressForUser(userId);
  const next: GameReadyProgressState = {
    pickYourWord:
      typeof patch.pickYourWord === "string" ? patch.pickYourWord.trim().slice(0, 80) : current.pickYourWord,
    bestPitch: typeof patch.bestPitch === "string" ? patch.bestPitch.trim().slice(0, 120) : current.bestPitch,
    daysDone:
      patch.daysDone !== undefined ? normalizeGameReadyDaysDone(patch.daysDone) : current.daysDone,
  };

  await prisma.userGameReadyProgress.upsert({
    where: { userId },
    create: {
      userId,
      pickYourWord: next.pickYourWord,
      bestPitch: next.bestPitch,
      daysDone: next.daysDone,
    },
    update: {
      pickYourWord: next.pickYourWord,
      bestPitch: next.bestPitch,
      daysDone: next.daysDone,
    },
  });

  return next;
}
