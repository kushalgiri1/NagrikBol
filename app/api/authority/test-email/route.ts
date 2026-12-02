import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSessionActive, recordAuditLog } from "@/lib/db";
import { dispatchEmailEvent, getEmailDiagnostics } from "@/lib/email";
import { isAdminRole, SESSION_COOKIE, verifySameOrigin, verifySessionToken } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const to =
    typeof (body as { to?: unknown })?.to === "string"
      ? (body as { to: string }).to.trim()
      : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return NextResponse.json({ error: "Valid recipient email address is required." }, { status: 400 });
  }

  const diag = getEmailDiagnostics();
  const result = await dispatchEmailEvent({
    eventKey: `admin-test:${Date.now()}`,
    complaintId: "ADMIN-TEST",
    recipientEmail: to,
    eventType: "admin_test_email",
    subject: "[NagrikBol] Email Delivery Diagnostic Test",
    bodyText: `This is an administrator test email from NagrikBol.\nProvider: ${diag.provider}\nTriggered by: ${session.name}`,
  });

  recordAuditLog({
    actor: session.name,
    role: session.role,
    action: "admin_test_email",
    details: `${to} -> ${result.status}${result.error ? ` (${result.error})` : ""}`,
  });

  return NextResponse.json({ diagnostics: diag, result });
}
