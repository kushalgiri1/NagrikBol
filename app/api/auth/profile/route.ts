import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUserById, isSessionActive, updateUserProfile } from "@/lib/db";
import { SESSION_COOKIE, verifySameOrigin, verifySessionToken } from "@/lib/security";
import { LANGUAGES } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const user = getUserById(session.userId);
  if (!user) {
    return NextResponse.json({
      profile: {
        id: session.userId,
        fullName: session.name,
        email: session.email || null,
        mobile: null,
        preferredLanguage: "en",
        role: session.role,
        organisation: session.organisation,
        emailVerified: session.userId.startsWith("demo-"),
        isDemo: session.userId.startsWith("demo-"),
      },
    });
  }
  return NextResponse.json({
    profile: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      mobile: user.mobile,
      preferredLanguage: user.preferred_language,
      role: user.role,
      organisation: user.organisation_name,
      emailVerified: Boolean(user.email_verified),
      createdAt: user.created_at,
    },
  });
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const payload = (body ?? {}) as {
    fullName?: unknown;
    mobile?: unknown;
    preferredLanguage?: unknown;
  };
  let fullName: string | undefined;
  if (payload.fullName !== undefined) {
    if (typeof payload.fullName !== "string") {
      return NextResponse.json({ error: "Full name must be a string." }, { status: 400 });
    }
    const trimmed = payload.fullName.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      return NextResponse.json(
        { error: "Full name must be between 2 and 100 characters." },
        { status: 400 },
      );
    }
    fullName = trimmed;
  }

  let mobile: string | undefined;
  if (payload.mobile !== undefined && payload.mobile !== null && payload.mobile !== "") {
    if (typeof payload.mobile !== "string" || !/^[+\d\s-]{8,16}$/.test(payload.mobile.trim())) {
      return NextResponse.json({ error: "Please enter a valid mobile number." }, { status: 400 });
    }
    mobile = payload.mobile.trim();
  }

  const preferredLanguage = LANGUAGES.includes(payload.preferredLanguage as (typeof LANGUAGES)[number])
    ? (payload.preferredLanguage as string)
    : undefined;

  if (session.userId.startsWith("demo-")) {
    return NextResponse.json(
      { error: "Demo profiles cannot be edited. Register a citizen account to save profile details." },
      { status: 400 },
    );
  }
  const updated = updateUserProfile(session.userId, { fullName, mobile, preferredLanguage });
  if (!updated) {
    return NextResponse.json({ error: "User record not found." }, { status: 404 });
  }
  return NextResponse.json({
    profile: {
      id: updated.id,
      fullName: updated.full_name,
      email: updated.email,
      mobile: updated.mobile,
      preferredLanguage: updated.preferred_language,
      emailVerified: Boolean(updated.email_verified),
    },
  });
}
