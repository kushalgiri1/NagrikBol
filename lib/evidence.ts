import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Complaint } from "./types";
import { haversineMeters } from "./duplicates";
import { UPLOADS_DIR } from "./security";

export type EvidenceOutcome =
  | "Evidence appears consistent"
  | "Needs manual review"
  | "Conflicting evidence"
  | "Insufficient evidence";

export interface ImageMetadataSummary {
  sha256: string;
  byteSize: number;
  format: "jpeg" | "png" | "webp" | "unknown";
  hasExifMarker: boolean;
  softwareTag: string | null;
}

export type AiEvidenceLabel =
  | "Evidence appears relevant"
  | "Evidence needs review"
  | "Evidence appears suspicious";

export interface EvidenceVerificationResult {
  outcome: EvidenceOutcome;
  aiAssessmentLabel: AiEvidenceLabel;
  confidence: "high" | "medium" | "low";
  warnings: string[];
  photoMetadata: {
    citizenInitial: ImageMetadataSummary[];
    authorityCompletion: ImageMetadataSummary[];
    citizenVerification: ImageMetadataSummary | null;
  };
  similarityScore: number | null;
  gpsDistanceMeters: number | null;
  timestampConsistent: boolean;
  limitations: string;
}

function decodeBase64DataUrl(dataUrl: string): { mime: string; buf: Buffer } | null {
  if (dataUrl.startsWith("/api/uploads/")) {
    const filename = path.basename(dataUrl);
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/i.test(filename)) return null;
    try {
      const buf = fs.readFileSync(path.join(UPLOADS_DIR, filename));
      const ext = path.extname(filename).toLowerCase();
      const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
      return { mime, buf };
    } catch {
      return null;
    }
  }
  const m = dataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (!m) return null;
  return { mime: m[1].toLowerCase(), buf: Buffer.from(m[2], "base64") };
}

export function inspectImageMetadata(dataUrl: string): ImageMetadataSummary | null {
  const decoded = decodeBase64DataUrl(dataUrl);
  if (!decoded) return null;
  const { buf, mime } = decoded;
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);

  let format: ImageMetadataSummary["format"] = "unknown";
  if (mime.includes("jpeg") || mime.includes("jpg")) format = "jpeg";
  else if (mime.includes("png")) format = "png";
  else if (mime.includes("webp")) format = "webp";

  // Check JPEG APP1 EXIF marker (0xFF 0xE1 + "Exif")
  let hasExifMarker = false;
  if (format === "jpeg") {
    for (let i = 2; i < Math.min(buf.length - 8, 4096); i += 1) {
      if (buf[i] === 0xff && buf[i + 1] === 0xe1 && buf.subarray(i + 4, i + 8).toString("ascii") === "Exif") {
        hasExifMarker = true;
        break;
      }
    }
  }

  // Detect common editing software strings in header bytes (non-accusatory)
  const headerAscii = buf.subarray(0, Math.min(buf.length, 4096)).toString("latin1");
  const swMatch = headerAscii.match(/(Adobe Photoshop|GIMP|Snapseed|Canva|Lightroom)/i);

  return {
    sha256,
    byteSize: buf.length,
    format,
    hasExifMarker,
    softwareTag: swMatch ? swMatch[1] : null,
  };
}

/** Deterministic 16-bin byte histogram cosine similarity as a local CV fallback. */
function byteHistogramSimilarity(bufA: Buffer, bufB: Buffer): number {
  const binsA = new Array<number>(16).fill(0);
  const binsB = new Array<number>(16).fill(0);
  for (let i = 0; i < bufA.length; i += 1) binsA[bufA[i] >> 4] += 1;
  for (let i = 0; i < bufB.length; i += 1) binsB[bufB[i] >> 4] += 1;

  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < 16; i += 1) {
    dot += binsA[i] * binsB[i];
    magA += binsA[i] ** 2;
    magB += binsB[i] ** 2;
  }
  if (magA === 0 || magB === 0) return 0;
  return Math.round((dot / (Math.sqrt(magA) * Math.sqrt(magB))) * 1000) / 1000;
}

export function verifyComplaintEvidence(
  complaint: Complaint,
  options?: {
    reportedCoords?: { lat: number; lng: number } | null;
    photoCoords?: { lat: number; lng: number } | null;
    gpsAccuracyMeters?: number;
  },
): EvidenceVerificationResult {
  const warnings: string[] = [];

  const citizenInitial = complaint.photos
    .map(inspectImageMetadata)
    .filter((m): m is ImageMetadataSummary => m !== null);
  const authorityCompletion = complaint.authority_photos
    .map(inspectImageMetadata)
    .filter((m): m is ImageMetadataSummary => m !== null);
  const citizenVerification = complaint.citizen_verification_photo
    ? inspectImageMetadata(complaint.citizen_verification_photo)
    : null;

  // Missing EXIF warning (never rejects complaint or accuses anyone)
  const allMeta = [
    ...citizenInitial,
    ...authorityCompletion,
    ...(citizenVerification ? [citizenVerification] : []),
  ];
  if (allMeta.length > 0 && allMeta.every((m) => !m.hasExifMarker)) {
    warnings.push(
      "EXIF metadata is absent (normal for browser-compressed/Canvas images; cannot verify capture GPS/time from file alone).",
    );
  }
  const editedTags = allMeta.filter((m) => m.softwareTag).map((m) => m.softwareTag);
  if (editedTags.length > 0) {
    warnings.push(
      `Image header contains editing software tag (${[...new Set(editedTags)].join(", ")}) — requires human review.`,
    );
  }

  // GPS check (if coordinates provided)
  let gpsDistanceMeters: number | null = null;
  if (options?.reportedCoords && options?.photoCoords) {
    gpsDistanceMeters = Math.round(
      haversineMeters(
        options.reportedCoords.lat,
        options.reportedCoords.lng,
        options.photoCoords.lat,
        options.photoCoords.lng,
      ),
    );
    const threshold = Math.max(250, (options.gpsAccuracyMeters ?? 50) * 2);
    if (gpsDistanceMeters > threshold) {
      warnings.push(
        `Photo GPS is ${gpsDistanceMeters}m from reported location (threshold ${threshold}m accounting for GPS uncertainty).`,
      );
    }
  }

  // Timestamp consistency check
  let timestampConsistent = true;
  if (complaint.authority_resolved_at) {
    const createdMs = new Date(complaint.created_at).getTime();
    const resolvedMs = new Date(complaint.authority_resolved_at).getTime();
    if (resolvedMs < createdMs) {
      timestampConsistent = false;
      warnings.push("Authority resolution timestamp precedes complaint creation timestamp.");
    } else if (resolvedMs - createdMs < 3_600_000) {
      warnings.push(
        "Resolution occurred within 1 hour of submission — rapid turnaround requires manual check.",
      );
    }
  }

  // Image reuse & similarity comparison (Authority completion vs Citizen initial / verification)
  let similarityScore: number | null = null;
  if (authorityCompletion.length > 0 && citizenInitial.length > 0) {
    const reusedInitial = authorityCompletion.some((a) =>
      citizenInitial.some((c) => c.sha256 === a.sha256),
    );
    if (reusedInitial) {
      warnings.push(
        "Authority completion image has the exact same SHA-256 hash as a citizen's initial complaint photo (possible reuse).",
      );
    }
  }

  if (complaint.authority_photos.length > 0 && complaint.citizen_verification_photo) {
    const authBuf = decodeBase64DataUrl(complaint.authority_photos[0])?.buf;
    const citBuf = decodeBase64DataUrl(complaint.citizen_verification_photo)?.buf;
    if (authBuf && citBuf) {
      similarityScore = byteHistogramSimilarity(authBuf, citBuf);
      if (citizenVerification && authorityCompletion[0]?.sha256 === citizenVerification.sha256) {
        warnings.push("Authority completion photo and citizen verification photo are byte-identical.");
      }
    }
  }

  // Determine outcome
  let outcome: EvidenceOutcome = "Insufficient evidence";
  let confidence: "high" | "medium" | "low" = "low";

  if (
    complaint.citizen_verification_status === "disputed" ||
    complaint.citizen_verification_status === "evidence_mismatch" ||
    !timestampConsistent
  ) {
    outcome = "Conflicting evidence";
    confidence = "medium";
  } else if (
    complaint.authority_photos.length === 0 &&
    (complaint.status === "awaiting_verification" || complaint.status === "resolved")
  ) {
    outcome = "Insufficient evidence";
    warnings.push("No authority completion photograph uploaded.");
    confidence = "low";
  } else if (warnings.length > 0 && complaint.status !== "resolved") {
    outcome = "Needs manual review";
    confidence = "medium";
  } else if (
    complaint.authority_photos.length > 0 &&
    complaint.citizen_verification_status === "verified"
  ) {
    outcome = "Evidence appears consistent";
    confidence = "high";
  } else if (complaint.authority_photos.length > 0) {
    outcome = "Needs manual review";
    confidence = "medium";
  }

  const aiAssessmentLabel: AiEvidenceLabel =
    outcome === "Conflicting evidence" || warnings.some((w) => w.includes("editing software") || w.includes("exact same SHA-256"))
      ? "Evidence appears suspicious"
      : outcome === "Evidence appears consistent"
        ? "Evidence appears relevant"
        : "Evidence needs review";

  return {
    outcome,
    aiAssessmentLabel,
    confidence,
    warnings,
    photoMetadata: {
      citizenInitial,
      authorityCompletion,
      citizenVerification,
    },
    similarityScore,
    gpsDistanceMeters,
    timestampConsistent,
    limitations:
      "Deterministic fallback: checks SHA-256 reuse, JPEG EXIF/software markers, byte-histogram similarity, and timestamps. Never claims certainty from low confidence alone; human review is always permitted.",
  };
}
