import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, hashPassword } from "./security";
import { CATEGORY_SLA } from "./sla";
import {
  calculateSmartPriority,
  DEFAULT_POLICY_CONFIG,
  detectSafetyRisk,
  findClusterRoot,
  priorityLevelToScore,
} from "./priority";
import type {
  AssignmentStatus,
  Complaint,
  ComplaintAssignment,
  ComplaintHistoryEntry,
  ComplaintInput,
  DemoRole,
  Department,
  EscalationRecord,
  PolicyConfig,
  PriorityLevel,
  Status,
  VerificationStatus,
} from "./types";

const DB_PATH = path.join(DATA_DIR, "nagrikbol.db");

type SqliteStmt = {
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
  run: (...params: unknown[]) => unknown;
};

type SqliteDb = {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStmt;
};

function openSqlite(dbPath: string): SqliteDb {
  try {
    // Primary driver (used in Docker and when native build tools are available)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const BetterSqlite3 = require("better-sqlite3") as new (p: string) => SqliteDb;
    return new BetterSqlite3(dbPath);
  } catch {
    // Fallback to Node.js built-in SQLite (Node 22.5+) when better-sqlite3 native
    // bindings are unavailable on the host.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DatabaseSync } = require("node:sqlite") as {
      DatabaseSync: new (p: string) => SqliteDb;
    };
    return new DatabaseSync(dbPath);
  }
}

type Row = {
  id: string;
  citizen_id: string;
  language: Complaint["language"];
  category: Complaint["category"];
  description: string;
  location: string;
  duration: string;
  urgency: Complaint["urgency"];
  status: Status;
  resolution_note: string | null;
  photos: string;
  assigned_org: string | null;
  assigned_org_id: string | null;
  assigned_officer_id: string | null;
  assigned_officer_name: string | null;
  assigned_role: "municipal" | "ngo" | "officer" | "supervisor" | "org_admin" | "system_admin" | "admin" | null;
  progress_notes: string | null;
  authority_photos: string | null;
  authority_resolved_at: string | null;
  citizen_verification_status: VerificationStatus | null;
  citizen_verification_photo: string | null;
  citizen_dispute_note: string | null;
  citizen_verified_at: string | null;
  parent_complaint_id: string | null;
  supporting_count: number | null;
  priority_score: number | null;
  ward: string | null;
  deadline_at: string | null;
  escalated_at: string | null;
  evidence_outcome: string | null;
  citizen_email: string | null;
  priority_level: PriorityLevel | null;
  priority_override_reason: string | null;
  priority_overridden_by: string | null;
  department_id: string | null;
  department_name: string | null;
  assigned_team: string | null;
  expected_completion_at: string | null;
  acknowledged_at: string | null;
  escalation_level: number | null;
  current_authority_level: string | null;
  previous_authority: string | null;
  escalation_reason: string | null;
  next_action_required: string | null;
  unique_citizen_count: number | null;
  cluster_id: string | null;
  lat: number | null;
  lng: number | null;
  safety_risk: number | null;
  assignment_status: AssignmentStatus | null;
  rejection_reason: string | null;
  escalated_to_user_id: string | null;
  accepted_at: string | null;
  first_progress_at: string | null;
  history: string | null;
  created_at: string;
  updated_at: string;
};

declare global {
  // eslint-disable-next-line no-var
  var __nagrikbolDb: SqliteDb | undefined;
}

const SEED_COMPLAINTS: Array<
  Pick<
    Complaint,
    | "id"
    | "language"
    | "category"
    | "description"
    | "location"
    | "duration"
    | "urgency"
    | "status"
    | "resolution_note"
    | "created_at"
    | "updated_at"
  >
> = [
  {
    id: "NB-2026-4K7P2A",
    language: "mr",
    category: "pothole",
    description:
      "पौड रोडवर दोन मोठे खड्डे आहेत. दुचाकी घसरल्यामुळे अपघाताचा धोका आहे.",
    location: "पौड रोड, कोथरूड, पुणे",
    duration: "२ आठवडे",
    urgency: "high",
    status: "pending",
    resolution_note: null,
    created_at: "",
    updated_at: "",
  },
  {
    id: "NB-2026-8M2QX9",
    language: "mr",
    category: "garbage",
    description: "गांधी नगरमध्ये गेल्या पाच दिवसांपासून कचरा उचलला नाही, दुर्गंध येत आहे.",
    location: "गांधी नगर, नागपूर",
    duration: "५ दिवस",
    urgency: "medium",
    status: "in_progress",
    resolution_note: "स्वच्छता विभागाचे पथक नेमले आहे; उद्या सकाळी संकलन होईल.",
    created_at: "",
    updated_at: "",
  },
  {
    id: "NB-2026-7C5R1D",
    language: "mr",
    category: "streetlight",
    description: "रात्री स्ट्रीट लाइट बंद असते, संपूर्ण गल्लीत अंधार असतो.",
    location: "हडपसर, पुणे",
    duration: "१० दिवस",
    urgency: "high",
    status: "pending",
    resolution_note: null,
    created_at: "",
    updated_at: "",
  },
  {
    id: "NB-2026-2V9T6N",
    language: "en",
    category: "water",
    description:
      "A water pipe has burst near the gate and drinking water is flowing onto the road since this morning.",
    location: "Deccan Gymkhana, Pune",
    duration: "Today",
    urgency: "high",
    status: "in_progress",
    resolution_note: "Water works team has isolated the line and repair is under way.",
    created_at: "",
    updated_at: "",
  },
  {
    id: "NB-2026-6B4H8K",
    language: "mr",
    category: "drainage",
    description: "मुख्य रस्त्यावरील गटार तुंबले आहे, सांडपाणी रस्त्यावर साचते.",
    location: "काळबादेवी, मुंबई",
    duration: "३ दिवस",
    urgency: "medium",
    status: "resolved",
    resolution_note: "गटार स्वच्छ करण्यात आले आणि सांडपाण्याचा प्रवाह सुरळीत केला.",
    created_at: "",
    updated_at: "",
  },
  {
    id: "NB-2026-9J3W5F",
    language: "hi",
    category: "garbage",
    description: "कूड़ा पेटी के पास कचरा भरा हुआ है और बदबू आ रही है।",
    location: "करोल बाग, नई दिल्ली",
    duration: "४ दिन",
    urgency: "low",
    status: "resolved",
    resolution_note: "कचरा उठा लिया गया है और क्षेत्र साफ कर दिया गया है।",
    created_at: "",
    updated_at: "",
  },
  {
    id: "NB-2026-3X8L4S",
    language: "en",
    category: "pothole",
    description:
      "Deep potholes right outside the school gate. Children on bicycles are at risk every morning.",
    location: "Sector 21, Gandhinagar",
    duration: "3 weeks",
    urgency: "high",
    status: "in_progress",
    resolution_note: "Road contractor inspected the stretch; hot-mix patching is scheduled.",
    created_at: "",
    updated_at: "",
  },
  {
    id: "NB-2026-5Q1Z7V",
    language: "hi",
    category: "streetlight",
    description: "गली की स्ट्रीट लाइट एक हफ्ते से बंद है, रात में अंधेरा रहता है।",
    location: "आशियाना, लखनऊ",
    duration: "1 हफ्ता",
    urgency: "medium",
    status: "pending",
    resolution_note: null,
    created_at: "",
    updated_at: "",
  },
];

function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function toComplaint(row: Row): Complaint {
  const photos = parseJsonArray<unknown>(row.photos).filter(
    (item): item is string => typeof item === "string",
  );
  const authority_photos = parseJsonArray<unknown>(row.authority_photos).filter(
    (item): item is string => typeof item === "string",
  );
  const history = parseJsonArray<ComplaintHistoryEntry>(row.history);

  return {
    ...row,
    photos,
    assigned_org: row.assigned_org ?? null,
    assigned_org_id: row.assigned_org_id ?? null,
    assigned_officer_id: row.assigned_officer_id ?? null,
    assigned_officer_name: row.assigned_officer_name ?? null,
    assigned_role: row.assigned_role ?? null,
    progress_notes: row.progress_notes ?? null,
    authority_photos,
    authority_resolved_at: row.authority_resolved_at ?? null,
    citizen_verification_status: row.citizen_verification_status ?? "none",
    citizen_verification_photo: row.citizen_verification_photo ?? null,
    citizen_dispute_note: row.citizen_dispute_note ?? null,
    citizen_verified_at: row.citizen_verified_at ?? null,
    parent_complaint_id: row.parent_complaint_id ?? null,
    supporting_count: row.supporting_count ?? 1,
    priority_score: row.priority_score ?? (row.urgency === "high" ? 3 : row.urgency === "medium" ? 2 : 1),
    ward: row.ward ?? null,
    deadline_at: row.deadline_at ?? null,
    escalated_at: row.escalated_at ?? null,
    evidence_outcome: row.evidence_outcome ?? null,
    citizen_email: row.citizen_email ?? null,
    priority_level: row.priority_level ?? "Normal",
    priority_override_reason: row.priority_override_reason ?? null,
    priority_overridden_by: row.priority_overridden_by ?? null,
    department_id: row.department_id ?? null,
    department_name: row.department_name ?? null,
    assigned_team: row.assigned_team ?? null,
    expected_completion_at: row.expected_completion_at ?? null,
    acknowledged_at: row.acknowledged_at ?? null,
    escalation_level: row.escalation_level ?? 0,
    current_authority_level: row.current_authority_level ?? "Level 2 · Ward Officer",
    previous_authority: row.previous_authority ?? null,
    escalation_reason: row.escalation_reason ?? null,
    next_action_required: row.next_action_required ?? null,
    unique_citizen_count: row.unique_citizen_count ?? row.supporting_count ?? 1,
    cluster_id: row.cluster_id ?? row.parent_complaint_id ?? row.id,
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    safety_risk: Boolean(row.safety_risk),
    assignment_status: row.assignment_status ?? "unassigned",
    rejection_reason: row.rejection_reason ?? null,
    escalated_to_user_id: row.escalated_to_user_id ?? null,
    accepted_at: row.accepted_at ?? null,
    first_progress_at: row.first_progress_at ?? null,
    history,
  };
}

function seed(db: SqliteDb) {
  const count = db.prepare("SELECT COUNT(*) as count FROM complaints").get() as { count: number };
  if (count.count > 0) return;

  const now = Date.now();
  const daysAgo = (days: number, hours = 0) =>
    new Date(now - days * 86_400_000 - hours * 3_600_000).toISOString();

  const createdOffsets = [2, 5, 7, 3, 9, 14, 4, 6];
  const updatedOffsets = [1, 1, 6, 0, 2, 3, 1, 5];

  const insert = db.prepare(
    `INSERT INTO complaints
      (id, citizen_id, language, category, description, location, duration, urgency,
       status, resolution_note, photos, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  db.exec("BEGIN");
  try {
    SEED_COMPLAINTS.forEach((seedItem, index) => {
      insert.run(
        seedItem.id,
        "demo-citizen",
        seedItem.language,
        seedItem.category,
        seedItem.description,
        seedItem.location,
        seedItem.duration,
        seedItem.urgency,
        seedItem.status,
        seedItem.resolution_note,
        "[]",
        daysAgo(createdOffsets[index], 3),
        daysAgo(updatedOffsets[index], 1),
      );
    });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

function init(): SqliteDb {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = openSqlite(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      citizen_id TEXT NOT NULL,
      language TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      location TEXT NOT NULL,
      duration TEXT NOT NULL,
      urgency TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      resolution_note TEXT,
      photos TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_complaints_citizen ON complaints(citizen_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);

    CREATE TABLE IF NOT EXISTS uploads (
      filename TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_logs(target_id);

    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS duplicate_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_id TEXT NOT NULL,
      child_id TEXT NOT NULL UNIQUE,
      confidence REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'linked',
      reason TEXT,
      reviewed_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_dup_parent ON duplicate_links(parent_id);

    CREATE TABLE IF NOT EXISTS escalations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id TEXT NOT NULL,
      level INTEGER NOT NULL,
      escalated_to TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(complaint_id, level)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_id TEXT NOT NULL,
      complaint_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notif_recipient ON notifications(recipient_id, is_read);

    CREATE TABLE IF NOT EXISTS research_evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      suite TEXT NOT NULL,
      dataset_size INTEGER NOT NULL,
      metrics_json TEXT NOT NULL,
      notes TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_key TEXT NOT NULL UNIQUE,
      complaint_id TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      event_type TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      provider TEXT NOT NULL DEFAULT 'none',
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_email_complaint ON email_deliveries(complaint_id);

    CREATE TABLE IF NOT EXISTS organisations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      org_id TEXT,
      organisation_name TEXT,
      designation TEXT,
      assigned_ward TEXT,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      email_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_users_org ON users(org_id);

    CREATE TABLE IF NOT EXISTS sessions (
      nonce TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      org_id TEXT,
      expires_at INTEGER NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      org_id TEXT NOT NULL,
      supervisor_id TEXT,
      supervisor_name TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      org_id TEXT NOT NULL,
      department_id TEXT,
      jurisdiction TEXT NOT NULL DEFAULT 'All',
      supervisor_id TEXT,
      supervisor_name TEXT,
      categories TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS wards (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      zone TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaint_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id TEXT NOT NULL,
      org_id TEXT,
      org_name TEXT NOT NULL,
      department_id TEXT,
      department_name TEXT,
      team_or_officer_id TEXT,
      team_or_officer_name TEXT,
      assigned_by_id TEXT NOT NULL,
      assigned_by_name TEXT NOT NULL,
      assigned_by_role TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'assigned',
      expected_completion_at TEXT,
      notes TEXT,
      rejection_reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_assign_complaint ON complaint_assignments(complaint_id);

    CREATE TABLE IF NOT EXISTS policy_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      normal_max INTEGER NOT NULL DEFAULT 4,
      medium_max INTEGER NOT NULL DEFAULT 14,
      high_max INTEGER NOT NULL DEFAULT 39,
      cluster_radius_meters INTEGER NOT NULL DEFAULT 100,
      cluster_window_days INTEGER NOT NULL DEFAULT 7,
      ward_response_hours INTEGER NOT NULL DEFAULT 24,
      supervisor_response_hours INTEGER NOT NULL DEFAULT 48,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    );
  `);

  // Run additive column migrations AFTER all tables are guaranteed to exist
  const migrations = [
    "ALTER TABLE complaints ADD COLUMN assigned_org TEXT",
    "ALTER TABLE complaints ADD COLUMN assigned_role TEXT",
    "ALTER TABLE complaints ADD COLUMN progress_notes TEXT",
    "ALTER TABLE complaints ADD COLUMN authority_photos TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE complaints ADD COLUMN authority_resolved_at TEXT",
    "ALTER TABLE complaints ADD COLUMN citizen_verification_status TEXT NOT NULL DEFAULT 'none'",
    "ALTER TABLE complaints ADD COLUMN citizen_verification_photo TEXT",
    "ALTER TABLE complaints ADD COLUMN citizen_dispute_note TEXT",
    "ALTER TABLE complaints ADD COLUMN citizen_verified_at TEXT",
    "ALTER TABLE complaints ADD COLUMN parent_complaint_id TEXT",
    "ALTER TABLE complaints ADD COLUMN supporting_count INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE complaints ADD COLUMN priority_score INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE complaints ADD COLUMN ward TEXT",
    "ALTER TABLE complaints ADD COLUMN deadline_at TEXT",
    "ALTER TABLE complaints ADD COLUMN escalated_at TEXT",
    "ALTER TABLE complaints ADD COLUMN evidence_outcome TEXT",
    "ALTER TABLE complaints ADD COLUMN citizen_email TEXT",
    "ALTER TABLE complaints ADD COLUMN assigned_org_id TEXT",
    "ALTER TABLE complaints ADD COLUMN assigned_officer_id TEXT",
    "ALTER TABLE complaints ADD COLUMN assigned_officer_name TEXT",
    "ALTER TABLE complaints ADD COLUMN history TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE complaints ADD COLUMN priority_level TEXT NOT NULL DEFAULT 'Normal'",
    "ALTER TABLE complaints ADD COLUMN priority_override_reason TEXT",
    "ALTER TABLE complaints ADD COLUMN priority_overridden_by TEXT",
    "ALTER TABLE complaints ADD COLUMN department_id TEXT",
    "ALTER TABLE complaints ADD COLUMN department_name TEXT",
    "ALTER TABLE complaints ADD COLUMN assigned_team TEXT",
    "ALTER TABLE complaints ADD COLUMN expected_completion_at TEXT",
    "ALTER TABLE complaints ADD COLUMN acknowledged_at TEXT",
    "ALTER TABLE complaints ADD COLUMN escalation_level INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE complaints ADD COLUMN current_authority_level TEXT DEFAULT 'Level 2 · Ward Officer'",
    "ALTER TABLE complaints ADD COLUMN previous_authority TEXT",
    "ALTER TABLE complaints ADD COLUMN escalation_reason TEXT",
    "ALTER TABLE complaints ADD COLUMN next_action_required TEXT",
    "ALTER TABLE complaints ADD COLUMN unique_citizen_count INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE complaints ADD COLUMN cluster_id TEXT",
    "ALTER TABLE complaints ADD COLUMN lat REAL",
    "ALTER TABLE complaints ADD COLUMN lng REAL",
    "ALTER TABLE complaints ADD COLUMN safety_risk INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE complaints ADD COLUMN assignment_status TEXT NOT NULL DEFAULT 'unassigned'",
    "ALTER TABLE complaints ADD COLUMN rejection_reason TEXT",
    "ALTER TABLE escalations ADD COLUMN from_authority TEXT",
    "ALTER TABLE escalations ADD COLUMN trigger_type TEXT DEFAULT 'sla_missed'",
    "ALTER TABLE escalations ADD COLUMN next_action_required TEXT",
    "ALTER TABLE escalations ADD COLUMN deadline_at TEXT",
    "ALTER TABLE escalations ADD COLUMN requested_by TEXT",
    "ALTER TABLE escalations ADD COLUMN escalated_to_user_id TEXT",
    "ALTER TABLE escalations ADD COLUMN previous_officer_id TEXT",
    "ALTER TABLE complaints ADD COLUMN escalated_to_user_id TEXT",
    "ALTER TABLE complaints ADD COLUMN accepted_at TEXT",
    "ALTER TABLE complaints ADD COLUMN first_progress_at TEXT",
    "ALTER TABLE users ADD COLUMN supervisor_id TEXT",
    "ALTER TABLE users ADD COLUMN team_id TEXT",
    "ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE users ADD COLUMN permissions TEXT",
    "ALTER TABLE organisations ADD COLUMN parent_org_id TEXT",
    "ALTER TABLE organisations ADD COLUMN jurisdiction TEXT",
    "ALTER TABLE organisations ADD COLUMN supervisor_id TEXT",
    "ALTER TABLE organisations ADD COLUMN active INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE organisations ADD COLUMN delegated_categories TEXT",
    "ALTER TABLE complaints ADD COLUMN idempotency_key TEXT",
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_complaints_idemp ON complaints(idempotency_key)",
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }

  seed(db);
  seedAuth(db);
  return db;
}

function seedAuth(db: SqliteDb) {
  const now = new Date().toISOString();
  const orgs = [
    ["ORG-MUNI-VASHI", "Municipal Administration — Demo", "municipal", null, "Vashi Zone"],
    ["ORG-LOCAL-VASHINAKA", "Vashi Naka Area Office (Demo)", "municipal", "ORG-MUNI-VASHI", "Vashi Naka"],
    ["ORG-MUNI-PUNE", "Pune Municipal Works & Sanitation (Demo)", "municipal", null, "Pune"],
    ["ORG-LOCAL-KOTHRUD", "Kothrud Local Ward Office, Pune (Demo)", "municipal", "ORG-MUNI-PUNE", "Kothrud"],
    ["ORG-LOCAL-THANE", "Thane West Local Civic Office (Demo)", "municipal", null, "Thane West"],
    ["ORG-NGO-JANAWAAZ", "JanAwaaz Civic Watch NGO (Demo)", "ngo", "ORG-MUNI-VASHI", "Vashi Naka"],
    ["ORG-NGO-SAHYADRI", "Sahyadri Neighbourhood Care NGO (Demo)", "ngo", "ORG-MUNI-PUNE", "Deccan"],
    ["ORG-OVERSIGHT-PUNE", "Zone & Civic Oversight Office (Demo)", "supervisor", null, "All Zones"],
    ["ORG-ADMIN", "NagrikBol Municipal Administration (Demo)", "admin", null, "All"],
  ];
  for (const [id, name, type, parentOrgId, jurisdiction] of orgs) {
    db.prepare(
      "INSERT OR IGNORE INTO organisations (id, name, type, parent_org_id, jurisdiction, active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)",
    ).run(id, name, type, parentOrgId, jurisdiction, now);
  }

  db.prepare(
    `INSERT OR IGNORE INTO policy_config
      (id, normal_max, medium_max, high_max, cluster_radius_meters, cluster_window_days, ward_response_hours, supervisor_response_hours, updated_by, updated_at)
     VALUES (1, 4, 14, 39, 100, 7, 24, 48, 'system', ?)`,
  ).run(now);

  const departments = [
    ["DEPT-ROADS", "Road Maintenance Department", "pothole", "ORG-LOCAL-VASHINAKA", "auth-road-sup", "Road Maintenance Supervisor — Demo"],
    ["DEPT-SANITATION", "Waste Management Department", "garbage", "ORG-LOCAL-VASHINAKA", "auth-waste-sup", "Waste Management Supervisor — Demo"],
    ["DEPT-WATER", "Water and Drainage Department", "water", "ORG-LOCAL-VASHINAKA", "auth-water-officer", "Water and Drainage Officer — Demo"],
    ["DEPT-DRAINAGE", "Stormwater & Sewerage Maintenance", "drainage", "ORG-LOCAL-VASHINAKA", "auth-water-officer", "Water and Drainage Officer — Demo"],
    ["DEPT-ELECTRICAL", "Streetlight Maintenance Department", "streetlight", "ORG-LOCAL-VASHINAKA", "auth-area-vashinaka", "Vashi Naka Area Officer — Demo"],
    ["DEPT-GENERAL", "General Civic Response Cell", "other", "ORG-MUNI-VASHI", "auth-ward-vashi", "Vashi Ward Officer — Demo"],
  ];
  for (const [id, name, category, orgId, supId, supName] of departments) {
    db.prepare(
      "INSERT OR IGNORE INTO departments (id, name, category, org_id, supervisor_id, supervisor_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(id, name, category, orgId, supId, supName, now);
  }

  const teams = [
    ["TEAM-ROAD-VASHI", "Road Maintenance Team (Demo)", "ORG-LOCAL-VASHINAKA", "DEPT-ROADS", "Vashi Naka", "auth-road-sup", "Road Maintenance Supervisor — Demo", '["pothole"]'],
    ["TEAM-WATER-VASHI", "Water and Drainage Team (Demo)", "ORG-LOCAL-VASHINAKA", "DEPT-WATER", "Vashi Naka", "auth-water-officer", "Water and Drainage Officer — Demo", '["water","drainage"]'],
    ["TEAM-WASTE-VASHI", "Waste Management Team (Demo)", "ORG-LOCAL-VASHINAKA", "DEPT-SANITATION", "Vashi Naka", "auth-waste-sup", "Waste Management Supervisor — Demo", '["garbage"]'],
    ["TEAM-LIGHT-VASHI", "Streetlight Maintenance Team (Demo)", "ORG-LOCAL-VASHINAKA", "DEPT-ELECTRICAL", "Vashi Naka", "auth-area-vashinaka", "Vashi Naka Area Officer — Demo", '["streetlight"]'],
  ];
  for (const [id, name, orgId, deptId, jurisdiction, supId, supName, cats] of teams) {
    db.prepare(
      "INSERT OR IGNORE INTO teams (id, name, org_id, department_id, jurisdiction, supervisor_id, supervisor_name, categories, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)",
    ).run(id, name, orgId, deptId, jurisdiction, supId, supName, cats, now);
  }

  const wards = [
    ["WARD-VASHINAKA", "Vashi Naka", "Vashi Zone"],
    ["WARD-VASHI", "Vashi Sector 1–17", "Vashi Zone"],
    ["WARD-KOTHRUD", "Kothrud", "Pune West Zone"],
    ["WARD-DECCAN", "Deccan Gymkhana", "Pune Central Zone"],
    ["WARD-HADAPSAR", "Hadapsar", "Pune East Zone"],
    ["WARD-THANE-W", "Thane West", "Thane Municipal Zone"],
    ["WARD-SHIVAJINAGAR", "Shivajinagar", "Pune Central Zone"],
    ["WARD-BANER", "Baner", "Pune North-West Zone"],
  ];
  for (const [id, name, zone] of wards) {
    db.prepare(
      "INSERT OR IGNORE INTO wards (id, name, zone, created_at) VALUES (?, ?, ?, ?)",
    ).run(id, name, zone, now);
  }

  // Only seed demo authority accounts when NAGRIKBOL_DEMO_MODE !== 'false'
  if (process.env.NAGRIKBOL_DEMO_MODE === "false") return;

  const demoPassword =
    process.env.NAGRIKBOL_DEMO_PASSWORD?.trim() || crypto.randomBytes(18).toString("base64url");
  const pwHash = hashPassword(demoPassword);

  const demoUsers: Array<[string, string, string, string, string, string, string, string, string, string, string | null, string | null]> = [
    ["auth-sysadmin-1", "Municipal Administrator — Demo", "admin@nagrikbol.demo", "9800000005", pwHash, "admin", "ORG-ADMIN", "Municipal Administration — Demo", "Municipal Administrator (Demo)", "All", null, null],
    ["auth-zone-vashi", "Zone Supervisor — Demo", "zone.vashi@nagrikbol.demo", "9800000010", pwHash, "zone_supervisor", "ORG-MUNI-VASHI", "Municipal Administration — Demo", "Zone Supervisor (Demo)", "Vashi Zone", "auth-sysadmin-1", null],
    ["auth-ward-vashi", "Vashi Ward Officer — Demo", "ward.vashi@nagrikbol.demo", "9800000011", pwHash, "officer", "ORG-MUNI-VASHI", "Municipal Administration — Demo", "Vashi Ward Officer (Demo)", "Vashi", "auth-zone-vashi", null],
    ["auth-area-vashinaka", "Vashi Naka Area Officer — Demo", "area.vashinaka@nagrikbol.demo", "9800000012", pwHash, "area_officer", "ORG-LOCAL-VASHINAKA", "Vashi Naka Area Office (Demo)", "Vashi Naka Area Officer (Demo)", "Vashi Naka", "auth-ward-vashi", null],
    ["auth-road-sup", "Road Maintenance Supervisor — Demo", "road.sup@nagrikbol.demo", "9800000013", pwHash, "field_supervisor", "ORG-LOCAL-VASHINAKA", "Vashi Naka Area Office (Demo)", "Road Maintenance Supervisor (Demo)", "Vashi Naka", "auth-area-vashinaka", "TEAM-ROAD-VASHI"],
    ["auth-field-1", "Field Worker 1 — Demo", "field1@nagrikbol.demo", "9800000014", pwHash, "field_worker", "ORG-LOCAL-VASHINAKA", "Vashi Naka Area Office (Demo)", "Road Field Worker 1 (Demo)", "Vashi Naka", "auth-road-sup", "TEAM-ROAD-VASHI"],
    ["auth-field-2", "Field Worker 2 — Demo", "field2@nagrikbol.demo", "9800000015", pwHash, "field_worker", "ORG-LOCAL-VASHINAKA", "Vashi Naka Area Office (Demo)", "Road Field Worker 2 (Demo)", "Vashi Naka", "auth-road-sup", "TEAM-ROAD-VASHI"],
    ["auth-water-officer", "Water and Drainage Officer — Demo", "water.vashi@nagrikbol.demo", "9800000016", pwHash, "area_officer", "ORG-LOCAL-VASHINAKA", "Vashi Naka Area Office (Demo)", "Water and Drainage Officer (Demo)", "Vashi Naka", "auth-ward-vashi", "TEAM-WATER-VASHI"],
    ["auth-waste-sup", "Waste Management Supervisor — Demo", "waste.vashi@nagrikbol.demo", "9800000017", pwHash, "field_supervisor", "ORG-LOCAL-VASHINAKA", "Vashi Naka Area Office (Demo)", "Waste Management Supervisor (Demo)", "Vashi Naka", "auth-ward-vashi", "TEAM-WASTE-VASHI"],
    ["auth-ngo-1", "NGO Coordinator — Demo", "ngo@janawaaz.demo", "9800000002", pwHash, "ngo", "ORG-NGO-JANAWAAZ", "JanAwaaz Civic Watch NGO (Demo)", "NGO Coordinator (Demo)", "Vashi Naka", "auth-ward-vashi", null],
    ["auth-ngo-member-1", "NGO Field Member — Demo", "ngo.member@janawaaz.demo", "9800000018", pwHash, "ngo_member", "ORG-NGO-JANAWAAZ", "JanAwaaz Civic Watch NGO (Demo)", "NGO Field Member (Demo)", "Vashi Naka", "auth-ngo-1", null],
    ["auth-muni-1", "Aarav Kulkarni — Demo", "officer@punecivic.demo", "9800000001", pwHash, "officer", "ORG-MUNI-PUNE", "Pune Municipal Works & Sanitation (Demo)", "Ward Field Officer (Demo)", "Kothrud", "auth-sup-1", null],
    ["auth-sup-1", "Rajesh Patil — Demo", "supervisor@punecivic.demo", "9800000003", pwHash, "supervisor", "ORG-OVERSIGHT-PUNE", "Zone & Civic Oversight Office (Demo)", "Zonal Supervisor (Demo)", "All Wards", "auth-sysadmin-1", null],
    ["auth-orgadmin-1", "Priya Joshi — Demo", "orgadmin@punecivic.demo", "9800000004", pwHash, "org_admin", "ORG-MUNI-PUNE", "Pune Municipal Works & Sanitation (Demo)", "Organisation Admin (Demo)", "All Wards", "auth-sysadmin-1", null],
  ];

  for (const [id, name, email, mobile, hash, role, orgId, orgName, designation, ward, supId, teamId] of demoUsers) {
    db.prepare(
      `INSERT OR IGNORE INTO users
        (id, full_name, email, mobile, password_hash, role, org_id, organisation_name, designation, assigned_ward, supervisor_id, team_id, active, preferred_language, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'en', 1, ?, ?)`,
    ).run(id, name, email, mobile, hash, role, orgId, orgName, designation, ward, supId, teamId, now, now);
    if (supId) {
      db.prepare("UPDATE users SET supervisor_id = COALESCE(supervisor_id, ?) WHERE id = ?").run(supId, id);
    }
    if (teamId) {
      db.prepare("UPDATE users SET team_id = COALESCE(team_id, ?) WHERE id = ?").run(teamId, id);
    }
  }
}

export function getDb(): SqliteDb {
  if (!global.__nagrikbolDb) {
    global.__nagrikbolDb = init();
  }
  return global.__nagrikbolDb;
}

export function saveUploadToDb(filename: string, mime: string, base64Data: string): void {
  getDb()
    .prepare(
      `INSERT OR REPLACE INTO uploads (filename, mime, data, created_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run(filename, mime, base64Data, new Date().toISOString());
}

export function getUploadFromDb(
  filename: string,
): { filename: string; mime: string; data: string } | null {
  const row = getDb()
    .prepare("SELECT filename, mime, data FROM uploads WHERE filename = ?")
    .get(filename) as { filename: string; mime: string; data: string } | undefined;
  return row ?? null;
}

export function listComplaints(options: {
  citizenId?: string;
  status?: Status;
  category?: Complaint["category"];
  includeDemo?: boolean;
} = {}): Complaint[] {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (options.citizenId) {
    clauses.push("citizen_id = ?");
    params.push(options.citizenId);
  } else if (!options.includeDemo) {
    clauses.push("citizen_id != 'demo-citizen'");
  }
  if (options.status) {
    clauses.push("status = ?");
    params.push(options.status);
  }
  if (options.category) {
    clauses.push("category = ?");
    params.push(options.category);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = getDb()
    .prepare(`SELECT * FROM complaints ${where} ORDER BY created_at DESC`)
    .all(...params) as Row[];
  return rows.map(toComplaint);
}

export function getComplaint(id: string): Complaint | null {
  const row = getDb().prepare("SELECT * FROM complaints WHERE id = ?").get(id) as Row | undefined;
  return row ? toComplaint(row) : null;
}

export function upsertSyncedComplaint(
  snap: {
    id: string;
    citizen_id: string;
    language: string;
    category: string;
    description: string;
    location: string;
    duration: string;
    urgency: string;
    status: string;
    resolution_note: string | null;
    progress_notes?: string | null;
    citizen_verification_status?: string;
    assigned_org: string | null;
    assigned_team: string | null;
    department_name: string | null;
    created_at: string;
    updated_at: string;
  },
  expectedCitizenId: string | null,
): void {
  if (!snap.id) return;
  if (expectedCitizenId && snap.citizen_id !== expectedCitizenId) return;
  const existing = getComplaint(snap.id);
  if (existing) {
    const snapMs = new Date(snap.updated_at).getTime();
    const existMs = new Date(existing.updated_at).getTime();
    if (!Number.isNaN(snapMs) && (Number.isNaN(existMs) || snapMs > existMs)) {
      getDb()
        .prepare(
          `UPDATE complaints SET
            status = ?,
            resolution_note = ?,
            progress_notes = COALESCE(?, progress_notes),
            citizen_verification_status = COALESCE(?, citizen_verification_status),
            assigned_org = COALESCE(?, assigned_org),
            assigned_team = COALESCE(?, assigned_team),
            department_name = COALESCE(?, department_name),
            updated_at = ?
           WHERE id = ?`,
        )
        .run(
          snap.status || existing.status,
          snap.resolution_note,
          snap.progress_notes ?? null,
          snap.citizen_verification_status ?? null,
          snap.assigned_org,
          snap.assigned_team,
          snap.department_name,
          snap.updated_at,
          snap.id,
        );
    }
    return;
  }
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO complaints
        (id, citizen_id, language, category, description, location, duration, urgency, status, resolution_note, progress_notes, citizen_verification_status, assigned_org, assigned_team, department_name, photos, history, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?, ?)`,
    )
    .run(
      snap.id,
      snap.citizen_id,
      snap.language,
      snap.category,
      snap.description,
      snap.location,
      snap.duration,
      snap.urgency,
      snap.status || "pending",
      snap.resolution_note,
      snap.progress_notes ?? null,
      snap.citizen_verification_status ?? "none",
      snap.assigned_org,
      snap.assigned_team,
      snap.department_name,
      snap.created_at,
      snap.updated_at,
    );
}

export function createComplaint(citizenId: string, input: ComplaintInput): Complaint {
  const idempKey = input.idempotency_key?.trim().slice(0, 80) || null;
  if (idempKey) {
    const existingByIdemp = getDb()
      .prepare("SELECT * FROM complaints WHERE idempotency_key = ? AND citizen_id = ?")
      .get(idempKey, citizenId) as Row | undefined;
    if (existingByIdemp) {
      return toComplaint(existingByIdemp);
    }
  }
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const id = generateReferenceId();
  const slaDays = CATEGORY_SLA[input.category]?.maxDays ?? 5;
  const deadlineAt = new Date(nowDate.getTime() + slaDays * 86_400_000).toISOString();
  const ward =
    input.ward?.trim().slice(0, 80) ||
    input.location.split(",")[0]?.trim().slice(0, 80) ||
    input.location;

  const config = getPolicyConfig();
  const existingPool = listComplaints();
  const clusterRoot = findClusterRoot(
    {
      category: input.category,
      location: input.location,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      createdAt: now,
    },
    existingPool,
    config,
  );

  const safetyRisk = detectSafetyRisk(input.description, input.safety_risk);
  const deptRow = getDb()
    .prepare("SELECT id, name FROM departments WHERE category = ? LIMIT 1")
    .get(input.category) as { id: string; name: string } | undefined;

  const priorityCalc = calculateSmartPriority({
    uniqueCitizenCount: 1,
    category: input.category,
    urgency: input.urgency,
    description: input.description,
    safetyRisk,
    createdAt: now,
    deadlineAt,
    config,
  });

  const initialHistory: ComplaintHistoryEntry[] = [
    {
      timestamp: now,
      actor: "Citizen",
      role: "citizen",
      action: "Complaint submitted",
      note: clusterRoot
        ? `${input.category} reported at ${input.location} (clustered with ${clusterRoot.id})`
        : `${input.category} reported at ${input.location}`,
    },
  ];

  getDb()
    .prepare(
      `INSERT INTO complaints
        (id, citizen_id, language, category, description, location, duration, urgency,
         status, resolution_note, photos, ward, priority_score, priority_level, safety_risk,
         department_id, department_name, current_authority_level, next_action_required,
         parent_complaint_id, cluster_id, unique_citizen_count, lat, lng,
         deadline_at, citizen_email, idempotency_key, history, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, ?, ?, ?, ?, ?, ?, 'Level 2 · Ward Officer', 'Ward officer review & team assignment', ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      citizenId,
      input.language,
      input.category,
      input.description,
      input.location,
      input.duration,
      input.urgency,
      JSON.stringify(input.photos),
      ward,
      priorityCalc.score,
      priorityCalc.level,
      safetyRisk ? 1 : 0,
      deptRow?.id ?? null,
      deptRow?.name ?? CATEGORY_SLA[input.category]?.department.en ?? null,
      clusterRoot ? clusterRoot.id : null,
      clusterRoot ? clusterRoot.cluster_id || clusterRoot.id : id,
      input.lat ?? null,
      input.lng ?? null,
      deadlineAt,
      input.citizen_email ?? null,
      idempKey,
      JSON.stringify(initialHistory),
      now,
      now,
    );

  // Update cluster root's unique citizen count & smart priority without inflating for same citizen
  if (clusterRoot) {
    const clusterRows = getDb()
      .prepare(
        "SELECT DISTINCT citizen_id FROM complaints WHERE id = ? OR parent_complaint_id = ?",
      )
      .all(clusterRoot.id, clusterRoot.id) as Array<{ citizen_id: string }>;
    const uniqueCount = Math.max(1, clusterRows.length);

    getDb()
      .prepare(
        `INSERT INTO duplicate_links (parent_id, child_id, confidence, status, reason, reviewed_by, created_at, updated_at)
         VALUES (?, ?, 0.9, 'linked', ?, 'Smart Cluster Engine', ?, ?)
         ON CONFLICT(child_id) DO NOTHING`,
      )
      .run(
        clusterRoot.id,
        id,
        `Auto-clustered (${input.category} at ${ward})`,
        now,
        now,
      );

    const rootPriority = calculateSmartPriority({
      uniqueCitizenCount: uniqueCount,
      category: clusterRoot.category,
      urgency: clusterRoot.urgency,
      description: clusterRoot.description,
      safetyRisk: clusterRoot.safety_risk || safetyRisk,
      createdAt: clusterRoot.created_at,
      deadlineAt: clusterRoot.deadline_at,
      escalatedAt: clusterRoot.escalated_at,
      config,
    });

    if (!clusterRoot.priority_override_reason) {
      getDb()
        .prepare(
          "UPDATE complaints SET supporting_count = ?, unique_citizen_count = ?, priority_score = ?, priority_level = ?, safety_risk = MAX(safety_risk, ?), updated_at = ? WHERE id = ?",
        )
        .run(
          uniqueCount,
          uniqueCount,
          rootPriority.score,
          rootPriority.level,
          safetyRisk ? 1 : 0,
          now,
          clusterRoot.id,
        );
    } else {
      getDb()
        .prepare(
          "UPDATE complaints SET supporting_count = ?, unique_citizen_count = ?, updated_at = ? WHERE id = ?",
        )
        .run(uniqueCount, uniqueCount, now, clusterRoot.id);
    }
  }

  addNotification({
    recipientId: citizenId,
    complaintId: id,
    eventType: "complaint_submitted",
    message: `Complaint ${id} submitted (${input.category} at ${input.location}).`,
  });

  // Notify authority intake queue so new complaints appear in Authority Notifications
  for (const authTarget of ["admin", "supervisor", "Municipal Administration — Demo", "auth-ward-vashi"]) {
    addNotification({
      recipientId: authTarget,
      complaintId: id,
      eventType: "new_complaint",
      message: `New complaint ${id}: ${input.category} at ${input.location} (${priorityCalc.level} priority).`,
    });
  }

  const created = getComplaint(id);
  if (!created) throw new Error("Complaint could not be saved");
  return created;
}

export function updateComplaintStatus(
  id: string,
  status: Status,
  resolutionNote: string | null,
): Complaint | null {
  return updateAuthorityAction(id, {
    status,
    resolutionNote,
    actor: "Authority Officer",
    actorRole: "municipal",
  });
}

export function updateAuthorityAction(
  id: string,
  input: {
    status: Status;
    assignedOrg?: string | null;
    assignedOrgId?: string | null;
    assignedOfficerId?: string | null;
    assignedOfficerName?: string | null;
    assignedRole?: "municipal" | "ngo" | "officer" | "supervisor" | "org_admin" | "system_admin" | "admin" | null;
    progressNotes?: string | null;
    resolutionNote?: string | null;
    authorityPhotos?: string[];
    priorityScore?: number;
    actor?: string;
    actorRole?: DemoRole | "org_admin" | "system_admin";
  },
): Complaint | null {
  const existing = getComplaint(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextAssignedOrg =
    input.assignedOrg !== undefined ? input.assignedOrg : existing.assigned_org;
  const nextAssignedOrgId =
    input.assignedOrgId !== undefined ? input.assignedOrgId : existing.assigned_org_id;
  const nextOfficerId =
    input.assignedOfficerId !== undefined ? input.assignedOfficerId : existing.assigned_officer_id;
  const nextOfficerName =
    input.assignedOfficerName !== undefined
      ? input.assignedOfficerName
      : existing.assigned_officer_name;
  const nextAssignedRole =
    input.assignedRole !== undefined ? input.assignedRole : existing.assigned_role;
  const nextProgress =
    input.progressNotes !== undefined ? input.progressNotes : existing.progress_notes;
  const nextResolution =
    input.resolutionNote !== undefined ? input.resolutionNote : existing.resolution_note;
  const nextAuthPhotos =
    input.authorityPhotos !== undefined ? input.authorityPhotos : existing.authority_photos;
  const nextPriority =
    input.priorityScore !== undefined ? input.priorityScore : existing.priority_score;

  const isMarkingResolved = input.status === "awaiting_verification";
  const nextAuthResolvedAt = isMarkingResolved ? now : existing.authority_resolved_at;
  const nextVerificationStatus: VerificationStatus = isMarkingResolved
    ? "pending"
    : input.status === "resolved"
      ? "verified"
      : input.status === "disputed"
        ? "disputed"
        : existing.citizen_verification_status;

  const historyEntry: ComplaintHistoryEntry = {
    timestamp: now,
    actor: input.actor || nextAssignedOrg || "Authority Console",
    role: (input.actorRole as DemoRole) || "municipal",
    action: `Status changed to ${input.status.replace(/_/g, " ")}`,
    note: nextResolution || nextProgress || undefined,
  };
  const nextHistory = [...existing.history, historyEntry];

  getDb()
    .prepare(
      `UPDATE complaints SET
        status = ?,
        assigned_org = ?,
        assigned_org_id = ?,
        assigned_officer_id = ?,
        assigned_officer_name = ?,
        assigned_role = ?,
        progress_notes = ?,
        resolution_note = ?,
        authority_photos = ?,
        authority_resolved_at = ?,
        citizen_verification_status = ?,
        priority_score = ?,
        history = ?,
        updated_at = ?
      WHERE id = ?`,
    )
    .run(
      input.status,
      nextAssignedOrg,
      nextAssignedOrgId,
      nextOfficerId,
      nextOfficerName,
      nextAssignedRole,
      nextProgress,
      nextResolution,
      JSON.stringify(nextAuthPhotos),
      nextAuthResolvedAt,
      nextVerificationStatus,
      nextPriority,
      JSON.stringify(nextHistory),
      now,
      id,
    );

  if (input.status === "awaiting_verification") {
    addNotification({
      recipientId: existing.citizen_id,
      complaintId: id,
      eventType: "verification_requested",
      message: `Work marked complete for ${id}. Please check and verify whether the problem is fixed.`,
    });
  } else if (input.status !== existing.status) {
    addNotification({
      recipientId: existing.citizen_id,
      complaintId: id,
      eventType: "status_updated",
      message: `Update on ${id}: status is now ${input.status.replace(/_/g, " ")}.${nextProgress ? ` ${nextProgress}` : ""}`,
    });
  }

  return getComplaint(id);
}

export function submitCitizenVerification(
  id: string,
  input: {
    decision: "verified" | "partially_resolved" | "evidence_mismatch" | "disputed";
    note?: string | null;
    photo?: string | null;
  },
): Complaint | null {
  const existing = getComplaint(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextStatus: Status =
    input.decision === "verified"
      ? "resolved"
      : input.decision === "partially_resolved"
        ? "reopened"
        : "disputed";
  const nextVerificationStatus: VerificationStatus = input.decision;

  const actionLabels: Record<typeof input.decision, string> = {
    verified: "Citizen verified resolution (Yes, Resolved)",
    partially_resolved: "Citizen marked Partially Resolved (Reopened)",
    evidence_mismatch: "Citizen reported evidence does not match the issue (Disputed)",
    disputed: "Citizen disputed resolution (No, Still Exists)",
  };

  const historyEntry: ComplaintHistoryEntry = {
    timestamp: now,
    actor: "Citizen",
    role: "citizen",
    action: actionLabels[input.decision],
    note: input.note?.trim() || undefined,
  };
  const nextHistory = [...existing.history, historyEntry];

  getDb()
    .prepare(
      `UPDATE complaints SET
        status = ?,
        citizen_verification_status = ?,
        citizen_dispute_note = ?,
        citizen_verification_photo = COALESCE(?, citizen_verification_photo),
        citizen_verified_at = ?,
        history = ?,
        updated_at = ?
      WHERE id = ?`,
    )
    .run(
      nextStatus,
      nextVerificationStatus,
      input.note?.trim() || existing.citizen_dispute_note,
      input.photo ?? null,
      now,
      JSON.stringify(nextHistory),
      now,
      id,
    );

  addNotification({
    recipientId: existing.assigned_org || "authority",
    complaintId: id,
    eventType: input.decision === "verified" ? "complaint_verified" : "citizen_disputed",
    message: actionLabels[input.decision],
  });

  return getComplaint(id);
}

export function appendComplaintHistory(
  id: string,
  entry: Omit<ComplaintHistoryEntry, "timestamp">,
): Complaint | null {
  const existing = getComplaint(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const nextHistory = [...existing.history, { ...entry, timestamp: now }];
  getDb()
    .prepare("UPDATE complaints SET history = ?, updated_at = ? WHERE id = ?")
    .run(JSON.stringify(nextHistory), now, id);
  return getComplaint(id);
}

export function complaintStats(complaints: Complaint[]) {
  return {
    total: complaints.length,
    pending: complaints.filter(
      (item) =>
        item.status === "pending" ||
        item.status === "assigned" ||
        item.status === "reopened",
    ).length,
    in_progress: complaints.filter((item) => item.status === "in_progress").length,
    marked_resolved: complaints.filter(
      (item) =>
        item.status === "awaiting_verification" || item.status === "resolved",
    ).length,
    awaiting_verification: complaints.filter(
      (item) => item.status === "awaiting_verification",
    ).length,
    resolved: complaints.filter((item) => item.status === "resolved").length,
    disputed: complaints.filter(
      (item) => item.status === "disputed" || item.status === "under_review",
    ).length,
  };
}

function generateReferenceId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let code = "";
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const id = `NB-${new Date().getFullYear()}-${code}`;
    const exists = getDb().prepare("SELECT 1 FROM complaints WHERE id = ?").get(id);
    if (!exists) return id;
  }
  return `NB-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

// ── Rate Limiting (SQLite-persisted across restarts) ──────────────────────────
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const db = getDb();
  const row = db
    .prepare("SELECT count, reset_at FROM rate_limits WHERE key = ?")
    .get(key) as { count: number; reset_at: number } | undefined;

  if (!row || now > row.reset_at) {
    const resetAt = now + windowMs;
    db.prepare(
      "INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = ?",
    ).run(key, resetAt, resetAt);
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (row.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: row.reset_at };
  }

  const nextCount = row.count + 1;
  db.prepare("UPDATE rate_limits SET count = ? WHERE key = ?").run(nextCount, key);
  return { allowed: true, remaining: Math.max(0, limit - nextCount), resetAt: row.reset_at };
}

// ── Audit Logging ─────────────────────────────────────────────────────────────
export function recordAuditLog(input: {
  actor: string;
  role: string;
  action: string;
  targetId?: string | null;
  details?: string | null;
}) {
  getDb()
    .prepare(
      "INSERT INTO audit_logs (actor, role, action, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      input.actor,
      input.role,
      input.action,
      input.targetId ?? null,
      input.details ?? null,
      new Date().toISOString(),
    );
}

export function listAuditLogs(limit = 50) {
  return getDb()
    .prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?")
    .all(limit) as Array<{
    id: number;
    actor: string;
    role: string;
    action: string;
    target_id: string | null;
    details: string | null;
    created_at: string;
  }>;
}

// ── Notifications ─────────────────────────────────────────────────────────────
export function addNotification(input: {
  recipientId: string;
  complaintId: string;
  eventType: string;
  message: string;
}) {
  const recentDup = getDb()
    .prepare(
      `SELECT id FROM notifications
       WHERE recipient_id = ? AND complaint_id = ? AND event_type = ? AND message = ?
       ORDER BY id DESC LIMIT 1`,
    )
    .get(input.recipientId, input.complaintId, input.eventType, input.message);
  if (recentDup) return;

  getDb()
    .prepare(
      "INSERT INTO notifications (recipient_id, complaint_id, event_type, message, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)",
    )
    .run(
      input.recipientId,
      input.complaintId,
      input.eventType,
      input.message,
      new Date().toISOString(),
    );
}

export function listNotifications(recipientId?: string | string[], limit = 30) {
  if (Array.isArray(recipientId)) {
    const clean = recipientId.filter((x) => typeof x === "string" && x.length > 0);
    if (clean.length === 0) return [];
    const placeholders = clean.map(() => "?").join(", ");
    return getDb()
      .prepare(`SELECT * FROM notifications WHERE recipient_id IN (${placeholders}) ORDER BY id DESC LIMIT ?`)
      .all(...clean, limit) as Array<{
      id: number;
      recipient_id: string;
      complaint_id: string;
      event_type: string;
      message: string;
      is_read: number;
      created_at: string;
    }>;
  }
  if (recipientId) {
    return getDb()
      .prepare("SELECT * FROM notifications WHERE recipient_id = ? ORDER BY id DESC LIMIT ?")
      .all(recipientId, limit) as Array<{
      id: number;
      recipient_id: string;
      complaint_id: string;
      event_type: string;
      message: string;
      is_read: number;
      created_at: string;
    }>;
  }
  return getDb()
    .prepare("SELECT * FROM notifications ORDER BY id DESC LIMIT ?")
    .all(limit) as Array<{
    id: number;
    recipient_id: string;
    complaint_id: string;
    event_type: string;
    message: string;
    is_read: number;
    created_at: string;
  }>;
}

export function markNotificationRead(id: number) {
  getDb().prepare("UPDATE notifications SET is_read = 1 WHERE id = ?").run(id);
}

// ── Duplicate Links ───────────────────────────────────────────────────────────
export function linkDuplicateComplaint(input: {
  parentId: string;
  childId: string;
  confidence: number;
  reason: string;
  reviewedBy: string;
}) {
  const db = getDb();
  const now = new Date().toISOString();
  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO duplicate_links (parent_id, child_id, confidence, status, reason, reviewed_by, created_at, updated_at)
       VALUES (?, ?, ?, 'linked', ?, ?, ?, ?)
       ON CONFLICT(child_id) DO UPDATE SET parent_id = ?, confidence = ?, status = 'linked', reason = ?, reviewed_by = ?, updated_at = ?`,
    ).run(
      input.parentId,
      input.childId,
      input.confidence,
      input.reason,
      input.reviewedBy,
      now,
      now,
      input.parentId,
      input.confidence,
      input.reason,
      input.reviewedBy,
      now,
    );
    db.prepare("UPDATE complaints SET parent_complaint_id = ?, updated_at = ? WHERE id = ?").run(
      input.parentId,
      now,
      input.childId,
    );
    const countRow = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM duplicate_links WHERE parent_id = ? AND status = 'linked'",
      )
      .get(input.parentId) as { cnt: number };
    const totalSupport = 1 + (countRow?.cnt ?? 0);
    db.prepare(
      "UPDATE complaints SET supporting_count = ?, priority_score = MAX(priority_score, ?), updated_at = ? WHERE id = ?",
    ).run(totalSupport, Math.min(10, totalSupport + 1), now, input.parentId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function separateDuplicateComplaint(childId: string, reviewedBy: string) {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare("SELECT parent_id FROM duplicate_links WHERE child_id = ?")
    .get(childId) as { parent_id: string } | undefined;

  db.exec("BEGIN");
  try {
    db.prepare(
      "UPDATE duplicate_links SET status = 'false_match', reviewed_by = ?, updated_at = ? WHERE child_id = ?",
    ).run(reviewedBy, now, childId);
    db.prepare("UPDATE complaints SET parent_complaint_id = NULL, updated_at = ? WHERE id = ?").run(
      now,
      childId,
    );
    if (existing?.parent_id) {
      const countRow = db
        .prepare(
          "SELECT COUNT(*) as cnt FROM duplicate_links WHERE parent_id = ? AND status = 'linked'",
        )
        .get(existing.parent_id) as { cnt: number };
      db.prepare("UPDATE complaints SET supporting_count = ?, updated_at = ? WHERE id = ?").run(
        1 + (countRow?.cnt ?? 0),
        now,
        existing.parent_id,
      );
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function listDuplicateLinks(parentId?: string) {
  if (parentId) {
    return getDb()
      .prepare("SELECT * FROM duplicate_links WHERE parent_id = ? OR child_id = ? ORDER BY id DESC")
      .all(parentId, parentId) as Array<{
      id: number;
      parent_id: string;
      child_id: string;
      confidence: number;
      status: string;
      reason: string | null;
      reviewed_by: string | null;
      created_at: string;
      updated_at: string;
    }>;
  }
  return getDb().prepare("SELECT * FROM duplicate_links ORDER BY id DESC").all() as Array<{
    id: number;
    parent_id: string;
    child_id: string;
    confidence: number;
    status: string;
    reason: string | null;
    reviewed_by: string | null;
    created_at: string;
    updated_at: string;
  }>;
}

// ── Escalations (Idempotent via UNIQUE(complaint_id, level)) ──────────────────
export function createEscalationIfMissing(input: {
  complaintId: string;
  level: number;
  escalatedTo: string;
  reason: string;
}): boolean {
  const db = getDb();
  const exists = db
    .prepare("SELECT 1 FROM escalations WHERE complaint_id = ? AND level = ?")
    .get(input.complaintId, input.level);
  if (exists) return false;

  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO escalations (complaint_id, level, escalated_to, reason, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(input.complaintId, input.level, input.escalatedTo, input.reason, now);
  db.prepare("UPDATE complaints SET escalated_at = ?, updated_at = ? WHERE id = ?").run(
    now,
    now,
    input.complaintId,
  );
  return true;
}

export function listEscalations(complaintId?: string) {
  if (complaintId) {
    return getDb()
      .prepare("SELECT * FROM escalations WHERE complaint_id = ? ORDER BY level ASC")
      .all(complaintId) as Array<{
      id: number;
      complaint_id: string;
      level: number;
      escalated_to: string;
      reason: string;
      created_at: string;
    }>;
  }
  return getDb().prepare("SELECT * FROM escalations ORDER BY id DESC").all() as Array<{
    id: number;
    complaint_id: string;
    level: number;
    escalated_to: string;
    reason: string;
    created_at: string;
  }>;
}

export function saveResearchEvaluation(input: {
  suite: string;
  datasetSize: number;
  metricsJson: string;
  notes?: string;
  createdBy: string;
}) {
  getDb()
    .prepare(
      "INSERT INTO research_evaluations (suite, dataset_size, metrics_json, notes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      input.suite,
      input.datasetSize,
      input.metricsJson,
      input.notes ?? null,
      input.createdBy,
      new Date().toISOString(),
    );
}

export function listResearchEvaluations(limit = 20) {
  return getDb()
    .prepare("SELECT * FROM research_evaluations ORDER BY id DESC LIMIT ?")
    .all(limit) as Array<{
    id: number;
    suite: string;
    dataset_size: number;
    metrics_json: string;
    notes: string | null;
    created_by: string;
    created_at: string;
  }>;
}

export interface EmailDeliveryRow {
  id: number;
  event_key: string;
  complaint_id: string;
  recipient_email: string;
  event_type: string;
  subject: string;
  body_text: string;
  status: "queued" | "sent" | "failed";
  provider: string;
  attempts: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export function listEmailDeliveries(complaintId?: string, limit = 30): EmailDeliveryRow[] {
  if (complaintId) {
    return getDb()
      .prepare("SELECT * FROM email_deliveries WHERE complaint_id = ? ORDER BY id DESC LIMIT ?")
      .all(complaintId, limit) as EmailDeliveryRow[];
  }
  return getDb()
    .prepare("SELECT * FROM email_deliveries ORDER BY id DESC LIMIT ?")
    .all(limit) as EmailDeliveryRow[];
}

// ── Users, Sessions & Auth Tokens ─────────────────────────────────────────────
export interface UserRecord {
  id: string;
  full_name: string;
  email: string;
  mobile: string | null;
  password_hash: string;
  role: string;
  org_id: string | null;
  organisation_name: string | null;
  designation: string | null;
  assigned_ward: string | null;
  preferred_language: string;
  email_verified: number;
  active?: number;
  supervisor_id?: string | null;
  team_id?: string | null;
  created_at: string;
  updated_at: string;
}

export function setUserActive(userId: string, active: boolean): UserRecord | null {
  const existing = getUserById(userId);
  if (!existing) return null;
  getDb()
    .prepare("UPDATE users SET active = ?, updated_at = ? WHERE id = ?")
    .run(active ? 1 : 0, new Date().toISOString(), userId);
  return getUserById(userId);
}

export function getUserByEmail(email: string): UserRecord | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as UserRecord | undefined;
  return row ?? null;
}

export function getUserById(id: string): UserRecord | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(id) as UserRecord | undefined;
  return row ?? null;
}

export function createUserRecord(input: {
  id?: string;
  fullName: string;
  email: string;
  mobile?: string | null;
  passwordHash: string;
  role: string;
  orgId?: string | null;
  organisationName?: string | null;
  designation?: string | null;
  assignedWard?: string | null;
  preferredLanguage?: string;
  emailVerified?: boolean;
  supervisorId?: string | null;
  teamId?: string | null;
  active?: boolean;
  permissions?: string | null;
}): UserRecord {
  const now = new Date().toISOString();
  const id = input.id || `usr-${crypto.randomUUID()}`;
  getDb()
    .prepare(
      `INSERT INTO users
        (id, full_name, email, mobile, password_hash, role, org_id, organisation_name, designation, assigned_ward, supervisor_id, team_id, active, permissions, preferred_language, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.fullName.trim(),
      input.email.trim().toLowerCase(),
      input.mobile?.trim() || null,
      input.passwordHash,
      input.role,
      input.orgId ?? null,
      input.organisationName ?? null,
      input.designation ?? null,
      input.assignedWard ?? null,
      input.supervisorId ?? null,
      input.teamId ?? null,
      input.active === false ? 0 : 1,
      input.permissions ?? null,
      input.preferredLanguage ?? "en",
      input.emailVerified ? 1 : 0,
      now,
      now,
    );
  return getUserById(id)!;
}

export function updateUserProfile(
  id: string,
  patch: { fullName?: string; mobile?: string | null; preferredLanguage?: string },
): UserRecord | null {
  const existing = getUserById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      "UPDATE users SET full_name = ?, mobile = ?, preferred_language = ?, updated_at = ? WHERE id = ?",
    )
    .run(
      patch.fullName?.trim() || existing.full_name,
      patch.mobile !== undefined ? patch.mobile : existing.mobile,
      patch.preferredLanguage || existing.preferred_language,
      now,
      id,
    );
  return getUserById(id);
}

export function updateUserPassword(id: string, passwordHash: string) {
  getDb()
    .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .run(passwordHash, new Date().toISOString(), id);
}

export function listUsersByOrg(orgId?: string | null) {
  const rows = orgId
    ? (getDb()
        .prepare("SELECT id, full_name, email, role, org_id, organisation_name, designation, assigned_ward FROM users WHERE org_id = ?")
        .all(orgId) as Array<Partial<UserRecord>>)
    : (getDb()
        .prepare("SELECT id, full_name, email, role, org_id, organisation_name, designation, assigned_ward FROM users WHERE role != 'citizen'")
        .all() as Array<Partial<UserRecord>>);
  return rows;
}

export function createSessionRecord(input: {
  nonce: string;
  userId: string;
  role: string;
  orgId: string | null;
  expiresAt: number;
}) {
  getDb()
    .prepare(
      "INSERT INTO sessions (nonce, user_id, role, org_id, expires_at, revoked, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
    )
    .run(
      input.nonce,
      input.userId,
      input.role,
      input.orgId,
      input.expiresAt,
      new Date().toISOString(),
    );
}

export function isSessionActive(nonce: string): boolean {
  const row = getDb()
    .prepare("SELECT revoked, expires_at FROM sessions WHERE nonce = ?")
    .get(nonce) as { revoked: number; expires_at: number } | undefined;
  if (!row) return true; // Backward compat for stateless demo tokens without DB row
  return row.revoked === 0 && Date.now() <= row.expires_at;
}

export function revokeSession(nonce: string) {
  getDb().prepare("UPDATE sessions SET revoked = 1 WHERE nonce = ?").run(nonce);
}

export function createPasswordResetToken(userId: string): string {
  const raw = crypto.randomBytes(24).toString("hex");
  const hash = crypto.createHash("sha256").update(raw).digest("hex");
  const expiresAt = Date.now() + 1000 * 60 * 30; // 30 minutes
  getDb()
    .prepare(
      "INSERT INTO password_reset_tokens (token_hash, user_id, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)",
    )
    .run(hash, userId, expiresAt, new Date().toISOString());
  return raw;
}

export function consumePasswordResetToken(rawToken: string): string | null {
  const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const row = getDb()
    .prepare("SELECT user_id, expires_at, used FROM password_reset_tokens WHERE token_hash = ?")
    .get(hash) as { user_id: string; expires_at: number; used: number } | undefined;
  if (!row || row.used !== 0 || Date.now() > row.expires_at) return null;
  getDb().prepare("UPDATE password_reset_tokens SET used = 1 WHERE token_hash = ?").run(hash);
  return row.user_id;
}

export function createEmailVerificationToken(userId: string): string {
  const raw = crypto.randomBytes(24).toString("hex");
  const hash = crypto.createHash("sha256").update(raw).digest("hex");
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24; // 24 hours
  getDb()
    .prepare(
      "INSERT INTO email_verification_tokens (token_hash, user_id, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)",
    )
    .run(hash, userId, expiresAt, new Date().toISOString());
  return raw;
}

export function consumeEmailVerificationToken(rawToken: string): boolean {
  const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const row = getDb()
    .prepare("SELECT user_id, expires_at, used FROM email_verification_tokens WHERE token_hash = ?")
    .get(hash) as { user_id: string; expires_at: number; used: number } | undefined;
  if (!row || row.used !== 0 || Date.now() > row.expires_at) return false;
  getDb().prepare("UPDATE email_verification_tokens SET used = 1 WHERE token_hash = ?").run(hash);
  getDb().prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    row.user_id,
  );
  return true;
}

export function reassignCitizenComplaints(fromCitizenId: string, toCitizenId: string) {
  if (!fromCitizenId || !toCitizenId || fromCitizenId === toCitizenId) return;
  if (fromCitizenId === "demo-citizen") return;
  getDb()
    .prepare("UPDATE complaints SET citizen_id = ?, updated_at = ? WHERE citizen_id = ?")
    .run(toCitizenId, new Date().toISOString(), fromCitizenId);
}

// ── Policy Config (Priority Thresholds & Escalation Deadlines) ───────────────
export function getPolicyConfig(): PolicyConfig {
  const row = getDb()
    .prepare("SELECT * FROM policy_config WHERE id = 1")
    .get() as PolicyConfig | undefined;
  return row ? { ...row } : { ...DEFAULT_POLICY_CONFIG };
}

export function updatePolicyConfig(
  patch: Partial<Omit<PolicyConfig, "updated_at">>,
  updatedBy: string,
): PolicyConfig {
  const current = getPolicyConfig();
  const next: PolicyConfig = {
    normal_max: Math.max(1, Math.min(20, patch.normal_max ?? current.normal_max)),
    medium_max: Math.max(5, Math.min(50, patch.medium_max ?? current.medium_max)),
    high_max: Math.max(10, Math.min(200, patch.high_max ?? current.high_max)),
    cluster_radius_meters: Math.max(25, Math.min(2000, patch.cluster_radius_meters ?? current.cluster_radius_meters)),
    cluster_window_days: Math.max(1, Math.min(60, patch.cluster_window_days ?? current.cluster_window_days)),
    ward_response_hours: Math.max(1, Math.min(168, patch.ward_response_hours ?? current.ward_response_hours)),
    supervisor_response_hours: Math.max(2, Math.min(336, patch.supervisor_response_hours ?? current.supervisor_response_hours)),
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  };
  getDb()
    .prepare(
      `INSERT INTO policy_config
        (id, normal_max, medium_max, high_max, cluster_radius_meters, cluster_window_days, ward_response_hours, supervisor_response_hours, updated_by, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
        normal_max = ?, medium_max = ?, high_max = ?, cluster_radius_meters = ?,
        cluster_window_days = ?, ward_response_hours = ?, supervisor_response_hours = ?,
        updated_by = ?, updated_at = ?`,
    )
    .run(
      next.normal_max,
      next.medium_max,
      next.high_max,
      next.cluster_radius_meters,
      next.cluster_window_days,
      next.ward_response_hours,
      next.supervisor_response_hours,
      next.updated_by,
      next.updated_at,
      next.normal_max,
      next.medium_max,
      next.high_max,
      next.cluster_radius_meters,
      next.cluster_window_days,
      next.ward_response_hours,
      next.supervisor_response_hours,
      next.updated_by,
      next.updated_at,
    );
  return next;
}

// ── Departments, Wards & Organisations ───────────────────────────────────────
export function listDepartments(): Department[] {
  const rows = getDb()
    .prepare("SELECT * FROM departments ORDER BY name ASC")
    .all() as Department[];
  return rows.map((r) => ({ ...r }));
}

export function listWards() {
  const rows = getDb()
    .prepare("SELECT * FROM wards ORDER BY name ASC")
    .all() as Array<{ id: string; name: string; zone: string; created_at: string }>;
  return rows.map((r) => ({ ...r }));
}

export function listOrganisations() {
  const rows = getDb()
    .prepare("SELECT * FROM organisations ORDER BY name ASC")
    .all() as Array<{ id: string; name: string; type: string; created_at: string }>;
  return rows.map((r) => ({ ...r }));
}

// ── Structured Work Assignments ──────────────────────────────────────────────
export function listTeams(orgId?: string): Array<{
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
}> {
  if (orgId) {
    return getDb()
      .prepare("SELECT * FROM teams WHERE org_id = ? ORDER BY name ASC")
      .all(orgId) as Array<{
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
    }>;
  }
  return getDb()
    .prepare("SELECT * FROM teams ORDER BY name ASC")
    .all() as Array<{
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
  }>;
}

export function createTeam(input: {
  name: string;
  orgId: string;
  departmentId?: string | null;
  jurisdiction?: string;
  supervisorId?: string | null;
  supervisorName?: string | null;
  categories?: string[];
}) {
  const id = `TEAM-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO teams (id, name, org_id, department_id, jurisdiction, supervisor_id, supervisor_name, categories, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    )
    .run(
      id,
      input.name,
      input.orgId,
      input.departmentId ?? null,
      input.jurisdiction || "All",
      input.supervisorId ?? null,
      input.supervisorName ?? null,
      JSON.stringify(input.categories ?? []),
      now,
    );
  return { id, name: input.name, org_id: input.orgId, created_at: now };
}

export function createAssignment(input: {
  complaintId: string;
  orgId: string | null;
  orgName: string;
  departmentId?: string | null;
  departmentName?: string | null;
  teamOrOfficerId?: string | null;
  teamOrOfficerName?: string | null;
  assignedById: string;
  assignedByName: string;
  assignedByRole: string;
  status: AssignmentStatus;
  expectedCompletionAt?: string | null;
  notes?: string | null;
  rejectionReason?: string | null;
}): Complaint | null {
  const existing = getComplaint(input.complaintId);
  if (!existing) return null;

  const now = new Date().toISOString();
  const db = getDb();

  db.prepare(
    `INSERT INTO complaint_assignments
      (complaint_id, org_id, org_name, department_id, department_name, team_or_officer_id, team_or_officer_name,
       assigned_by_id, assigned_by_name, assigned_by_role, status, expected_completion_at, notes, rejection_reason, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.complaintId,
    input.orgId,
    input.orgName,
    input.departmentId ?? existing.department_id,
    input.departmentName ?? existing.department_name,
    input.teamOrOfficerId ?? null,
    input.teamOrOfficerName ?? null,
    input.assignedById,
    input.assignedByName,
    input.assignedByRole,
    input.status,
    input.expectedCompletionAt ?? null,
    input.notes ?? null,
    input.rejectionReason ?? null,
    now,
    now,
  );

  let nextComplaintStatus: Status = existing.status;
  if (input.status === "assigned" || input.status === "accepted" || input.status === "transferred") {
    nextComplaintStatus = "assigned";
  } else if (input.status === "in_progress") {
    nextComplaintStatus = "in_progress";
  } else if (input.status === "rejected") {
    nextComplaintStatus = "under_review";
  } else if (input.status === "evidence_submitted") {
    nextComplaintStatus = "awaiting_verification";
  }

  const actionSummary =
    input.status === "rejected"
      ? `Assignment rejected: ${input.rejectionReason || "Reason provided"}`
      : input.status === "accepted"
        ? `Assignment accepted by ${input.teamOrOfficerName || input.orgName}`
        : input.status === "transferred"
          ? `Transferred to ${input.departmentName || input.orgName}`
          : input.status === "info_requested"
            ? `More information requested`
            : `Assigned to ${input.teamOrOfficerName || input.departmentName || input.orgName}`;

  const nextHistory: ComplaintHistoryEntry[] = [
    ...existing.history,
    {
      timestamp: now,
      actor: input.assignedByName,
      role: (input.assignedByRole as DemoRole) || "municipal",
      action: actionSummary,
      note: input.notes || input.rejectionReason || undefined,
    },
  ];

  db.prepare(
    `UPDATE complaints SET
      status = ?,
      assigned_org = ?,
      assigned_org_id = ?,
      department_id = ?,
      department_name = ?,
      assigned_officer_id = ?,
      assigned_officer_name = ?,
      assigned_team = ?,
      assignment_status = ?,
      rejection_reason = ?,
      expected_completion_at = COALESCE(?, expected_completion_at),
      acknowledged_at = COALESCE(acknowledged_at, ?),
      accepted_at = CASE WHEN ? = 'accepted' THEN COALESCE(accepted_at, ?) ELSE accepted_at END,
      first_progress_at = CASE WHEN ? = 'in_progress' THEN COALESCE(first_progress_at, ?) ELSE first_progress_at END,
      next_action_required = ?,
      history = ?,
      updated_at = ?
     WHERE id = ?`,
  ).run(
    nextComplaintStatus,
    input.orgName,
    input.orgId,
    input.departmentId ?? existing.department_id,
    input.departmentName ?? existing.department_name,
    input.teamOrOfficerId ?? existing.assigned_officer_id,
    input.teamOrOfficerName ?? existing.assigned_officer_name,
    input.teamOrOfficerName ?? existing.assigned_team,
    input.status,
    input.rejectionReason ?? null,
    input.expectedCompletionAt ?? null,
    now,
    input.status,
    now,
    input.status,
    now,
    input.status === "rejected"
      ? "Supervisor review & reassignment required"
      : input.status === "in_progress"
        ? "Field work in progress · upload completion evidence"
        : "Team to accept & begin work",
    JSON.stringify(nextHistory),
    now,
    input.complaintId,
  );

  // Notify citizen
  addNotification({
    recipientId: existing.citizen_id,
    complaintId: input.complaintId,
    eventType: input.status === "transferred" ? "complaint_reassigned" : "complaint_assigned",
    message: `${actionSummary} (${input.complaintId}).`,
  });

  // Notify newly assigned officer / team (Phase 5 mandatory assignment notification)
  if (input.teamOrOfficerId && input.teamOrOfficerId !== input.assignedById) {
    addNotification({
      recipientId: input.teamOrOfficerId,
      complaintId: input.complaintId,
      eventType: "task_assigned",
      message: `New work assigned to you: ${existing.category} complaint (${input.complaintId}) at ${existing.location} by ${input.assignedByName}.`,
    });
  }
  if (input.orgName && input.status !== "accepted" && input.status !== "in_progress") {
    addNotification({
      recipientId: input.orgName,
      complaintId: input.complaintId,
      eventType: "task_assigned",
      message: `New work assigned: ${existing.category} (${input.complaintId}) at ${existing.location} -> ${input.teamOrOfficerName || input.departmentName || input.orgName}.`,
    });
  }

  // Notify previous assignee on reassignment/transfer
  if (
    existing.assigned_officer_id &&
    input.teamOrOfficerId &&
    existing.assigned_officer_id !== input.teamOrOfficerId
  ) {
    addNotification({
      recipientId: existing.assigned_officer_id,
      complaintId: input.complaintId,
      eventType: "task_reassigned",
      message: `Complaint ${input.complaintId} was reassigned by ${input.assignedByName} to ${input.teamOrOfficerName || input.orgName}.`,
    });
  }

  return getComplaint(input.complaintId);
}

export function listAssignments(complaintId: string): ComplaintAssignment[] {
  const rows = getDb()
    .prepare("SELECT * FROM complaint_assignments WHERE complaint_id = ? ORDER BY id DESC")
    .all(complaintId) as ComplaintAssignment[];
  return rows.map((r) => ({ ...r }));
}

export function findNextHigherAuthority(input: {
  complaintId: string;
  currentOfficerId: string | null;
  currentOrgId: string | null;
  requestedBy?: string | null;
}): { userId: string; name: string; role: string; orgId: string | null } | null {
  const db = getDb();
  const priorEscalatedRows = db
    .prepare("SELECT escalated_to_user_id FROM escalations WHERE complaint_id = ? AND escalated_to_user_id IS NOT NULL")
    .all(input.complaintId) as Array<{ escalated_to_user_id: string }>;
  const excluded = new Set<string>(priorEscalatedRows.map((r) => r.escalated_to_user_id));
  if (input.currentOfficerId) excluded.add(input.currentOfficerId);
  if (input.requestedBy) excluded.add(input.requestedBy);

  type UserNode = {
    id: string;
    full_name: string;
    role: string;
    org_id: string | null;
    supervisor_id: string | null;
    active: number | null;
  };

  // 1. Walk up supervisor_id chain from currentOfficerId
  let cursorId = input.currentOfficerId;
  const visited = new Set<string>();
  while (cursorId && !visited.has(cursorId)) {
    visited.add(cursorId);
    const current = db
      .prepare("SELECT id, full_name, role, org_id, supervisor_id, active FROM users WHERE id = ?")
      .get(cursorId) as UserNode | undefined;
    const supId = current?.supervisor_id;
    if (!supId) break;
    const sup = db
      .prepare("SELECT id, full_name, role, org_id, supervisor_id, active FROM users WHERE id = ?")
      .get(supId) as UserNode | undefined;
    if (sup && (sup.active ?? 1) === 1 && !excluded.has(sup.id)) {
      return { userId: sup.id, name: sup.full_name, role: sup.role, orgId: sup.org_id };
    }
    cursorId = supId;
  }

  // 2. Fallback: find an active supervisor/zone_supervisor/admin in the hierarchy not in excluded
  const candidates = db
    .prepare(
      `SELECT id, full_name, role, org_id, supervisor_id, active
       FROM users
       WHERE role IN ('supervisor', 'zone_supervisor', 'org_admin', 'admin', 'system_admin')
         AND COALESCE(active, 1) = 1
       ORDER BY CASE role
         WHEN 'zone_supervisor' THEN 1
         WHEN 'supervisor' THEN 2
         WHEN 'org_admin' THEN 3
         WHEN 'admin' THEN 4
         ELSE 5
       END ASC`,
    )
    .all() as UserNode[];

  for (const cand of candidates) {
    if (!excluded.has(cand.id)) {
      return { userId: cand.id, name: cand.full_name, role: cand.role, orgId: cand.org_id };
    }
  }
  return null;
}

// ── Escalation Workflow (Preserves History & Audit Trail) ────────────────────
export function escalateComplaint(input: {
  complaintId: string;
  targetLevel: number;
  escalatedTo: string;
  reason: string;
  triggerType: string;
  requestedBy: string;
  requestedByRole: string;
  nextActionRequired?: string;
  deadlineHours?: number;
}): { escalated: boolean; complaint: Complaint | null } {
  const existing = getComplaint(input.complaintId);
  if (!existing) return { escalated: false, complaint: null };

  const db = getDb();
  const alreadyAtLevel = db
    .prepare("SELECT 1 FROM escalations WHERE complaint_id = ? AND level = ?")
    .get(input.complaintId, input.targetLevel);
  if (alreadyAtLevel) {
    return { escalated: false, complaint: existing };
  }

  const currentOfficerId = existing.escalated_to_user_id || existing.assigned_officer_id || null;
  const resolvedHigher = findNextHigherAuthority({
    complaintId: input.complaintId,
    currentOfficerId,
    currentOrgId: existing.assigned_org_id,
    requestedBy: input.requestedBy,
  });

  // Never route back to the same responsible officer
  const targetAuthorityLabel = resolvedHigher ? resolvedHigher.name : input.escalatedTo;
  const targetUserId = resolvedHigher ? resolvedHigher.userId : null;

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const fromAuthority =
    existing.assigned_officer_name ||
    existing.current_authority_level ||
    existing.assigned_org ||
    "Level 2 · Ward Officer";
  const deadlineAt = new Date(
    nowDate.getTime() + (input.deadlineHours ?? 24) * 3_600_000,
  ).toISOString();
  const nextAction =
    input.nextActionRequired ||
    `Higher authority (${targetAuthorityLabel}) review and reassignment required`;

  db.prepare(
    `INSERT INTO escalations
      (complaint_id, level, from_authority, escalated_to, reason, trigger_type, next_action_required, deadline_at, requested_by, escalated_to_user_id, previous_officer_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.complaintId,
    input.targetLevel,
    fromAuthority,
    targetAuthorityLabel,
    input.reason,
    input.triggerType,
    nextAction,
    deadlineAt,
    input.requestedBy,
    targetUserId,
    currentOfficerId,
    now,
  );

  const nextHistory: ComplaintHistoryEntry[] = [
    ...existing.history,
    {
      timestamp: now,
      actor: input.requestedBy,
      role: (input.requestedByRole as DemoRole) || "system",
      action: `Escalated to ${targetAuthorityLabel} (Level ${input.targetLevel})`,
      note: input.reason,
    },
  ];

  const nextStatus: Status =
    existing.status === "resolved" ? existing.status : "under_review";

  db.prepare(
    `UPDATE complaints SET
      status = ?,
      escalation_level = ?,
      previous_authority = ?,
      current_authority_level = ?,
      escalated_to_user_id = ?,
      escalation_reason = ?,
      next_action_required = ?,
      escalated_at = ?,
      deadline_at = ?,
      history = ?,
      updated_at = ?
     WHERE id = ?`,
  ).run(
    nextStatus,
    input.targetLevel,
    fromAuthority,
    targetAuthorityLabel,
    targetUserId,
    input.reason,
    nextAction,
    now,
    deadlineAt,
    JSON.stringify(nextHistory),
    now,
    input.complaintId,
  );

  addNotification({
    recipientId: existing.citizen_id,
    complaintId: input.complaintId,
    eventType: "complaint_escalated",
    message: `Your complaint ${input.complaintId} has been sent to a higher officer (${targetAuthorityLabel}) because of: ${input.reason}`,
  });

  if (targetUserId) {
    addNotification({
      recipientId: targetUserId,
      complaintId: input.complaintId,
      eventType: "escalation_received",
      message: `Escalation L${input.targetLevel} assigned to you: ${input.complaintId} (${existing.category} at ${existing.location}) — ${input.reason}`,
    });
  }

  addNotification({
    recipientId: input.targetLevel >= 2 ? "admin" : "supervisor",
    complaintId: input.complaintId,
    eventType: "complaint_escalated",
    message: `Escalation L${input.targetLevel}: ${input.complaintId} (${existing.category}) -> ${targetAuthorityLabel} — ${input.reason}`,
  });

  recordAuditLog({
    actor: input.requestedBy,
    role: input.requestedByRole,
    action: `escalation_level_${input.targetLevel}`,
    targetId: input.complaintId,
    details: `${input.triggerType} -> ${targetAuthorityLabel}: ${input.reason}`,
  });

  return { escalated: true, complaint: getComplaint(input.complaintId) };
}

export function listEscalationsFull(complaintId?: string): EscalationRecord[] {
  if (complaintId) {
    const rows = getDb()
      .prepare("SELECT * FROM escalations WHERE complaint_id = ? ORDER BY level ASC, id ASC")
      .all(complaintId) as EscalationRecord[];
    return rows.map((r) => ({ ...r }));
  }
  const rows = getDb()
    .prepare("SELECT * FROM escalations ORDER BY id DESC")
    .all() as EscalationRecord[];
  return rows.map((r) => ({ ...r }));
}

export function overrideComplaintPriority(
  id: string,
  level: PriorityLevel,
  reason: string,
  actor: string,
  actorRole: string,
): Complaint | null {
  const existing = getComplaint(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const score = priorityLevelToScore(level);
  const nextHistory: ComplaintHistoryEntry[] = [
    ...existing.history,
    {
      timestamp: now,
      actor,
      role: (actorRole as DemoRole) || "supervisor",
      action: `Priority overridden to ${level}`,
      note: reason,
    },
  ];
  getDb()
    .prepare(
      `UPDATE complaints SET
        priority_level = ?,
        priority_score = ?,
        priority_override_reason = ?,
        priority_overridden_by = ?,
        history = ?,
        updated_at = ?
       WHERE id = ?`,
    )
    .run(level, score, reason, actor, JSON.stringify(nextHistory), now, id);

  recordAuditLog({
    actor,
    role: actorRole,
    action: "priority_override",
    targetId: id,
    details: `${level}: ${reason}`,
  });

  return getComplaint(id);
}

export function markAllNotificationsRead(recipientId: string | string[]) {
  if (Array.isArray(recipientId)) {
    const clean = recipientId.filter((x) => typeof x === "string" && x.length > 0);
    if (clean.length === 0) return;
    const placeholders = clean.map(() => "?").join(", ");
    getDb()
      .prepare(`UPDATE notifications SET is_read = 1 WHERE recipient_id IN (${placeholders})`)
      .run(...clean);
    return;
  }
  getDb()
    .prepare("UPDATE notifications SET is_read = 1 WHERE recipient_id = ?")
    .run(recipientId);
}

export function createOrganisation(input: {
  name: string;
  type: "municipal" | "ngo" | "supervisor";
  parentOrgId?: string | null;
  jurisdiction?: string | null;
  supervisorId?: string | null;
  delegatedCategories?: string[] | null;
  active?: boolean;
}): { id: string; name: string; type: string; jurisdiction: string | null; created_at: string } {
  const id = `ORG-${input.type.toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO organisations (id, name, type, parent_org_id, jurisdiction, supervisor_id, active, delegated_categories, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.name.trim(),
      input.type,
      input.parentOrgId ?? null,
      input.jurisdiction?.trim() || null,
      input.supervisorId ?? null,
      input.active === false ? 0 : 1,
      input.delegatedCategories ? JSON.stringify(input.delegatedCategories) : null,
      now,
    );
  return {
    id,
    name: input.name.trim(),
    type: input.type,
    jurisdiction: input.jurisdiction?.trim() || null,
    created_at: now,
  };
}

export function createDepartment(input: {
  name: string;
  category: Complaint["category"];
  orgId: string;
  supervisorName?: string | null;
}): Department {
  const id = `DEPT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const now = new Date().toISOString();
  getDb()
    .prepare(
      "INSERT INTO departments (id, name, category, org_id, supervisor_id, supervisor_name, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?)",
    )
    .run(id, input.name.trim(), input.category, input.orgId, input.supervisorName?.trim() || null, now);
  return {
    id,
    name: input.name.trim(),
    category: input.category,
    org_id: input.orgId,
    supervisor_id: null,
    supervisor_name: input.supervisorName?.trim() || null,
    created_at: now,
  };
}

export function createWard(input: {
  name: string;
  zone: string;
}): { id: string; name: string; zone: string; created_at: string } {
  const id = `WARD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const now = new Date().toISOString();
  getDb()
    .prepare("INSERT INTO wards (id, name, zone, created_at) VALUES (?, ?, ?, ?)")
    .run(id, input.name.trim(), input.zone.trim(), now);
  return { id, name: input.name.trim(), zone: input.zone.trim(), created_at: now };
}

export function listAuthorityStaff() {
  const rows = getDb()
    .prepare(
      "SELECT id, full_name, email, role, org_id, organisation_name, designation, assigned_ward, supervisor_id, team_id, COALESCE(active, 1) as active, created_at FROM users WHERE role != 'citizen' ORDER BY created_at DESC",
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({ ...r }));
}

export function resetDemoData(): void {
  const db = getDb();
  db.exec("DELETE FROM complaints WHERE citizen_id = 'demo-citizen'");
  seed(db);
  seedAuth(db);
}
