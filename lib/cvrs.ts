import type { Category, Complaint } from "./types";

export interface CvrsMetrics {
  score: number | null; // 0..100, or null if sample size insufficient (n < 5)
  sampleSize: number;
  sufficientSample: boolean;
  verifiedRate: number;
  disputeRate: number;
  reopenRate: number;
  evidenceAdequacyRate: number;
  avgVerificationHours: number | null;
  awaitingResponseCount: number;
  formulaDescription: string;
}

export interface PublicDashboardStats {
  total: number;
  pending: number;
  inProgress: number;
  authorityMarkedResolved: number;
  citizenVerified: number;
  awaitingVerification: number;
  disputed: number;
  reopened: number;
  overdue: number;
  avgResolutionHours: number | null;
  byCategory: Array<{ category: Category; count: number }>;
  byWard: Array<{ ward: string; count: number }>;
  cvrs: CvrsMetrics;
  byOrganisation: Array<{
    organisation: string;
    sampleSize: number;
    sufficientSample: boolean;
    cvrsScore: number | null;
    verifiedCount: number;
    disputedCount: number;
  }>;
  disclaimer: string;
}

/**
 * Computes Citizen-Verified Resolution Score (CVRS) transparently:
 * - Only evaluates complaints that have reached a resolution claim (awaiting_verification, resolved, disputed, under_review, reopened after dispute).
 * - Never counts missing citizen responses ("awaiting_verification") as approvals.
 * - Requires sampleSize >= 5 before publishing a numeric CVRS score.
 */
export function computeCvrs(complaints: Complaint[]): CvrsMetrics {
  const responded = complaints.filter(
    (c) =>
      c.citizen_verification_status === "verified" ||
      c.citizen_verification_status === "disputed" ||
      c.citizen_verification_status === "partially_resolved" ||
      c.citizen_verification_status === "evidence_mismatch",
  );
  const awaitingResponseCount = complaints.filter(
    (c) => c.status === "awaiting_verification",
  ).length;

  const n = responded.length;
  const sufficientSample = n >= 5;

  if (n === 0) {
    return {
      score: null,
      sampleSize: 0,
      sufficientSample: false,
      verifiedRate: 0,
      disputeRate: 0,
      reopenRate: 0,
      evidenceAdequacyRate: 0,
      avgVerificationHours: null,
      awaitingResponseCount,
      formulaDescription:
        "CVRS = 100 * (0.50 * VerifiedRate + 0.25 * EvidenceAdequacyRate + 0.25 * (1 - DisputeOrReopenRate)), computed only over citizen-responded resolutions with n >= 5.",
    };
  }

  const verifiedCount = responded.filter(
    (c) => c.citizen_verification_status === "verified",
  ).length;
  const disputedCount = responded.filter(
    (c) =>
      c.citizen_verification_status === "disputed" ||
      c.citizen_verification_status === "evidence_mismatch",
  ).length;
  const reopenedCount = responded.filter(
    (c) => c.status === "reopened" || c.citizen_verification_status === "partially_resolved",
  ).length;
  const withEvidenceCount = responded.filter(
    (c) => c.authority_photos.length > 0 && Boolean(c.resolution_note),
  ).length;

  const verifiedRate = verifiedCount / n;
  const disputeRate = disputedCount / n;
  const reopenRate = reopenedCount / n;
  const evidenceAdequacyRate = withEvidenceCount / n;

  const verifyHoursList = responded
    .filter((c) => c.authority_resolved_at && c.citizen_verified_at)
    .map(
      (c) =>
        (new Date(c.citizen_verified_at!).getTime() -
          new Date(c.authority_resolved_at!).getTime()) /
        3_600_000,
    )
    .filter((h) => h >= 0);

  const avgVerificationHours =
    verifyHoursList.length > 0
      ? Math.round(
          (verifyHoursList.reduce((a, b) => a + b, 0) / verifyHoursList.length) * 10,
        ) / 10
      : null;

  const rawScore =
    100 *
    (0.5 * verifiedRate +
      0.25 * evidenceAdequacyRate +
      0.25 * Math.max(0, 1 - (disputeRate + reopenRate)));

  return {
    score: sufficientSample ? Math.round(rawScore * 10) / 10 : null,
    sampleSize: n,
    sufficientSample,
    verifiedRate: Math.round(verifiedRate * 1000) / 10,
    disputeRate: Math.round(disputeRate * 1000) / 10,
    reopenRate: Math.round(reopenRate * 1000) / 10,
    evidenceAdequacyRate: Math.round(evidenceAdequacyRate * 1000) / 10,
    avgVerificationHours,
    awaitingResponseCount,
    formulaDescription:
      "CVRS = 100 * (0.50 * VerifiedRate + 0.25 * EvidenceAdequacyRate + 0.25 * (1 - DisputeOrReopenRate)), computed only over citizen-responded resolutions with n >= 5.",
  };
}

export function buildPublicStats(complaints: Complaint[], nowMs = Date.now()): PublicDashboardStats {
  const total = complaints.length;
  const pending = complaints.filter(
    (c) => c.status === "pending" || c.status === "assigned",
  ).length;
  const inProgress = complaints.filter((c) => c.status === "in_progress").length;
  const awaitingVerification = complaints.filter(
    (c) => c.status === "awaiting_verification",
  ).length;
  const citizenVerified = complaints.filter((c) => c.status === "resolved").length;
  const authorityMarkedResolved = awaitingVerification + citizenVerified;
  const disputed = complaints.filter(
    (c) => c.status === "disputed" || c.status === "under_review",
  ).length;
  const reopened = complaints.filter((c) => c.status === "reopened").length;

  const overdue = complaints.filter((c) => {
    const open =
      c.status === "pending" ||
      c.status === "assigned" ||
      c.status === "in_progress" ||
      c.status === "reopened" ||
      c.status === "disputed";
    if (!open || !c.deadline_at) return false;
    return nowMs > new Date(c.deadline_at).getTime();
  }).length;

  const resolutionHours = complaints
    .filter((c) => c.authority_resolved_at)
    .map(
      (c) =>
        (new Date(c.authority_resolved_at!).getTime() - new Date(c.created_at).getTime()) /
        3_600_000,
    )
    .filter((h) => h >= 0);
  const avgResolutionHours =
    resolutionHours.length > 0
      ? Math.round(
          (resolutionHours.reduce((a, b) => a + b, 0) / resolutionHours.length) * 10,
        ) / 10
      : null;

  const catMap = new Map<Category, number>();
  const wardMap = new Map<string, number>();
  const orgMap = new Map<string, Complaint[]>();

  for (const c of complaints) {
    catMap.set(c.category, (catMap.get(c.category) ?? 0) + 1);
    const ward = c.ward || c.location.split(",")[0]?.trim() || "Unspecified";
    wardMap.set(ward, (wardMap.get(ward) ?? 0) + 1);
    if (c.assigned_org) {
      const list = orgMap.get(c.assigned_org) ?? [];
      list.push(c);
      orgMap.set(c.assigned_org, list);
    }
  }

  const byOrganisation = Array.from(orgMap.entries()).map(([organisation, list]) => {
    const cvrs = computeCvrs(list);
    return {
      organisation,
      sampleSize: cvrs.sampleSize,
      sufficientSample: cvrs.sufficientSample,
      cvrsScore: cvrs.score,
      verifiedCount: list.filter((c) => c.citizen_verification_status === "verified").length,
      disputedCount: list.filter(
        (c) =>
          c.citizen_verification_status === "disputed" ||
          c.citizen_verification_status === "evidence_mismatch",
      ).length,
    };
  });

  return {
    total,
    pending,
    inProgress,
    authorityMarkedResolved,
    citizenVerified,
    awaitingVerification,
    disputed,
    reopened,
    overdue,
    avgResolutionHours,
    byCategory: Array.from(catMap.entries()).map(([category, count]) => ({ category, count })),
    byWard: Array.from(wardMap.entries())
      .map(([ward, count]) => ({ ward, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    cvrs: computeCvrs(complaints),
    byOrganisation,
    disclaimer:
      "Public transparency metrics are computed solely from local demo database records. Citizen IDs, private photos, and exact residential addresses are excluded.",
  };
}
