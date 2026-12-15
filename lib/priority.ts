import { haversineMeters } from "./duplicates";
import type { Category, Complaint, PolicyConfig, PriorityLevel, Urgency } from "./types";

export const DEFAULT_POLICY_CONFIG: PolicyConfig = {
  normal_max: 4,
  medium_max: 9,
  high_max: 19,
  cluster_radius_meters: 100,
  cluster_window_days: 7,
  ward_response_hours: 24,
  supervisor_response_hours: 48,
  updated_by: null,
  updated_at: new Date().toISOString(),
};

const SAFETY_RISK_PATTERN =
  /\b(wire|electric|shock|live\s*cable|manhole|collapse|accident|school|hospital|fire|spark|open\s*drain|fallen\s*pole)\b|अपघात|धोका|विजेची\s*तार|करंट|खतरा|दुर्घटना|बिजली\s*तार/i;

export function detectSafetyRisk(description: string, explicitFlag?: boolean): boolean {
  if (explicitFlag) return true;
  return SAFETY_RISK_PATTERN.test(description);
}

export function priorityLevelToScore(level: PriorityLevel): number {
  switch (level) {
    case "Critical":
      return 10;
    case "Urgent":
      return 8;
    case "High":
      return 6;
    case "Medium":
      return 4;
    case "Normal":
    default:
      return 2;
  }
}

export function calculateSmartPriority(params: {
  uniqueCitizenCount: number;
  category: Category;
  urgency: Urgency;
  description: string;
  safetyRisk?: boolean;
  createdAt?: string;
  deadlineAt?: string | null;
  escalatedAt?: string | null;
  config?: PolicyConfig;
}): { level: PriorityLevel; score: number; reasons: string[]; safetyRisk: boolean } {
  const cfg = params.config ?? DEFAULT_POLICY_CONFIG;
  const count = Math.max(1, params.uniqueCitizenCount);
  const safetyRisk = detectSafetyRisk(params.description, params.safetyRisk);
  const reasons: string[] = [];

  // 1. Threshold-based level from unique citizen reports
  let level: PriorityLevel = "Normal";
  if (count > cfg.high_max) {
    level = "Critical";
    reasons.push(`${count} unique citizens reported (>= ${cfg.high_max + 1})`);
  } else if (count > cfg.medium_max) {
    level = "High";
    reasons.push(`${count} unique citizens reported (${cfg.medium_max + 1}–${cfg.high_max})`);
  } else if (count > cfg.normal_max) {
    level = "Medium";
    reasons.push(`${count} unique citizens reported (${cfg.normal_max + 1}–${cfg.medium_max})`);
  } else {
    reasons.push(`${count} unique report${count === 1 ? "" : "s"}`);
  }

  // 2. Safety risk rule: dangerous issues require Urgent attention even with 1 report
  if (safetyRisk) {
    if (level === "Normal" || level === "Medium" || level === "High") {
      level = "Urgent";
    }
    reasons.push("Safety hazard detected");
  }

  // 3. Urgency + category + overdue / escalation adjustments
  if (params.urgency === "high" && level === "Normal") {
    level = "Medium";
    reasons.push("Marked urgent by citizen");
  }

  if (params.category === "water" && params.urgency === "high" && level === "Medium") {
    level = "High";
    reasons.push("Critical utility (water supply)");
  }

  if (params.deadlineAt) {
    const deadlineMs = new Date(params.deadlineAt).getTime();
    if (!Number.isNaN(deadlineMs) && Date.now() > deadlineMs) {
      if (level === "Normal") level = "Medium";
      else if (level === "Medium") level = "High";
      reasons.push("Past SLA deadline");
    }
  }

  if (params.escalatedAt) {
    if (level === "Normal") level = "Medium";
    else if (level === "Medium") level = "High";
    reasons.push("Escalated to higher authority");
  }

  const baseScore = priorityLevelToScore(level);
  const countBonus = Math.min(2, Math.floor(count / 10));
  const score = Math.min(10, baseScore + (level === "Critical" ? 0 : countBonus));

  return { level, score, reasons, safetyRisk };
}

function normalizeLocation(loc: string): string {
  return loc
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Finds an existing root complaint within the configured geo radius (default 100m)
 * or strong location+category match within the rolling time window (default 7 days).
 */
export function findClusterRoot(
  target: {
    category: Category;
    location: string;
    lat?: number | null;
    lng?: number | null;
    createdAt?: string;
  },
  pool: Complaint[],
  config: PolicyConfig = DEFAULT_POLICY_CONFIG,
): Complaint | null {
  const targetTime = target.createdAt ? new Date(target.createdAt).getTime() : Date.now();
  const windowMs = config.cluster_window_days * 86_400_000;
  const targetLocNorm = normalizeLocation(target.location);

  for (const existing of pool) {
    if (existing.parent_complaint_id) continue; // Only cluster onto root complaints
    if (existing.category !== target.category) continue;
    if (existing.status === "resolved") continue; // Resolved issues start fresh if recurring

    const existingTime = new Date(existing.created_at).getTime();
    if (Math.abs(targetTime - existingTime) > windowMs) continue;

    // Geo-radius match if both have coordinates
    if (
      typeof target.lat === "number" &&
      typeof target.lng === "number" &&
      typeof existing.lat === "number" &&
      typeof existing.lng === "number"
    ) {
      const meters = haversineMeters(target.lat, target.lng, existing.lat, existing.lng);
      if (meters <= config.cluster_radius_meters) {
        return existing;
      }
    }

    // Fallback text-location match when coordinates are absent
    const existingLocNorm = normalizeLocation(existing.location);
    if (targetLocNorm && existingLocNorm && targetLocNorm === existingLocNorm) {
      return existing;
    }
  }

  return null;
}
