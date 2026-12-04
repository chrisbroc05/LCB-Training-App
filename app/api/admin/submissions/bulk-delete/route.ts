import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { permanentlyDeleteSwingSubmissions } from "@/lib/admin-swing-submission-server";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { ids?: unknown; type?: unknown };
  try {
    body = (await request.json()) as { ids?: unknown; type?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (body.type !== undefined && body.type !== "swing") {
    return NextResponse.json(
      { error: "Bulk delete is only available for swing submissions." },
      { status: 400 },
    );
  }

  if (!Array.isArray(body.ids) || body.ids.some((id) => typeof id !== "string")) {
    return NextResponse.json({ error: "ids must be an array of strings." }, { status: 400 });
  }

  const result = await permanentlyDeleteSwingSubmissions(body.ids as string[]);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    deletedIds: result.deletedIds,
    deletedCount: result.deletedCount,
    r2Deleted: result.r2Deleted,
    r2Failed: result.r2Failed,
  });
}
