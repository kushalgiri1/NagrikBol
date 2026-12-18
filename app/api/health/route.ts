import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { DATA_DIR, isEphemeralStorageEnvironment } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const row = getDb()
      .prepare("SELECT COUNT(*) as count FROM complaints WHERE citizen_id != 'demo-citizen'")
      .get() as { count: number };
    const ephemeral = isEphemeralStorageEnvironment();
    return NextResponse.json(
      {
        ok: true,
        storage: ephemeral ? "ephemeral_tmp" : "persistent_sqlite",
        ephemeralWarning: ephemeral
          ? "Running on serverless without a remote database; /tmp SQLite is ephemeral across invocations."
          : null,
        dataDir: DATA_DIR,
        realComplaintsCount: row.count,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Database health check failed.",
      },
      { status: 500 },
    );
  }
}
