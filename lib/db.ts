import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, hashPassword } from "./security";
import { CATEGORY_SLA } from "./sla";
import type {
  Complaint,
  ComplaintHistoryEntry,
  ComplaintInput,
  DemoRole,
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
  history: string | null;
  created_at: string;
  updated_at: string;
};

declare global {
  // eslint-disable-next-line no-var
  var __nagrikbolDb: SqliteDb | undefined;
}

const SEED_COMPLAINTS: Array<
  Omit<
    Complaint,
    | "photos"
    | "citizen_id"
    | "assigned_org"
    | "assigned_org_id"
    | "assigned_officer_id"
    | "assigned_officer_name"
    | "assigned_role"
    | "progress_notes"
    | "authority_photos"
    | "authority_resolved_at"
    | "citizen_verification_status"
    | "citizen_verification_photo"
    | "citizen_dispute_note"
    | "citizen_verified_at"
    | "parent_complaint_id"
    | "supporting_count"
    | "priority_score"
    | "ward"
    | "deadline_at"
    | "escalated_at"
    | "evidence_outcome"
    | "citizen_email"
    | "history"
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
  `);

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
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }

  db.exec(`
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
  `);

  seed(db);
  seedAuth(db);
  return db;
}

function seedAuth(db: SqliteDb) {
  const now = new Date().toISOString();
  const orgs = [
    ["ORG-MUNI-PUNE", "Pune Municipal Works & Sanitation (Demo)", "municipal"],
    ["ORG-NGO-JANAWAAZ", "JanAwaaz Civic Watch NGO (Demo)", "ngo"],
    ["ORG-OVERSIGHT-PUNE", "Pune Civic Oversight Office (Demo)", "supervisor"],
    ["ORG-ADMIN", "NagrikBol Administration (Demo)", "admin"],
  ];
  for (const [id, name, type] of orgs) {
    db.prepare(
      "INSERT OR IGNORE INTO organisations (id, name, type, created_at) VALUES (?, ?, ?, ?)",
    ).run(id, name, type, now);
  }

  // Only seed demo authority accounts when NAGRIKBOL_DEMO_MODE !== 'false'
  if (process.env.NAGRIKBOL_DEMO_MODE === "false") return;
  const authCount = db
    .prepare("SELECT COUNT(*) as c FROM users WHERE role != 'citizen'")
    .get() as { c: number };
  if (authCount.c > 0) return;

  const demoPassword =
    process.env.NAGRIKBOL_DEMO_PASSWORD?.trim() || crypto.randomBytes(18).toString("base64url");
  const pwHash = hashPassword(demoPassword);

  const demoUsers = [
    [
      "auth-muni-1",
      "Aarav Kulkarni",
      "officer@punecivic.demo",
      "9800000001",
      pwHash,
      "officer",
      "ORG-MUNI-PUNE",
      "Pune Municipal Works & Sanitation (Demo)",
      "Ward Field Officer",
      "Kothrud",
    ],
    [
      "auth-ngo-1",
      "Meera Deshmukh",
      "ngo@janawaaz.demo",
      "9800000002",
      pwHash,
      "ngo",
      "ORG-NGO-JANAWAAZ",
      "JanAwaaz Civic Watch NGO (Demo)",
      "Civic Coordinator",
      "Deccan",
    ],
    [
      "auth-sup-1",
      "Rajesh Patil",
      "supervisor@punecivic.demo",
      "9800000003",
      pwHash,
      "supervisor",
      "ORG-OVERSIGHT-PUNE",
      "Pune Civic Oversight Office (Demo)",
      "Zonal Supervisor",
      "All Wards",
    ],
    [
      "auth-orgadmin-1",
      "Priya Joshi",
      "orgadmin@punecivic.demo",
      "9800000004",
      pwHash,
      "org_admin",
      "ORG-MUNI-PUNE",
      "Pune Municipal Works & Sanitation (Demo)",
      "Organisation Admin",
      "All Wards",
    ],
    [
      "auth-sysadmin-1",
      "System Admin",
      "admin@nagrikbol.demo",
      "9800000005",
      pwHash,
      "system_admin",
      "ORG-ADMIN",
      "NagrikBol Administration (Demo)",
      "System Administrator",
      "All",
    ],
  ];

  for (const u of demoUsers) {
    db.prepare(
      `INSERT OR IGNORE INTO users
        (id, full_name, email, mobile, password_hash, role, org_id, organisation_name, designation, assigned_ward, preferred_language, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'en', 1, ?, ?)`,
    ).run(...u, now, now);
  }
}

export function getDb(): SqliteDb {
  if (!global.__nagrikbolDb) {
    global.__nagrikbolDb = init();
  }
  return global.__nagrikbolDb;
}

export function listComplaints(options: {
  citizenId?: string;
  status?: Status;
  category?: Complaint["category"];
} = {}): Complaint[] {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (options.citizenId) {
    clauses.push("citizen_id = ?");
    params.push(options.citizenId);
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

export function createComplaint(citizenId: string, input: ComplaintInput): Complaint {
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const id = generateReferenceId();
  const slaDays = CATEGORY_SLA[input.category]?.maxDays ?? 5;
  const deadlineAt = new Date(nowDate.getTime() + slaDays * 86_400_000).toISOString();
  const priorityScore = input.urgency === "high" ? 3 : input.urgency === "medium" ? 2 : 1;
  const ward = input.location.split(",")[0]?.trim().slice(0, 80) || input.location;

  const initialHistory: ComplaintHistoryEntry[] = [
    {
      timestamp: now,
      actor: "Citizen",
      role: "citizen",
      action: "Complaint submitted",
      note: `${input.category} reported at ${input.location}`,
    },
  ];
  getDb()
    .prepare(
      `INSERT INTO complaints
        (id, citizen_id, language, category, description, location, duration, urgency,
         status, resolution_note, photos, ward, priority_score, deadline_at, citizen_email, history, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      priorityScore,
      deadlineAt,
      input.citizen_email ?? null,
      JSON.stringify(initialHistory),
      now,
      now,
    );

  addNotification({
    recipientId: citizenId,
    complaintId: id,
    eventType: "complaint_submitted",
    message: `Complaint ${id} submitted (${input.category} at ${input.location}).`,
  });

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

export function listNotifications(recipientId?: string, limit = 30) {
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
  created_at: string;
  updated_at: string;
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
}): UserRecord {
  const now = new Date().toISOString();
  const id = input.id || `usr-${crypto.randomUUID()}`;
  getDb()
    .prepare(
      `INSERT INTO users
        (id, full_name, email, mobile, password_hash, role, org_id, organisation_name, designation, assigned_ward, preferred_language, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
