import { CATEGORY_LABELS } from "./labels";
import type { Complaint } from "./types";

export interface AccountabilityReport {
  recommendation: "Needs Review" | "Consistent Evidence" | "Awaiting Evidence";
  inconsistencyFlags: string[];
  disagreementSummary: string;
  timestampAudit: string;
  photoComparison: string;
  xPostDraft: string;
  source: "ai" | "rules";
}

function hoursBetween(startIso: string | null, endIso: string | null): number | null {
  if (!startIso || !endIso) return null;
  const a = new Date(startIso).getTime();
  const b = new Date(endIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round(((b - a) / 3_600_000) * 10) / 10;
}

/**
 * Deterministic evidence & accountability analyzer.
 * Never declares any organisation guilty or fraudulent — it only highlights
 * factual discrepancies, recommends "Needs Review", and drafts a neutral X post.
 */
export function analyzeAccountability(complaint: Complaint): AccountabilityReport {
  const flags: string[] = [];

  const hasCitizenInitialPhoto = complaint.photos.length > 0;
  const hasAuthorityPhoto = complaint.authority_photos.length > 0;
  const hasCitizenVerifyPhoto = Boolean(complaint.citizen_verification_photo);

  if (
    (complaint.status === "awaiting_verification" ||
      complaint.status === "disputed" ||
      complaint.status === "under_review") &&
    !hasAuthorityPhoto
  ) {
    flags.push("Authority marked the complaint resolved without attaching a completion photo.");
  }

  if (complaint.citizen_verification_status === "disputed") {
    flags.push("Citizen selected 'No, Still Exists' after authority marked the issue resolved.");
    if (hasAuthorityPhoto && hasCitizenVerifyPhoto) {
      const samePayload = complaint.authority_photos.some(
        (photo) => photo === complaint.citizen_verification_photo,
      );
      if (samePayload) {
        flags.push(
          "Submitted authority completion photo and citizen verification photo have identical image data — manual check recommended.",
        );
      } else {
        flags.push(
          "Authority completion photo and citizen post-resolution photo show different states; visual verification needed.",
        );
      }
    } else if (hasAuthorityPhoto && !hasCitizenVerifyPhoto) {
      flags.push(
        "Authority provided a completion photo, while the citizen disputed without uploading a new verification photo.",
      );
    }
  }

  const resolveHours = hoursBetween(complaint.created_at, complaint.authority_resolved_at);
  if (resolveHours !== null && resolveHours < 1) {
    flags.push(
      `Rapid resolution timestamp (${resolveHours}h after submission) — verify field work was actually completed.`,
    );
  }

  const disputeHours = hoursBetween(complaint.authority_resolved_at, complaint.citizen_verified_at);
  if (disputeHours !== null && complaint.citizen_verification_status === "disputed") {
    flags.push(`Citizen disputed ${disputeHours}h after authority marked resolved.`);
  }

  const photoComparison = [
    `Citizen initial photos: ${hasCitizenInitialPhoto ? complaint.photos.length : 0}`,
    `Authority completion photos: ${hasAuthorityPhoto ? complaint.authority_photos.length : 0}`,
    `Citizen verification photo: ${hasCitizenVerifyPhoto ? 1 : 0}`,
  ].join(" · ");

  const timestampAudit = [
    `Submitted: ${new Date(complaint.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`,
    complaint.authority_resolved_at
      ? `Marked resolved: ${new Date(complaint.authority_resolved_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`
      : "Marked resolved: —",
    complaint.citizen_verified_at
      ? `Citizen response: ${new Date(complaint.citizen_verified_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`
      : "Citizen response: Pending",
  ].join(" | ");

  let recommendation: AccountabilityReport["recommendation"] = "Consistent Evidence";
  if (
    complaint.status === "disputed" ||
    complaint.status === "under_review" ||
    flags.length > 0
  ) {
    recommendation = "Needs Review";
  } else if (complaint.status === "awaiting_verification") {
    recommendation = "Awaiting Evidence";
  }

  const orgLabel = complaint.assigned_org || "Assigned Civic Unit";
  const categoryLabel = CATEGORY_LABELS.en[complaint.category];

  let disagreementSummary = "No disagreement recorded yet.";
  if (complaint.citizen_verification_status === "disputed") {
    disagreementSummary = `${orgLabel} marked ${complaint.id} (${categoryLabel} at ${complaint.location}) as resolved${
      complaint.resolution_note ? ` ("${complaint.resolution_note}")` : ""
    }. The citizen reported the issue still exists${
      complaint.citizen_dispute_note ? ` ("${complaint.citizen_dispute_note}")` : ""
    }. Status: Needs Review.`;
  } else if (complaint.status === "awaiting_verification") {
    disagreementSummary = `${orgLabel} marked ${complaint.id} resolved. Awaiting citizen verification before final closure.`;
  } else if (complaint.status === "resolved") {
    disagreementSummary = `Both ${orgLabel} and the citizen confirmed resolution for ${complaint.id}.`;
  }

  const xPostDraft =
    complaint.citizen_verification_status === "disputed"
      ? `Civic Update (${complaint.id}): A ${categoryLabel.toLowerCase()} report at ${complaint.location} was marked resolved by ${orgLabel}, and the citizen has requested re-verification ("Needs Review"). #NagrikBol #CivicAccountability`
      : `Civic Update (${complaint.id}): ${categoryLabel} issue at ${complaint.location} is currently "${complaint.status.replace(/_/g, " ")}" with ${orgLabel}. Tracking public resolution progress. #NagrikBol`;

  return {
    recommendation,
    inconsistencyFlags: flags,
    disagreementSummary,
    timestampAudit,
    photoComparison,
    xPostDraft,
    source: "rules",
  };
}
