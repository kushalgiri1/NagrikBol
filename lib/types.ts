export const LANGUAGES = ["mr", "hi", "hg", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const CATEGORIES = [
  "pothole",
  "garbage",
  "water",
  "drainage",
  "streetlight",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const STATUSES = [
  "pending",
  "assigned",
  "in_progress",
  "awaiting_verification",
  "resolved",
  "disputed",
  "under_review",
  "reopened",
] as const;
export type Status = (typeof STATUSES)[number];

export const DEMO_ROLES = [
  "citizen",
  "municipal",
  "ngo",
  "officer",
  "supervisor",
  "org_admin",
  "system_admin",
  "admin",
] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];

export type VerificationStatus =
  | "none"
  | "pending"
  | "verified"
  | "partially_resolved"
  | "evidence_mismatch"
  | "disputed";

export interface ComplaintHistoryEntry {
  timestamp: string;
  actor: string;
  role: DemoRole | "system";
  action: string;
  note?: string;
}

export const URGENCIES = ["low", "medium", "high"] as const;
export type Urgency = (typeof URGENCIES)[number];

export type FieldKey =
  | "category"
  | "description"
  | "location"
  | "duration"
  | "urgency";

export interface Extracted {
  category: Category | null;
  description: string | null;
  location: string | null;
  duration: string | null;
  urgency: Urgency | null;
  /** Fields the citizen still needs to supply, in question order. */
  missing: FieldKey[];
  /** Which engine produced the reading. */
  source: "ai" | "rules";
}

export interface Complaint {
  id: string;
  citizen_id: string;
  language: Language;
  category: Category;
  description: string;
  location: string;
  duration: string;
  urgency: Urgency;
  status: Status;
  resolution_note: string | null;
  photos: string[];
  assigned_org: string | null;
  assigned_org_id: string | null;
  assigned_officer_id: string | null;
  assigned_officer_name: string | null;
  assigned_role: "municipal" | "ngo" | "officer" | "supervisor" | "org_admin" | "system_admin" | "admin" | null;
  progress_notes: string | null;
  authority_photos: string[];
  authority_resolved_at: string | null;
  citizen_verification_status: VerificationStatus;
  citizen_verification_photo: string | null;
  citizen_dispute_note: string | null;
  citizen_verified_at: string | null;
  parent_complaint_id: string | null;
  supporting_count: number;
  priority_score: number;
  ward: string | null;
  deadline_at: string | null;
  escalated_at: string | null;
  evidence_outcome: string | null;
  citizen_email: string | null;
  history: ComplaintHistoryEntry[];
  created_at: string;
  updated_at: string;
}

export interface ComplaintInput {
  language: Language;
  category: Category;
  description: string;
  location: string;
  duration: string;
  urgency: Urgency;
  photos: string[];
  citizen_email?: string | null;
}
