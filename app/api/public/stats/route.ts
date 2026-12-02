import { NextResponse } from "next/server";
import { buildPublicStats } from "@/lib/cvrs";
import { listComplaints } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const stats = buildPublicStats(listComplaints());
  return NextResponse.json(stats, {
    headers: { "Cache-Control": "no-store" },
  });
}
