import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { isSessionActive } from "@/lib/db";
import { getEmailDiagnostics, getRecentEmailDeliveries } from "@/lib/email";
import { isAuthorityRole, SESSION_COOKIE, verifySessionToken } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authority authentication required." }, { status: 401 });
  }

  const complaintId = request.nextUrl.searchParams.get("complaintId") || undefined;
  return NextResponse.json(
    {
      diagnostics: getEmailDiagnostics(),
      deliveries: getRecentEmailDeliveries(complaintId).map((d) => ({
        id: d.id,
        complaint_id: d.complaint_id,
        event_type: d.event_type,
        status: d.status,
        provider: d.provider,
        attempts: d.attempts,
        last_error: d.last_error,
        created_at: d.created_at,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
