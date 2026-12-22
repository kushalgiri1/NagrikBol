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
  "ngo_member",
  "officer",
  "area_officer",
  "supervisor",
  "zone_supervisor",
  "field_supervisor",
  "field_worker",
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

export const PRIORITY_LEVELS = [
  "Normal",
  "Medium",
  "High",
  "Urgent",
  "Critical",
] as const;
export type PriorityLevel = (typeof PRIORITY_LEVELS)[number];

export type AssignmentStatus =
  | "unassigned"
  | "assigned"
  | "accepted"
  | "rejected"
  | "in_progress"
  | "info_requested"
  | "evidence_submitted"
  | "transferred";

export interface Team {
  id: string;
  name: string;
  org_id: string;
  department_id: string | null;
  jurisdiction: string;
  supervisor_id: string | null;
  supervisor_name: string | null;
  categories: string;
  active: number;
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  category: Category;
  org_id: string;
  supervisor_id: string | null;
  supervisor_name: string | null;
  created_at: string;
}

export interface ComplaintAssignment {
  id: number;
  complaint_id: string;
  org_id: string | null;
  org_name: string;
  department_id: string | null;
  department_name: string | null;
  team_or_officer_id: string | null;
  team_or_officer_name: string | null;
  assigned_by_id: string;
  assigned_by_name: string;
  assigned_by_role: string;
  status: AssignmentStatus;
  expected_completion_at: string | null;
  notes: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface EscalationRecord {
  id: number;
  complaint_id: string;
  level: number;
  from_authority: string | null;
  escalated_to: string;
  reason: string;
  trigger_type: string;
  next_action_required: string | null;
  deadline_at: string | null;
  requested_by: string | null;
  escalated_to_user_id?: string | null;
  previous_officer_id?: string | null;
  created_at: string;
}

export interface PolicyConfig {
  normal_max: number;
  medium_max: number;
  high_max: number;
  cluster_radius_meters: number;
  cluster_window_days: number;
  ward_response_hours: number;
  supervisor_response_hours: number;
  updated_by: string | null;
  updated_at: string;
}

export interface NotificationItem {
  id: number;
  recipient_id: string;
  complaint_id: string;
  event_type: string;
  message: string;
  is_read: number;
  created_at: string;
}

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
  assigned_role: string | null;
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
  priority_level?: PriorityLevel;
  priority_override_reason?: string | null;
  priority_overridden_by?: string | null;
  department_id?: string | null;
  department_name?: string | null;
  assigned_team?: string | null;
  expected_completion_at?: string | null;
  acknowledged_at?: string | null;
  escalation_level?: number;
  current_authority_level?: string | null;
  previous_authority?: string | null;
  escalation_reason?: string | null;
  next_action_required?: string | null;
  unique_citizen_count?: number;
  cluster_id?: string | null;
  lat?: number | null;
  lng?: number | null;
  safety_risk?: boolean;
  assignment_status?: AssignmentStatus;
  rejection_reason?: string | null;
  escalated_to_user_id?: string | null;
  accepted_at?: string | null;
  first_progress_at?: string | null;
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
  lat?: number | null;
  lng?: number | null;
  safety_risk?: boolean;
  ward?: string | null;
  idempotency_key?: string | null;
}
