import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  checkRateLimit,
  createSessionRecord,
  getUserByEmail,
  getUserById,
  reassignCitizenComplaints,
  recordAuditLog,
} from "@/lib/db";
import {
  CITIZEN_COOKIE,
  createSessionToken,
  isAuthorityRole,
  isHttpsRequest,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  signCitizenId,
  verifyCitizenToken,
  verifyPassword,
  verifySameOrigin,
  verifySessionToken,
  type AuthRole,
} from "@/lib/security";
import { DEMO_ROLES } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ORG_BY_ROLE: Record<string, { userId: string; name: string; orgId: string | null; organisation: string }> = {
  citizen: { userId: "demo-citizen", name: "Citizen User (Demo)", orgId: null, organisation: "Personal Device (Citizen)" },
  municipal: {
    userId: "auth-ward-vashi",
    name: "Vashi Ward Officer — Demo",
    orgId: "ORG-MUNI-VASHI",
    organisation: "Municipal Administration — Demo",
  },
  zone_supervisor: {
    userId: "auth-zone-vashi",
    name: "Zone Supervisor — Demo",
    orgId: "ORG-MUNI-VASHI",
    organisation: "Municipal Administration — Demo",
  },
  officer: {
    userId: "auth-ward-vashi",
    name: "Vashi Ward Officer — Demo",
    orgId: "ORG-MUNI-VASHI",
    organisation: "Municipal Administration — Demo",
  },
  area_officer: {
    userId: "auth-area-vashinaka",
    name: "Vashi Naka Area Officer — Demo",
    orgId: "ORG-LOCAL-VASHINAKA",
    organisation: "Vashi Naka Area Office (Demo)",
  },
  field_supervisor: {
    userId: "auth-road-sup",
    name: "Road Maintenance Supervisor — Demo",
    orgId: "ORG-LOCAL-VASHINAKA",
    organisation: "Vashi Naka Area Office (Demo)",
  },
  field_worker: {
    userId: "auth-field-1",
    name: "Field Worker 1 — Demo",
    orgId: "ORG-LOCAL-VASHINAKA",
    organisation: "Vashi Naka Area Office (Demo)",
  },
  ngo: {
    userId: "auth-ngo-1",
    name: "NGO Coordinator — Demo",
    orgId: "ORG-NGO-JANAWAAZ",
    organisation: "JanAwaaz Civic Watch NGO (Demo)",
  },
  ngo_member: {
    userId: "auth-ngo-member-1",
    name: "NGO Field Member — Demo",
    orgId: "ORG-NGO-JANAWAAZ",
    organisation: "JanAwaaz Civic Watch NGO (Demo)",
  },
  supervisor: {
    userId: "auth-sup-1",
    name: "Zone Supervisor — Demo",
    orgId: "ORG-OVERSIGHT-PUNE",
    organisation: "Zone & Civic Oversight Office (Demo)",
  },
  org_admin: {
    userId: "auth-orgadmin-1",
    name: "Organisation Admin — Demo",
    orgId: "ORG-MUNI-PUNE",
    organisation: "Pune Municipal Works & Sanitation (Demo)",
  },
  system_admin: {
    userId: "auth-sysadmin-1",
    name: "Municipal Administrator — Demo",
    orgId: "ORG-ADMIN",
    organisation: "Municipal Administration — Demo",
  },
  admin: {
    userId: "auth-sysadmin-1",
    name: "Municipal Administrator — Demo",
    orgId: "ORG-ADMIN",
    organisation: "Municipal Administration — Demo",
  },
};

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const payload = (body ?? {}) as {
    email?: unknown;
    password?: unknown;
    portal?: unknown;
    role?: unknown;
    organisation?: unknown;
  };

  const portal = payload.portal === "authority" ? "authority" : "citizen";
  const secure = isHttpsRequest(request);

  // 1. Standard Email + Password Login
  if (typeof payload.email === "string" && typeof payload.password === "string") {
    const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = checkRateLimit(`login:${clientIp}`, 20, 300_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait 5 minutes." },
        { status: 429 },
      );
    }
    const email = payload.email.trim().toLowerCase();
    const acctRl = checkRateLimit(`login-acct:${email}`, 5, 900_000);
    if (!acctRl.allowed) {
      return NextResponse.json(
        { error: "Account temporarily locked due to too many failed attempts. Try again in 15 minutes." },
        { status: 429 },
      );
    }

    const user = getUserByEmail(email);

    if (!user || !verifyPassword(payload.password, user.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const userRole = user.role as AuthRole;
    if (portal === "citizen" && isAuthorityRole(userRole)) {
      return NextResponse.json(
        { error: "Authority accounts must sign in through /authority/login." },
        { status: 403 },
      );
    }
    if (portal === "authority" && !isAuthorityRole(userRole)) {
      return NextResponse.json(
        { error: "Citizen accounts cannot access the Authority Console." },
        { status: 403 },
      );
    }

    const token = createSessionToken({
      userId: user.id,
      email: user.email,
      role: userRole,
      orgId: user.org_id,
      organisation: user.organisation_name || "NagrikBol",
      designation: user.designation,
      assignedWard: user.assigned_ward,
      name: user.full_name,
    });
    const parsed = verifySessionToken(token);
    if (parsed) {
      createSessionRecord({
        nonce: parsed.nonce,
        userId: user.id,
        role: userRole,
        orgId: user.org_id,
        expiresAt: parsed.exp,
      });
    }

    if (userRole === "citizen") {
      const store = await cookies();
      const anonId = verifyCitizenToken(store.get(CITIZEN_COOKIE)?.value);
      if (anonId && anonId !== "demo-citizen" && anonId !== user.id) {
        reassignCitizenComplaints(anonId, user.id);
      }
    }

    recordAuditLog({
      actor: user.full_name,
      role: userRole,
      action: `${portal}_login`,
      targetId: user.id,
    });

    const response = NextResponse.json({
      session: {
        userId: user.id,
        email: user.email,
        role: userRole,
        orgId: user.org_id,
        organisation: user.organisation_name || "NagrikBol",
        designation: user.designation,
        name: user.full_name,
      },
    });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
    });
    if (userRole === "citizen") {
      response.cookies.set(CITIZEN_COOKIE, signCitizenId(user.id), {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  }

  // 2. Demo Role Quick-Login (disabled when NAGRIKBOL_DEMO_MODE === "false")
  if (process.env.NAGRIKBOL_DEMO_MODE === "false") {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 },
    );
  }

  const demoRl = checkRateLimit(`demo-login:${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local"}`, 100, 300_000);
  if (!demoRl.allowed) {
    return NextResponse.json(
      { error: "Too many demo switches. Please wait a moment." },
      { status: 429 },
    );
  }

  const role = DEMO_ROLES.includes(payload.role as (typeof DEMO_ROLES)[number])
    ? (payload.role as AuthRole)
    : null;
  if (!role) {
    return NextResponse.json({ error: "Invalid credentials or role." }, { status: 400 });
  }

  const requestedUserId =
    typeof (payload as { userId?: unknown }).userId === "string"
      ? (payload as { userId: string }).userId.trim()
      : null;
  const targetDbUser = requestedUserId ? getUserById(requestedUserId) : null;

  const effectiveRole: AuthRole = targetDbUser
    ? (targetDbUser.role as AuthRole)
    : role;
  const defaults = ORG_BY_ROLE[effectiveRole] ?? ORG_BY_ROLE.citizen;
  const organisation = targetDbUser?.organisation_name
    ? targetDbUser.organisation_name
    : typeof payload.organisation === "string" && payload.organisation.trim().length >= 3
      ? payload.organisation.trim().slice(0, 120)
      : defaults.organisation;
  const userId = targetDbUser ? targetDbUser.id : defaults.userId;
  const userName = targetDbUser ? targetDbUser.full_name : defaults.name;
  const orgId = targetDbUser ? targetDbUser.org_id : defaults.orgId;

  const token = createSessionToken({
    userId,
    role: effectiveRole,
    orgId,
    organisation,
    assignedWard: targetDbUser?.assigned_ward ?? null,
    name: userName,
  });
  const parsed = verifySessionToken(token);
  if (parsed) {
    createSessionRecord({
      nonce: parsed.nonce,
      userId,
      role: effectiveRole,
      orgId,
      expiresAt: parsed.exp,
    });
  }

  recordAuditLog({
    actor: userName,
    role: effectiveRole,
    action: "demo_session_login",
    details: organisation,
  });

  const response = NextResponse.json({
    session: { userId, role: effectiveRole, orgId, organisation, name: userName },
  });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  if (role === "citizen") {
    response.cookies.set(CITIZEN_COOKIE, signCitizenId(userId), {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}
