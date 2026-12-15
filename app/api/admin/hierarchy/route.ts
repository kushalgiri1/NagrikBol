import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  createDepartment,
  createOrganisation,
  createUserRecord,
  createWard,
  isSessionActive,
  listAuthorityStaff,
  listDepartments,
  listOrganisations,
  listWards,
  recordAuditLog,
} from "@/lib/db";
import {
  canManagePolicy,
  hashPassword,
  resolveAuthoritySessionFromCookies,
  verifySameOrigin,
} from "@/lib/security";
import { CATEGORIES, type Category } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  return NextResponse.json({
    organisations: listOrganisations(),
    departments: listDepartments(),
    wards: listWards(),
    staff: listAuthorityStaff(),
  });
}

export async function POST(request: NextRequest) {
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
      { error: "Forbidden: only Municipal Administrators can manage authorities, wards, and NGOs." },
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
  const kind = typeof p.kind === "string" ? p.kind : "";

  if (kind === "organisation") {
    const name = typeof p.name === "string" ? p.name.trim().slice(0, 120) : "";
    const type =
      p.type === "ngo" || p.type === "municipal" || p.type === "supervisor"
        ? p.type
        : null;
    if (name.length < 3 || !type) {
      return NextResponse.json(
        { error: "Organisation name (min 3 chars) and type (municipal/ngo/supervisor) are required." },
        { status: 400 },
      );
    }
    const created = createOrganisation({ name, type });
    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: `create_organisation_${type}`,
      targetId: created.id,
      details: created.name,
    });
    return NextResponse.json({ created }, { status: 201 });
  }

  if (kind === "ward") {
    const name = typeof p.name === "string" ? p.name.trim().slice(0, 80) : "";
    const zone = typeof p.zone === "string" ? p.zone.trim().slice(0, 80) : "Maharashtra Zone";
    if (name.length < 2) {
      return NextResponse.json({ error: "Ward or local area name is required." }, { status: 400 });
    }
    const created = createWard({ name, zone });
    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: "create_ward",
      targetId: created.id,
      details: `${created.name} (${created.zone})`,
    });
    return NextResponse.json({ created }, { status: 201 });
  }

  if (kind === "department") {
    const name = typeof p.name === "string" ? p.name.trim().slice(0, 100) : "";
    const category = CATEGORIES.includes(p.category as Category)
      ? (p.category as Category)
      : "other";
    const orgId = typeof p.org_id === "string" && p.org_id.trim() ? p.org_id.trim() : "ORG-MUNI-PUNE";
    const supervisorName =
      typeof p.supervisor_name === "string" ? p.supervisor_name.trim().slice(0, 80) : null;
    if (name.length < 3) {
      return NextResponse.json({ error: "Department name is required." }, { status: 400 });
    }
    const created = createDepartment({ name, category, orgId, supervisorName });
    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: "create_department",
      targetId: created.id,
      details: created.name,
    });
    return NextResponse.json({ created }, { status: 201 });
  }

  if (kind === "staff") {
    const fullName = typeof p.full_name === "string" ? p.full_name.trim().slice(0, 100) : "";
    const email = typeof p.email === "string" ? p.email.trim().toLowerCase() : "";
    const role =
      p.role === "officer" || p.role === "supervisor" || p.role === "ngo" || p.role === "org_admin"
        ? p.role
        : "officer";
    const orgId = typeof p.org_id === "string" && p.org_id.trim() ? p.org_id.trim() : "ORG-MUNI-PUNE";
    const orgName =
      typeof p.organisation_name === "string" && p.organisation_name.trim()
        ? p.organisation_name.trim()
        : "Municipal Works";
    const assignedWard =
      typeof p.assigned_ward === "string" ? p.assigned_ward.trim().slice(0, 80) : null;
    const designation =
      typeof p.designation === "string" ? p.designation.trim().slice(0, 80) : "Field Officer";

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Valid staff name and email address are required." },
        { status: 400 },
      );
    }

    const tempPassword = crypto.randomBytes(12).toString("base64url");
    const created = createUserRecord({
      fullName,
      email,
      passwordHash: hashPassword(tempPassword),
      role,
      orgId,
      organisationName: orgName,
      designation,
      assignedWard,
      emailVerified: true,
    });

    recordAuditLog({
      actor: session.name,
      role: session.role,
      action: "create_authority_staff",
      targetId: created.id,
      details: `${created.full_name} (${created.role}) · ${assignedWard || "All Wards"}`,
    });

    return NextResponse.json(
      {
        created: {
          id: created.id,
          full_name: created.full_name,
          email: created.email,
          role: created.role,
          assigned_ward: created.assigned_ward,
        },
      },
      { status: 201 },
    );
  }

  return NextResponse.json({ error: "Unsupported hierarchy action." }, { status: 400 });
}
