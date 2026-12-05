import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { recordAuditLog, revokeSession } from "@/lib/db";
import { CITIZEN_COOKIE, SESSION_COOKIE, verifySameOrigin, verifySessionToken } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (session) {
    revokeSession(session.nonce);
    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: "session_logout",
    });
  }
  const response = NextResponse.json({ loggedOut: true });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(CITIZEN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
