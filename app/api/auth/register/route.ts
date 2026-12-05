import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  checkRateLimit,
  createEmailVerificationToken,
  createSessionRecord,
  createUserRecord,
  getUserByEmail,
  reassignCitizenComplaints,
  recordAuditLog,
} from "@/lib/db";
import { dispatchEmailEvent } from "@/lib/email";
import {
  CITIZEN_COOKIE,
  createSessionToken,
  hashPassword,
  isHttpsRequest,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  signCitizenId,
  verifyCitizenToken,
  verifySameOrigin,
  verifySessionToken,
} from "@/lib/security";
import { LANGUAGES } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`register:${clientIp}`, 10, 300_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const payload = (body ?? {}) as Record<string, unknown>;
  // Never allow public citizen registration to elevate role or attach to an authority org
  if (payload.role !== undefined && payload.role !== "citizen") {
    return NextResponse.json(
      { error: "Authority accounts can only be created by an administrator." },
      { status: 403 },
    );
  }

  const fullName = typeof payload.fullName === "string" ? payload.fullName.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const mobile = typeof payload.mobile === "string" ? payload.mobile.trim() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  const confirmPassword =
    typeof payload.confirmPassword === "string" ? payload.confirmPassword : "";
  const preferredLanguage = LANGUAGES.includes(payload.preferredLanguage as (typeof LANGUAGES)[number])
    ? (payload.preferredLanguage as string)
    : "en";

  if (fullName.length < 2 || fullName.length > 100) {
    return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (!/^[+\d\s-]{8,16}$/.test(mobile)) {
    return NextResponse.json({ error: "Please enter a valid mobile number." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 },
    );
  }
  if (password !== confirmPassword) {
    return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
  }

  const existing = getUserByEmail(email);
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 },
    );
  }

  const user = createUserRecord({
    id: `cit-${crypto.randomUUID()}`,
    fullName,
    email,
    mobile,
    passwordHash: hashPassword(password),
    role: "citizen",
    orgId: null,
    organisationName: "Personal Device (Citizen)",
    preferredLanguage,
    emailVerified: false,
  });

  // Preserve any complaints submitted anonymously from this browser before registration
  const cookieStore = await cookies();
  const anonCitizenId = verifyCitizenToken(cookieStore.get(CITIZEN_COOKIE)?.value);
  if (anonCitizenId && anonCitizenId !== user.id) {
    reassignCitizenComplaints(anonCitizenId, user.id);
  }

  const verifyToken = createEmailVerificationToken(user.id);
  const emailDelivery = await dispatchEmailEvent({
    eventKey: `verify:${user.id}`,
    complaintId: "ACCOUNT",
    recipientEmail: user.email,
    eventType: "citizen_registration_verification",
    subject: "[NagrikBol] Verify your email address",
    bodyText: `Welcome to NagrikBol, ${user.full_name}.\n\nVerify your email using this token: ${verifyToken}\nOr open /api/auth/verify-email?token=${verifyToken}`,
  });

  const token = createSessionToken({
    userId: user.id,
    email: user.email,
    role: "citizen",
    orgId: null,
    organisation: "Personal Device (Citizen)",
    name: user.full_name,
  });
  const parsed = verifySessionToken(token);
  if (parsed) {
    createSessionRecord({
      nonce: parsed.nonce,
      userId: user.id,
      role: "citizen",
      orgId: null,
      expiresAt: parsed.exp,
    });
  }

  recordAuditLog({
    actor: user.full_name,
    role: "citizen",
    action: "citizen_registered",
    targetId: user.id,
    details: user.email,
  });

  const response = NextResponse.json(
    {
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        role: "citizen",
        emailVerified: false,
      },
      emailDelivery,
    },
    { status: 201 },
  );
  const secure = isHttpsRequest(request);
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  response.cookies.set(CITIZEN_COOKIE, signCitizenId(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
