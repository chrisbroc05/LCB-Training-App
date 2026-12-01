import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getGameReadyProgressForUser,
  upsertGameReadyProgressForUser,
} from "@/lib/game-ready-progress-server";
import { normalizeGameReadyDaysDone } from "@/lib/game-ready-progress-shared";
import { userHasGameReadyAccess } from "@/lib/game-ready-access-server";

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id?.trim();
  const email = session?.user?.email?.trim().toLowerCase() ?? "";
  if (!userId || !email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await userHasGameReadyAccess(userId, email))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const progress = await getGameReadyProgressForUser(userId);
  return NextResponse.json({ progress, canSave: true });
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id?.trim();
  const email = session?.user?.email?.trim().toLowerCase() ?? "";
  if (!userId || !email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await userHasGameReadyAccess(userId, email))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    pickYourWord?: unknown;
    bestPitch?: unknown;
    daysDone?: unknown;
  } | null;

  const patch: {
    pickYourWord?: string;
    bestPitch?: string;
    daysDone?: boolean[];
  } = {};

  if (typeof body?.pickYourWord === "string") {
    patch.pickYourWord = body.pickYourWord;
  }
  if (typeof body?.bestPitch === "string") {
    patch.bestPitch = body.bestPitch;
  }
  if (Array.isArray(body?.daysDone)) {
    patch.daysDone = normalizeGameReadyDaysDone(body.daysDone.map((v) => Boolean(v)));
  }

  const progress = await upsertGameReadyProgressForUser(userId, patch);
  return NextResponse.json({ progress, canSave: true });
}
