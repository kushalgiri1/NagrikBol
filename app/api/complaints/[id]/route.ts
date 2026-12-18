import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { isCitizen } from "@/lib/citizen";
import { getComplaint, listAssignments, listEscalationsFull } from "@/lib/db";
import { resolveCitizenIdFromCookies } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const cleanId = id.trim().toUpperCase();
  const complaint = getComplaint(cleanId) || getComplaint(id.trim());
  if (!complaint) {
    return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
  }

  const store = await cookies();
  const citizenId = resolveCitizenIdFromCookies(store);
  if (!citizenId || !isCitizen(complaint.citizen_id, citizenId)) {
    return NextResponse.json(
      { error: "Not authorised to view this complaint." },
      { status: 403 },
    );
  }

  return NextResponse.json(
    {
      complaint,
      assignments: listAssignments(complaint.id),
      escalations: listEscalationsFull(complaint.id),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
