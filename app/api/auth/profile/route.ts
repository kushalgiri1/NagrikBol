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
        role: session.role,
        organisation: session.organisation,
        emailVerified: false,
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
  const fullName = typeof payload.fullName === "string" ? payload.fullName.trim() : undefined;
  const mobile = typeof payload.mobile === "string" ? payload.mobile.trim() : undefined;
  const preferredLanguage = LANGUAGES.includes(payload.preferredLanguage as (typeof LANGUAGES)[number])
    ? (payload.preferredLanguage as string)
    : undefined;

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
