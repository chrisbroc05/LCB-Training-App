import {
  isPossibleDuplicateAmongSiblings,
  POSSIBLE_DUPLICATE_WINDOW_MS,
} from "../lib/swing-submission-admin-shared";

const base = new Date("2026-12-04T18:00:00.000Z");
const siblings = [
  { id: "a", userId: "u1", createdAt: base },
  { id: "b", userId: "u1", createdAt: new Date(base.getTime() + 10 * 60 * 1000) },
  { id: "c", userId: "u1", createdAt: new Date(base.getTime() + 45 * 60 * 1000) },
  { id: "d", userId: "u2", createdAt: new Date(base.getTime() + 5 * 60 * 1000) },
];

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(
  isPossibleDuplicateAmongSiblings({
    id: "a",
    userId: "u1",
    createdAt: base,
    siblings,
  }),
  "a should match b within window",
);
assert(
  !isPossibleDuplicateAmongSiblings({
    id: "c",
    userId: "u1",
    createdAt: siblings[2]!.createdAt,
    siblings,
  }),
  "c should be outside 30m from a/b",
);
assert(
  !isPossibleDuplicateAmongSiblings({
    id: "d",
    userId: "u2",
    createdAt: siblings[3]!.createdAt,
    siblings,
  }),
  "d different user should not match",
);
assert(POSSIBLE_DUPLICATE_WINDOW_MS === 30 * 60 * 1000, "window should be 30 minutes");

console.log("test-swing-submission-admin-shared: ok");
