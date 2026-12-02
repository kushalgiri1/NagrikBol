import { NextResponse, type NextRequest } from "next/server";
import { getEmailDiagnostics, getRecentEmailDeliveries } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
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
