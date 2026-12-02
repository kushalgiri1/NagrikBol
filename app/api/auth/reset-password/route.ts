import { NextResponse } from "next/server";
import {
  checkRateLimit,
  consumePasswordResetToken,
  recordAuditLog,
  updateUserPassword,
} from "@/lib/db";
import { hashPassword, verifySameOrigin } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`reset:${clientIp}`, 10, 300_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const payload = (body ?? {}) as { token?: unknown; password?: unknown; confirmPassword?: unknown };
  const token = typeof payload.token === "string" ? payload.token.trim() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  const confirmPassword = typeof payload.confirmPassword === "string" ? payload.confirmPassword : "";

  if (token.length < 16) {
    return NextResponse.json({ error: "Invalid or expired reset token." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }
  if (password !== confirmPassword) {
    return NextResponse.json({ error: "Passwords do not match." }, { status: 400 });
  }

  const userId = consumePasswordResetToken(token);
  if (!userId) {
    return NextResponse.json({ error: "Invalid or expired reset token." }, { status: 400 });
  }

  updateUserPassword(userId, hashPassword(password));
  recordAuditLog({
    actor: userId,
    role: "citizen",
    action: "password_reset_completed",
    targetId: userId,
  });

  return NextResponse.json({ reset: true });
}
