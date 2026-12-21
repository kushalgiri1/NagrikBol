import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isEphemeralStorageEnvironment } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();

    // Verify essential tables and migrated columns exist
    db.prepare("SELECT 1").get();
    db.prepare("SELECT id, parent_org_id, jurisdiction, active FROM organisations LIMIT 1").all();
    db.prepare("SELECT id, supervisor_id, team_id, active FROM users LIMIT 1").all();
    db.prepare("SELECT id, escalated_to_user_id, accepted_at FROM complaints LIMIT 1").all();
    db.prepare("SELECT id, escalated_to_user_id, previous_officer_id FROM escalations LIMIT 1").all();
    db.prepare("SELECT id FROM teams LIMIT 1").all();

    const ephemeral = isEphemeralStorageEnvironment();
    return NextResponse.json(
      {
        ok: true,
        status: "ready",
        database: "connected",
        migrations: "ready",
        storage: ephemeral ? "ephemeral_tmp" : "persistent_sqlite",
        persistent: !ephemeral,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[health] Readiness check failed:", err);
    return NextResponse.json(
      {
        ok: false,
        status: "unavailable",
        database: "error",
        migrations: "incomplete",
        error: "Database readiness check failed.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
