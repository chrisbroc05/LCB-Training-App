export const GAME_READY_DAY_COUNT = 7;

export type GameReadyProgressState = {
  pickYourWord: string;
  bestPitch: string;
  daysDone: boolean[];
};

export function emptyGameReadyProgress(): GameReadyProgressState {
  return {
    pickYourWord: "",
    bestPitch: "",
    daysDone: Array.from({ length: GAME_READY_DAY_COUNT }, () => false),
  };
}

export function normalizeGameReadyDaysDone(daysDone: boolean[] | null | undefined): boolean[] {
  const next = Array.from({ length: GAME_READY_DAY_COUNT }, () => false);
  if (!Array.isArray(daysDone)) {
    return next;
  }
  for (let i = 0; i < GAME_READY_DAY_COUNT; i += 1) {
    next[i] = Boolean(daysDone[i]);
  }
  return next;
}

export function countGameReadyDaysDone(daysDone: boolean[]): number {
  return normalizeGameReadyDaysDone(daysDone).filter(Boolean).length;
}
