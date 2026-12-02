import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { complaintStats, isSessionActive, listComplaints } from "@/lib/db";
import {
  canAccessOrganisation,
  isAuthorityRole,
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/security";
import {
  CATEGORIES,
  STATUSES,
  type Category,
  type Status,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce)) {
    return NextResponse.json(
      { error: "Authentication required for Authority Console." },
      { status: 401 },
    );
  }
  if (!isAuthorityRole(session.role)) {
    return NextResponse.json(
      { error: "Forbidden: Citizen role cannot access Authority Console." },
      { status: 403 },
    );
  }

  const params = request.nextUrl.searchParams;
  const statusParam = params.get("status");
  const categoryParam = params.get("category");
  const q = (params.get("q") || "").trim().toLowerCase();

  const status = STATUSES.includes(statusParam as Status)
    ? (statusParam as Status)
    : undefined;
  const category = CATEGORIES.includes(categoryParam as Category)
    ? (categoryParam as Category)
    : undefined;

  const orgVisibleAll = listComplaints().filter((c) =>
    canAccessOrganisation(session, c.assigned_org, c.assigned_org_id),
  );
  const filtered = listComplaints({ status, category })
    .filter((c) => canAccessOrganisation(session, c.assigned_org, c.assigned_org_id))
    .filter((complaint) => {
      if (!q) return true;
      return (
        complaint.id.toLowerCase().includes(q) ||
        complaint.location.toLowerCase().includes(q) ||
        complaint.description.toLowerCase().includes(q) ||
        (complaint.ward?.toLowerCase().includes(q) ?? false)
      );
    })
    .map(({ citizen_id: _omitted, ...safeComplaint }) => safeComplaint);

  return NextResponse.json(
    {
      complaints: filtered,
      stats: complaintStats(orgVisibleAll),
      session: {
        role: session.role,
        organisation: session.organisation,
        name: session.name,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
