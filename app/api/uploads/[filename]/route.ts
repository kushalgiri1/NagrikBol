import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getUploadFromDb, isSessionActive } from "@/lib/db";
import {
  CITIZEN_COOKIE,
  SESSION_COOKIE,
  UPLOADS_DIR,
  verifyCitizenToken,
  verifySessionToken,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> },
) {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  const hasSession = Boolean(session && isSessionActive(session.nonce));
  const hasCitizen = Boolean(verifyCitizenToken(store.get(CITIZEN_COOKIE)?.value));
  if (!hasSession && !hasCitizen) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { filename } = await context.params;
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/i.test(filename)) {
    return NextResponse.json({ error: "Invalid file name." }, { status: 400 });
  }

  const safeName = path.basename(filename);
  const fromDb = getUploadFromDb(safeName);
  if (fromDb) {
    const buf = Buffer.from(fromDb.data, "base64");
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": fromDb.mime,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  const target = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(target)) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const buf = fs.readFileSync(target);
  const ext = path.extname(filename).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || "application/octet-stream";

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
