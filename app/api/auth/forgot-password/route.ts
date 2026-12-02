import { NextResponse } from "next/server";
import {
  checkRateLimit,
  createPasswordResetToken,
  getUserByEmail,
  recordAuditLog,
} from "@/lib/db";
import { dispatchEmailEvent } from "@/lib/email";
import { verifySameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`forgot:${clientIp}`, 5, 300_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many password reset requests. Please try again later." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email =
    typeof (body as { email?: unknown })?.email === "string"
      ? (body as { email: string }).email.trim().toLowerCase()
      : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const user = getUserByEmail(email);
  let emailDelivery = null;

  // Never reveal whether the account exists in the response message
  if (user && user.role === "citizen") {
    const rawToken = createPasswordResetToken(user.id);
    emailDelivery = await dispatchEmailEvent({
      eventKey: `reset:${user.id}:${Math.floor(Date.now() / 60000)}`,
      complaintId: "ACCOUNT",
      recipientEmail: user.email,
      eventType: "password_reset",
      subject: "[NagrikBol] Password reset request",
      bodyText: `Use this token to reset your password (expires in 30 minutes):\n\n${rawToken}\n\nOpen /forgot-password?token=${rawToken}`,
    });
    recordAuditLog({
      actor: user.email,
      role: "citizen",
      action: "password_reset_requested",
      targetId: user.id,
    });
  }

  return NextResponse.json({
    message:
      "If a citizen account exists for this email, a password reset link has been queued.",
    emailDeliveryStatus: emailDelivery?.status ?? null,
    emailDeliveryError: emailDelivery?.error ?? null,
  });
}
