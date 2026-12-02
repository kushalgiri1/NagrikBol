import { getDb, listEmailDeliveries } from "./db";
import { CATEGORY_LABELS, STATUS_LABELS } from "./labels";
import { CATEGORY_SLA } from "./sla";
import type { Complaint } from "./types";

export interface EmailConfigDiagnostics {
  configured: boolean;
  provider: "resend" | "none";
  senderVerified: boolean;
  senderAddress: string | null;
  missingRequirements: string[];
}

export function getEmailDiagnostics(): EmailConfigDiagnostics {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const sender = process.env.EMAIL_FROM?.trim() || null;
  const missing: string[] = [];

  if (!resendKey) missing.push("RESEND_API_KEY");
  if (!sender) missing.push("EMAIL_FROM");

  if (resendKey && sender) {
    return {
      configured: true,
      provider: "resend",
      senderVerified: true,
      senderAddress: sender,
      missingRequirements: [],
    };
  }

  return {
    configured: false,
    provider: "none",
    senderVerified: false,
    senderAddress: sender,
    missingRequirements: missing,
  };
}

export async function dispatchEmailEvent(input: {
  eventKey: string;
  complaintId: string;
  recipientEmail: string;
  eventType: string;
  subject: string;
  bodyText: string;
}): Promise<{ status: "queued" | "sent" | "failed"; error: string | null; deduplicated?: boolean }> {
  const db = getDb();
  const existing = db
    .prepare("SELECT status, last_error FROM email_deliveries WHERE event_key = ?")
    .get(input.eventKey) as { status: string; last_error: string | null } | undefined;

  // Never send duplicate emails for an already-sent event
  if (existing && existing.status === "sent") {
    return { status: "sent", error: null, deduplicated: true };
  }

  const now = new Date().toISOString();
  const diag = getEmailDiagnostics();

  if (!existing) {
    db.prepare(
      `INSERT INTO email_deliveries
        (event_key, complaint_id, recipient_email, event_type, subject, body_text, status, provider, attempts, last_error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, 0, NULL, ?, ?)`,
    ).run(
      input.eventKey,
      input.complaintId,
      input.recipientEmail,
      input.eventType,
      input.subject,
      input.bodyText,
      diag.provider,
      now,
      now,
    );
  }

  if (!diag.configured) {
    const errMsg = `Email provider not configured: missing ${diag.missingRequirements.join(", ")}.`;
    console.warn(`[nagrikbol:email] ${errMsg} (event=${input.eventType}, id=${input.complaintId})`);
    db.prepare(
      "UPDATE email_deliveries SET status = 'failed', provider = 'none', attempts = attempts + 1, last_error = ?, updated_at = ? WHERE event_key = ?",
    ).run(errMsg, new Date().toISOString(), input.eventKey);
    return { status: "failed", error: errMsg };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: diag.senderAddress,
        to: [input.recipientEmail],
        subject: input.subject,
        text: input.bodyText,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => `HTTP ${response.status}`);
      const safeError = `Provider HTTP ${response.status}: ${errText.slice(0, 180)}`;
      console.error(`[nagrikbol:email] Delivery failed: ${safeError}`);
      db.prepare(
        "UPDATE email_deliveries SET status = 'failed', attempts = attempts + 1, last_error = ?, updated_at = ? WHERE event_key = ?",
      ).run(safeError, new Date().toISOString(), input.eventKey);
      return { status: "failed", error: safeError };
    }

    db.prepare(
      "UPDATE email_deliveries SET status = 'sent', attempts = attempts + 1, last_error = NULL, updated_at = ? WHERE event_key = ?",
    ).run(new Date().toISOString(), input.eventKey);
    return { status: "sent", error: null };
  } catch (err) {
    const safeError = err instanceof Error ? err.message : "Network error sending email";
    console.error(`[nagrikbol:email] Exception: ${safeError}`);
    db.prepare(
      "UPDATE email_deliveries SET status = 'failed', attempts = attempts + 1, last_error = ?, updated_at = ? WHERE event_key = ?",
    ).run(safeError, new Date().toISOString(), input.eventKey);
    return { status: "failed", error: safeError };
  }
}

export async function sendComplaintLifecycleEmail(
  complaint: Complaint,
  eventType:
    | "complaint_submitted"
    | "status_updated"
    | "citizen_verification_requested"
    | "citizen_disputed"
    | "complaint_escalated"
    | "complaint_verified",
) {
  if (!complaint.citizen_email) return null;
  const sla = CATEGORY_SLA[complaint.category];
  const subject = `[NagrikBol] ${complaint.id} — ${STATUS_LABELS[complaint.status]}`;
  const bodyText = [
    `Complaint ID: ${complaint.id}`,
    `Category: ${CATEGORY_LABELS.en[complaint.category]}`,
    `Area: ${complaint.location}`,
    `Current Status: ${STATUS_LABELS[complaint.status]}`,
    `Target Resolution Window: ${sla.daysLabel.en} (${sla.department.en})`,
    "",
    "How it is fixed:",
    ...sla.howItIsFixed.en.map((s, i) => `${i + 1}. ${s}`),
    "",
    complaint.resolution_note ? `Authority Note: ${complaint.resolution_note}` : "",
    "Track or verify your complaint in NagrikBol.",
  ]
    .filter(Boolean)
    .join("\n");

  return dispatchEmailEvent({
    eventKey: `${complaint.id}:${eventType}:${complaint.updated_at}`,
    complaintId: complaint.id,
    recipientEmail: complaint.citizen_email,
    eventType,
    subject,
    bodyText,
  });
}

export function getRecentEmailDeliveries(complaintId?: string) {
  return listEmailDeliveries(complaintId);
}
