import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSessionActive } from "@/lib/db";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce)) {
    return NextResponse.json(
      { session: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    { session },
    { headers: { "Cache-Control": "no-store" } },
  );
}
