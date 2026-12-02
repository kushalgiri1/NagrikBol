import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  getComplaint,
  linkDuplicateComplaint,
  listComplaints,
  listDuplicateLinks,
  recordAuditLog,
  separateDuplicateComplaint,
} from "@/lib/db";
import { findDuplicateCandidates } from "@/lib/duplicates";
import {
  isAuthorityRole,
  SESSION_COOKIE,
  verifySameOrigin,
  verifySessionToken,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authority authentication required." }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ links: listDuplicateLinks() });
  }
  const target = getComplaint(id);
  if (!target) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }
  const candidates = findDuplicateCandidates(target, listComplaints());
  const links = listDuplicateLinks(id);
  return NextResponse.json({ candidates, links });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authority authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const payload = (body ?? {}) as {
    action?: unknown;
    parentId?: unknown;
    childId?: unknown;
    confidence?: unknown;
    reason?: unknown;
  };

  if (payload.action === "merge") {
    if (typeof payload.parentId !== "string" || typeof payload.childId !== "string") {
      return NextResponse.json({ error: "parentId and childId required." }, { status: 400 });
    }
    if (payload.parentId === payload.childId) {
      return NextResponse.json({ error: "Cannot merge a complaint into itself." }, { status: 400 });
    }
    linkDuplicateComplaint({
      parentId: payload.parentId,
      childId: payload.childId,
      confidence: typeof payload.confidence === "number" ? payload.confidence : 0.75,
      reason: typeof payload.reason === "string" ? payload.reason : "Manual authority review",
      reviewedBy: session.name,
    });
    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: "duplicate_manual_merge",
      targetId: payload.childId,
      details: `Linked to parent ${payload.parentId}`,
    });
    return NextResponse.json({ merged: true });
  }

  if (payload.action === "separate") {
    if (typeof payload.childId !== "string") {
      return NextResponse.json({ error: "childId required." }, { status: 400 });
    }
    separateDuplicateComplaint(payload.childId, session.name);
    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: "duplicate_manual_separate",
      targetId: payload.childId,
      details: "Marked as false match / separated",
    });
    return NextResponse.json({ separated: true });
  }

  return NextResponse.json({ error: "Unsupported duplicate action." }, { status: 400 });
}
