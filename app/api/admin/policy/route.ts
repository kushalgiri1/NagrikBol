import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getPolicyConfig, isSessionActive, recordAuditLog, updatePolicyConfig } from "@/lib/db";
import {
  canManagePolicy,
  resolveAuthoritySessionFromCookies,
  verifySameOrigin,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  return NextResponse.json({ config: getPolicyConfig() });
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!canManagePolicy(session.role)) {
    return NextResponse.json(
      { error: "Forbidden: only Municipal Administrators can update policy thresholds." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const p = (body ?? {}) as Record<string, unknown>;
  const num = (k: string) =>
    typeof p[k] === "number" && Number.isFinite(p[k] as number) ? (p[k] as number) : undefined;

  const updated = updatePolicyConfig(
    {
      normal_max: num("normal_max"),
      medium_max: num("medium_max"),
      high_max: num("high_max"),
      cluster_radius_meters: num("cluster_radius_meters"),
      cluster_window_days: num("cluster_window_days"),
      ward_response_hours: num("ward_response_hours"),
      supervisor_response_hours: num("supervisor_response_hours"),
    },
    session.name,
  );

  recordAuditLog({
    actor: session.name,
    role: session.role,
    action: "policy_config_updated",
    targetId: "policy_config",
    details: `Thresholds: ${updated.normal_max}/${updated.medium_max}/${updated.high_max}, radius ${updated.cluster_radius_meters}m, window ${updated.cluster_window_days}d`,
  });

  return NextResponse.json({ config: updated });
}
