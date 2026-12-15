import {
  escalateComplaint,
  getPolicyConfig,
  listComplaints,
  listEscalationsFull,
} from "./db";
import type { EscalationRecord } from "./types";

export interface EscalationRunResult {
  checked: number;
  newlyEscalated: number;
  escalations: EscalationRecord[];
}

/**
 * Evaluates unacknowledged response windows and SLA deadlines for open complaints
 * and creates idempotent escalation records while preserving history.
 */
export function runEscalationCheck(nowMs = Date.now()): EscalationRunResult {
  const complaints = listComplaints();
  const config = getPolicyConfig();
  let newlyEscalated = 0;

  for (const c of complaints) {
    const isOpen =
      c.status === "pending" ||
      c.status === "assigned" ||
      c.status === "in_progress" ||
      c.status === "reopened" ||
      c.status === "disputed" ||
      c.status === "under_review";
    if (!isOpen) continue;

    // 1. Check unacknowledged complaint past ward_response_hours
    if (!c.acknowledged_at && c.status === "pending") {
      const createdMs = new Date(c.created_at).getTime();
      const hoursWaiting = (nowMs - createdMs) / 3_600_000;
      if (hoursWaiting >= config.ward_response_hours && (c.escalation_level ?? 0) < 1) {
        const res = escalateComplaint({
          complaintId: c.id,
          targetLevel: 1,
          escalatedTo: "Level 3 · Department Supervisor",
          reason: `Unacknowledged for ${Math.round(hoursWaiting)}h (response window: ${config.ward_response_hours}h).`,
          triggerType: "unacknowledged",
          requestedBy: "Escalation Engine",
          requestedByRole: "system",
          nextActionRequired: "Supervisor to review & assign department/team",
          deadlineHours: config.supervisor_response_hours,
        });
        if (res.escalated) newlyEscalated += 1;
      }
    }

    // 2. Check SLA deadline missed
    if (!c.deadline_at) continue;
    const deadlineMs = new Date(c.deadline_at).getTime();
    if (Number.isNaN(deadlineMs) || nowMs <= deadlineMs) continue;

    const overdueHours = Math.round(((nowMs - deadlineMs) / 3_600_000) * 10) / 10;

    // Level 1: Past SLA deadline -> escalate to Department Supervisor
    if ((c.escalation_level ?? 0) < 1) {
      const resL1 = escalateComplaint({
        complaintId: c.id,
        targetLevel: 1,
        escalatedTo: "Level 3 · Department Supervisor",
        reason: `Complaint ${c.id} passed deadline by ${overdueHours}h.`,
        triggerType: "sla_missed",
        requestedBy: "Escalation Engine",
        requestedByRole: "system",
        nextActionRequired: "Supervisor intervention & deadline revision required",
        deadlineHours: config.supervisor_response_hours,
      });
      if (resL1.escalated) newlyEscalated += 1;
    }

    // Level 2: > supervisor_response_hours overdue -> escalate to Municipal Administrator
    if (overdueHours >= config.supervisor_response_hours && (c.escalation_level ?? 0) < 2) {
      const resL2 = escalateComplaint({
        complaintId: c.id,
        targetLevel: 2,
        escalatedTo: "Level 4 · Municipal Administrator",
        reason: `Complaint ${c.id} remains unresolved ${overdueHours}h past deadline.`,
        triggerType: "sla_missed",
        requestedBy: "Escalation Engine",
        requestedByRole: "system",
        nextActionRequired: "Municipal Administrator reassignment or urgent intervention required",
        deadlineHours: 24,
      });
      if (resL2.escalated) newlyEscalated += 1;
    }
  }

  return {
    checked: complaints.length,
    newlyEscalated,
    escalations: listEscalationsFull(),
  };
}
