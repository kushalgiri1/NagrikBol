import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  consumeEmailVerificationToken,
  createEmailVerificationToken,
  getUserById,
  isSessionActive,
} from "@/lib/db";
import { dispatchEmailEvent } from "@/lib/email";
import { SESSION_COOKIE, verifySameOrigin, verifySessionToken } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") || "";
  if (token.length < 16) {
    return NextResponse.json({ verified: false, error: "Invalid verification token." }, { status: 400 });
  }
  const ok = consumeEmailVerificationToken(token);
  if (!ok) {
    return NextResponse.json(
      { verified: false, error: "Verification token is invalid or expired." },
      { status: 400 },
    );
  }
  return NextResponse.json({ verified: true });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  let body: { token?: unknown; action?: unknown } = {};
  try {
    body = (await request.json()) as { token?: unknown; action?: unknown };
  } catch {
    // Allow empty body for resend
  }

  if (typeof body.token === "string" && body.token.trim().length >= 16) {
    const ok = consumeEmailVerificationToken(body.token.trim());
    if (!ok) {
      return NextResponse.json(
        { verified: false, error: "Verification token is invalid or expired." },
        { status: 400 },
      );
    }
    return NextResponse.json({ verified: true });
  }

  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const user = getUserById(session.userId);
  if (!user) {
    return NextResponse.json({ error: "User record not found." }, { status: 404 });
  }
  if (user.email_verified) {
    return NextResponse.json({ verified: true, alreadyVerified: true });
  }

  const verifyToken = createEmailVerificationToken(user.id);
  const emailDelivery = await dispatchEmailEvent({
    eventKey: `verify:${user.id}:${Math.floor(Date.now() / 60000)}`,
    complaintId: "ACCOUNT",
    recipientEmail: user.email,
    eventType: "citizen_registration_verification",
    subject: "[NagrikBol] Verify your email address",
    bodyText: `Verify your email using this token: ${verifyToken}\nOr open /api/auth/verify-email?token=${verifyToken}`,
  });

  // In prototype/demo mode when SMTP is not configured, return the token so the user can still verify locally
  const demoToken =
    process.env.NAGRIKBOL_DEMO_MODE !== "false" && emailDelivery.status !== "sent"
      ? verifyToken
      : undefined;

  return NextResponse.json({
    sent: emailDelivery.status === "sent",
    emailDelivery,
    demoToken,
  });
}
