import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSessionActive, listEscalations } from "@/lib/db";
import { runEscalationCheck } from "@/lib/escalation";
import {
  isAuthorityRole,
  SESSION_COOKIE,
  verifySameOrigin,
  verifySessionToken,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authority authentication required." }, { status: 401 });
  }
  return NextResponse.json({ escalations: listEscalations() });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authority authentication required." }, { status: 401 });
  }
  const result = runEscalationCheck();
  return NextResponse.json(result);
}
