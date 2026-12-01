import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import { resolveGameReadyPdfDownloadGate } from "@/lib/game-ready-access-server";
import { GAME_READY_PDF_FILE_KEY, GAME_READY_PDF_FILENAME } from "@/lib/game-ready-shared";
import { buildAppRedirectUrl } from "@/lib/request-base-url-shared";
import { getPrivateResourceAbsolutePath } from "@/lib/resource-files-server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token")?.trim() ?? null;
  const download = url.searchParams.get("download") === "1";

  const gate = await resolveGameReadyPdfDownloadGate({ token });
  if (gate.kind === "refunded") {
    return NextResponse.redirect(
      buildAppRedirectUrl(request, "/resources/download/refunded", {
        resource: "game-ready-hitter",
      }),
    );
  }
  if (gate.kind !== "allow") {
    return NextResponse.redirect(
      buildAppRedirectUrl(request, "/resources/download/recover", {
        resource: "game-ready-hitter",
      }),
    );
  }

  const filePath = getPrivateResourceAbsolutePath(GAME_READY_PDF_FILE_KEY);
  let fileBuffer: Buffer;
  try {
    fileBuffer = await readFile(filePath);
  } catch {
    return NextResponse.redirect(
      buildAppRedirectUrl(request, "/resources/download/recover", {
        resource: "game-ready-hitter",
      }),
    );
  }

  const inline = !download && url.searchParams.get("inline") === "1";
  return new NextResponse(new Uint8Array(fileBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${GAME_READY_PDF_FILENAME}"`,
      "Cache-Control": "private, no-store",
    },
  });
}