import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  createUserRecord,
  getUserByEmail,
  isSessionActive,
  listUsersByOrg,
  recordAuditLog,
} from "@/lib/db";
import {
  hashPassword,
  isAdminRole,
  isAuthorityRole,
  SESSION_COOKIE,
  verifySameOrigin,
  verifySessionToken,
  type AuthRole,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_AUTHORITY_ROLES: AuthRole[] = [
  "officer",
  "supervisor",
  "org_admin",
  "system_admin",
  "municipal",
  "ngo",
];

export async function GET() {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    return NextResponse.json({ error: "Authority authentication required." }, { status: 401 });
  }

  const orgScope =
    session.role === "system_admin" || session.role === "admin" || session.role === "supervisor"
      ? null
      : session.orgId;

  return NextResponse.json({ users: listUsersByOrg(orgScope) });
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAdminRole(session.role)) {
    return NextResponse.json(
      { error: "Administrator permissions required to create authority accounts." },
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
  const fullName = typeof p.fullName === "string" ? p.fullName.trim() : "";
  const email = typeof p.email === "string" ? p.email.trim().toLowerCase() : "";
  const orgName = typeof p.organisationName === "string" ? p.organisationName.trim() : "";
  const orgId = typeof p.orgId === "string" ? p.orgId.trim() : "";
  const designation = typeof p.designation === "string" ? p.designation.trim() : "";
  const assignedWard = typeof p.assignedWard === "string" ? p.assignedWard.trim() : "";
  const role = ALLOWED_AUTHORITY_ROLES.includes(p.role as AuthRole) ? (p.role as AuthRole) : null;
  const password = typeof p.password === "string" ? p.password : "";

  if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !orgName || !orgId || !role) {
    return NextResponse.json(
      { error: "Officer name, official email, organisation, orgId, and role are required." },
      { status: 400 },
    );
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }
  // Organisation administrators can only create accounts inside their own organisation
  if (session.role === "org_admin" && session.orgId && orgId !== session.orgId) {
    return NextResponse.json(
      { error: "Organisation administrators can only create users in their own organisation." },
      { status: 403 },
    );
  }
  if (getUserByEmail(email)) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const created = createUserRecord({
    fullName,
    email,
    passwordHash: hashPassword(password),
    role,
    orgId,
    organisationName: orgName,
    designation: designation || role,
    assignedWard: assignedWard || "All",
    emailVerified: true,
  });

  recordAuditLog({
    actor: session.name,
    role: session.role,
    action: "authority_user_created",
    targetId: created.id,
    details: `${created.email} (${role} @ ${orgId})`,
  });

  return NextResponse.json(
    {
      user: {
        id: created.id,
        fullName: created.full_name,
        email: created.email,
        role: created.role,
        orgId: created.org_id,
        organisationName: created.organisation_name,
        designation: created.designation,
        assignedWard: created.assigned_ward,
      },
    },
    { status: 201 },
  );
}
