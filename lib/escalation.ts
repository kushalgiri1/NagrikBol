import {
  addNotification,
  createEscalationIfMissing,
  listComplaints,
  listEscalations,
  recordAuditLog,
} from "./db";

export interface EscalationRunResult {
  checked: number;
  newlyEscalated: number;
  escalations: ReturnType<typeof listEscalations>;
}

/**
 * Evaluates SLA deadlines for open complaints and creates idempotent escalation records.
 * Repeated runs will never create duplicate escalation events for the same (complaint_id, level).
 */
export function runEscalationCheck(nowMs = Date.now()): EscalationRunResult {
  const complaints = listComplaints();
  let newlyEscalated = 0;

  for (const c of complaints) {
    const isOpen =
      c.status === "pending" ||
      c.status === "assigned" ||
      c.status === "in_progress" ||
      c.status === "reopened" ||
      c.status === "disputed";
    if (!isOpen || !c.deadline_at) continue;

    const deadlineMs = new Date(c.deadline_at).getTime();
    if (Number.isNaN(deadlineMs) || nowMs <= deadlineMs) continue;

    const overdueHours = Math.round(((nowMs - deadlineMs) / 3_600_000) * 10) / 10;

    // Level 1: Past SLA deadline -> escalate to Supervisor
    const createdL1 = createEscalationIfMissing({
      complaintId: c.id,
      level: 1,
      escalatedTo: "Ward Supervisor",
      reason: `Complaint ${c.id} passed SLA deadline by ${overdueHours}h.`,
    });
    if (createdL1) {
      newlyEscalated += 1;
      addNotification({
        recipientId: "supervisor",
        complaintId: c.id,
        eventType: "complaint_escalated",
        message: `Escalation L1: ${c.id} (${c.category}) is overdue by ${overdueHours}h.`,
      });
      recordAuditLog({
        actor: "Escalation Engine",
        role: "system",
        action: "escalation_level_1",
        targetId: c.id,
        details: `Overdue by ${overdueHours}h`,
      });
    }

    // Level 2: >48h overdue -> escalate to Accountability Review
    if (overdueHours >= 48) {
      const createdL2 = createEscalationIfMissing({
        complaintId: c.id,
        level: 2,
        escalatedTo: "Accountability Review Board",
        reason: `Complaint ${c.id} remains unresolved ${overdueHours}h past SLA deadline.`,
      });
      if (createdL2) {
        newlyEscalated += 1;
        addNotification({
          recipientId: "admin",
          complaintId: c.id,
          eventType: "complaint_escalated",
          message: `Escalation L2: ${c.id} entered accountability review (${overdueHours}h overdue).`,
        });
        recordAuditLog({
          actor: "Escalation Engine",
          role: "system",
          action: "escalation_level_2",
          targetId: c.id,
          details: `Overdue by ${overdueHours}h`,
        });
      }
    }
  }

  return {
    checked: complaints.length,
    newlyEscalated,
    escalations: listEscalations(),
  };
}
