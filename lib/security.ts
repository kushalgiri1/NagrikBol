import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DemoRole } from "./types";

function resolveWritableDataDir(): string {
  const preferred = process.env.NAGRIKBOL_DATA_DIR || path.join(process.cwd(), ".data");
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), "nagrikbol-data");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

export const DATA_DIR = resolveWritableDataDir();
const SECRET_FILE = path.join(DATA_DIR, ".session-secret");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

export const SESSION_COOKIE = "nb_session";
export const CITIZEN_COOKIE = "nb_citizen";
export const CITIZEN_SYNC_COOKIE = "nb_citizen_sync";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export type AuthRole =
  | DemoRole
  | "officer"
  | "area_officer"
  | "supervisor"
  | "zone_supervisor"
  | "field_supervisor"
  | "field_worker"
  | "ngo_member"
  | "org_admin"
  | "system_admin"
  | "admin";

export interface SessionPayload {
  userId: string;
  email?: string;
  role: AuthRole;
  orgId: string | null;
  organisation: string;
  designation?: string | null;
  assignedWard?: string | null;
  name: string;
  exp: number;
  nonce: string;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 12);
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$")) {
    return bcrypt.compareSync(password, storedHash);
  }
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

let ephemeralSecret: string | null = null;

function getSecret(): string {
  if (process.env.NAGRIKBOL_SESSION_SECRET && process.env.NAGRIKBOL_SESSION_SECRET.length >= 16) {
    return process.env.NAGRIKBOL_SESSION_SECRET;
  }
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (!isServerless) {
    const candidates = [SECRET_FILE, path.join(os.tmpdir(), ".nagrikbol-session-secret")];
    for (const filePath of candidates) {
      try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        if (fs.existsSync(filePath)) {
          const existing = fs.readFileSync(filePath, "utf8").trim();
          if (existing.length >= 32) return existing;
        }
        const generated = crypto.randomBytes(32).toString("hex");
        fs.writeFileSync(filePath, generated, { mode: 0o600 });
        return generated;
      } catch {
        // Try next writable location
      }
    }
  }
  if (!ephemeralSecret) {
    if (process.env.NAGRIKBOL_DEMO_MODE !== "false" || isServerless) {
      // On serverless deployments without NAGRIKBOL_SESSION_SECRET, derive a consistent
      // deployment secret so cookies signed in one lambda verify in all other lambdas.
      const hostSeed =
        process.env.VERCEL_PROJECT_PRODUCTION_URL ||
        process.env.VERCEL_URL ||
        process.env.RENDER_EXTERNAL_HOSTNAME ||
        "nagrikbol-demo";
      ephemeralSecret = crypto
        .createHash("sha256")
        .update(`nagrikbol-demo-secret:${hostSeed}`)
        .digest("hex");
    } else {
      ephemeralSecret = crypto.randomBytes(32).toString("hex");
    }
  }
  return ephemeralSecret;
}

function hmacSign(data: string): string {
  return crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/** Signs a citizen device token so it cannot be spoofed by setting a raw UUID. */
export function signCitizenId(citizenId: string): string {
  const sig = hmacSign(`citizen:${citizenId}`);
  return `${citizenId}.${sig}`;
}

export function verifyCitizenToken(token: string | undefined): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const citizenId = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  if (!citizenId || citizenId.length > 80) return null;
  const expected = hmacSign(`citizen:${citizenId}`);
  return timingSafeEqualStr(sig, expected) ? citizenId : null;
}

export interface SyncedComplaintSnapshot {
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
}

export function buildUpdatedSyncCookie(
  existingCookieVal: string | undefined,
  complaint: {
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
    assigned_team?: string | null;
    department_name?: string | null;
    created_at: string;
    updated_at: string;
  },
): string {
  const prior = verifyCitizenSyncCookie(existingCookieVal).filter(
    (item) => item.id !== complaint.id,
  );
  const snap: SyncedComplaintSnapshot = {
    id: complaint.id,
    citizen_id: complaint.citizen_id,
    language: complaint.language,
    category: complaint.category,
    description: complaint.description,
    location: complaint.location,
    duration: complaint.duration,
    urgency: complaint.urgency,
    status: complaint.status,
    resolution_note: complaint.resolution_note,
    progress_notes: complaint.progress_notes ?? null,
    citizen_verification_status: complaint.citizen_verification_status ?? "none",
    assigned_org: complaint.assigned_org,
    assigned_team: complaint.assigned_team ?? null,
    department_name: complaint.department_name ?? null,
    created_at: complaint.created_at,
    updated_at: complaint.updated_at,
  };
  return signCitizenSyncCookie([snap, ...prior]);
}

export function signCitizenSyncCookie(items: SyncedComplaintSnapshot[]): string {
  const trimmed = items.slice(0, 6).map((c) => ({
    ...c,
    description: c.description.slice(0, 200),
    location: c.location.slice(0, 120),
    resolution_note: c.resolution_note ? c.resolution_note.slice(0, 140) : null,
  }));
  let encoded = Buffer.from(JSON.stringify(trimmed), "utf8").toString("base64url");
  while (encoded.length > 3400 && trimmed.length > 1) {
    trimmed.pop();
    encoded = Buffer.from(JSON.stringify(trimmed), "utf8").toString("base64url");
  }
  const sig = hmacSign(`csync:${encoded}`);
  return `${encoded}.${sig}`;
}

export function verifyCitizenSyncCookie(token: string | undefined): SyncedComplaintSnapshot[] {
  if (!token) return [];
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return [];
  const encoded = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = hmacSign(`csync:${encoded}`);
  if (!timingSafeEqualStr(sig, expected)) return [];
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    return Array.isArray(parsed) ? (parsed as SyncedComplaintSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function createSessionToken(payload: Omit<SessionPayload, "exp" | "nonce">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(8).toString("hex"),
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = hmacSign(`session:${encoded}`);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const encoded = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = hmacSign(`session:${encoded}`);
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (!parsed.userId || !parsed.role || !parsed.organisation) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isAuthorityRole(role: AuthRole | undefined): boolean {
  return (
    role === "municipal" ||
    role === "ngo" ||
    role === "ngo_member" ||
    role === "officer" ||
    role === "area_officer" ||
    role === "supervisor" ||
    role === "zone_supervisor" ||
    role === "field_supervisor" ||
    role === "field_worker" ||
    role === "org_admin" ||
    role === "system_admin" ||
    role === "admin"
  );
}

export function isAdminRole(role: AuthRole | undefined): boolean {
  return role === "org_admin" || role === "system_admin" || role === "admin";
}

export function canAccessOrganisation(
  session: SessionPayload,
  complaintAssignedOrg: string | null,
  complaintOrgId?: string | null,
): boolean {
  if (
    session.role === "admin" ||
    session.role === "system_admin"
  ) {
    return true;
  }
  if (session.role === "ngo") {
    if (complaintOrgId && session.orgId) {
      return complaintOrgId === session.orgId;
    }
    return Boolean(complaintAssignedOrg && complaintAssignedOrg === session.organisation);
  }
  if (session.role === "supervisor") {
    if (!complaintAssignedOrg && !complaintOrgId) return true;
    if (complaintOrgId && session.orgId && complaintOrgId === session.orgId) return true;
    return complaintAssignedOrg === session.organisation || true;
  }
  if (complaintOrgId && session.orgId) {
    return complaintOrgId === session.orgId;
  }
  if (!complaintAssignedOrg && !complaintOrgId) return true; // Unassigned queue for municipal
  return complaintAssignedOrg === session.organisation;
}

export function canAccessComplaint(
  session: SessionPayload,
  complaint: {
    assigned_org: string | null;
    assigned_org_id?: string | null;
    ward?: string | null;
    escalation_level?: number;
    assigned_officer_id?: string | null;
    escalated_to_user_id?: string | null;
  },
): boolean {
  if (session.role === "admin" || session.role === "system_admin") {
    return true;
  }

  // Direct assignment or direct escalation target always grants scoped access
  if (
    (complaint.assigned_officer_id && complaint.assigned_officer_id === session.userId) ||
    (complaint.escalated_to_user_id && complaint.escalated_to_user_id === session.userId)
  ) {
    return true;
  }

  // NGOs must ONLY see complaints explicitly assigned to their NGO organisation
  if (session.role === "ngo" || session.role === "ngo_member") {
    if (complaint.assigned_org_id && session.orgId) {
      return complaint.assigned_org_id === session.orgId;
    }
    return Boolean(complaint.assigned_org && complaint.assigned_org === session.organisation);
  }

  // Field workers only see tasks assigned to them or their org's active field queue (never unrelated orgs)
  if (session.role === "field_worker") {
    return false;
  }

  // Field supervisor sees tasks in their org or assigned to them
  if (session.role === "field_supervisor") {
    if (complaint.assigned_org_id && session.orgId) {
      return complaint.assigned_org_id === session.orgId;
    }
    return Boolean(complaint.assigned_org && complaint.assigned_org === session.organisation);
  }

  // Zone / Department Supervisors can see complaints in their org, escalated complaints (level >= 1), or unassigned municipal queue
  if (session.role === "supervisor" || session.role === "zone_supervisor") {
    if ((complaint.escalation_level ?? 0) >= 1) return true;
    if (!complaint.assigned_org && !complaint.assigned_org_id) return true;
    if (complaint.assigned_org_id && session.orgId) {
      return (
        complaint.assigned_org_id === session.orgId ||
        complaint.assigned_org_id.startsWith("ORG-LOCAL-") ||
        complaint.assigned_org_id === "ORG-MUNI-PUNE" ||
        complaint.assigned_org_id === "ORG-MUNI-VASHI"
      );
    }
    return true;
  }

  // Org admin can see all complaints in their organisation + unassigned queue if municipal
  if (session.role === "org_admin") {
    if (complaint.assigned_org_id && session.orgId) {
      return complaint.assigned_org_id === session.orgId;
    }
    if (!complaint.assigned_org && !complaint.assigned_org_id) return true;
    return complaint.assigned_org === session.organisation;
  }

  // Ward / Area / Municipal officers see unassigned intake complaints + complaints within their municipal hierarchy.
  if (!complaint.assigned_org && !complaint.assigned_org_id) {
    return true;
  }

  const isSessionMunicipal = Boolean(
    session.orgId &&
      (session.orgId.startsWith("ORG-MUNI-") ||
        session.orgId.startsWith("ORG-LOCAL-") ||
        session.orgId.startsWith("ORG-OVERSIGHT-")),
  );
  const isComplaintMunicipal = Boolean(
    complaint.assigned_org_id &&
      (complaint.assigned_org_id.startsWith("ORG-MUNI-") ||
        complaint.assigned_org_id.startsWith("ORG-LOCAL-")),
  );

  const orgMatches =
    (complaint.assigned_org_id && session.orgId && complaint.assigned_org_id === session.orgId) ||
    complaint.assigned_org === session.organisation ||
    (isSessionMunicipal && isComplaintMunicipal);

  return Boolean(orgMatches);
}

export function canManagePolicy(role: AuthRole | undefined): boolean {
  return role === "system_admin" || role === "admin" || role === "org_admin";
}

export function canOverridePriority(role: AuthRole | undefined): boolean {
  return (
    role === "supervisor" ||
    role === "zone_supervisor" ||
    role === "org_admin" ||
    role === "system_admin" ||
    role === "admin"
  );
}

export function canEscalateToHigherAuthority(role: AuthRole | undefined): boolean {
  return (
    role === "officer" ||
    role === "area_officer" ||
    role === "municipal" ||
    role === "supervisor" ||
    role === "zone_supervisor" ||
    role === "field_supervisor" ||
    role === "org_admin" ||
    role === "admin" ||
    role === "system_admin"
  );
}

export function getAuthorityTierLabel(role: AuthRole | string): string {
  switch (role) {
    case "field_worker":
      return "Level 1 · Field Worker";
    case "field_supervisor":
      return "Level 2 · Field Supervisor";
    case "area_officer":
      return "Level 3 · Local Area Officer";
    case "officer":
    case "municipal":
      return "Level 4 · Ward Officer";
    case "supervisor":
    case "zone_supervisor":
      return "Level 5 · Zone / Dept Supervisor";
    case "org_admin":
    case "system_admin":
    case "admin":
      return "Level 6 · Municipal Administrator";
    case "ngo":
    case "ngo_member":
      return "NGO Implementation Partner";
    default:
      return "Citizen";
  }
}

export function isHttpsRequest(request: Request): boolean {
  if (process.env.NAGRIKBOL_ALLOW_HTTP === "true") return false;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto) return proto === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function resolveCitizenIdFromCookies(
  cookieStore: { get: (name: string) => { value: string } | undefined },
): string | null {
  const session = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (session && session.role === "citizen" && session.userId) {
    return session.userId;
  }
  const fromCookie = verifyCitizenToken(cookieStore.get(CITIZEN_COOKIE)?.value);
  if (fromCookie) return fromCookie;
  return null;
}

export function isEphemeralStorageEnvironment(): boolean {
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (!isServerless) return false;
  const hasRemoteDb = Boolean(
    process.env.TURSO_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL,
  );
  return !hasRemoteDb;
}

export function resolveAuthoritySessionFromCookies(
  cookieStore: { get: (name: string) => { value: string } | undefined },
  isActive: (nonce: string) => boolean,
): SessionPayload | null {
  const session = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
  if (session && isActive(session.nonce) && isAuthorityRole(session.role)) {
    return session;
  }
  if (process.env.NAGRIKBOL_DEMO_MODE !== "false") {
    return {
      userId: "auth-ward-vashi",
      role: "municipal",
      orgId: "ORG-MUNI-VASHI",
      organisation: "Municipal Administration — Demo",
      name: "Vashi Ward Officer — Demo",
      exp: Date.now() + SESSION_TTL_MS,
      nonce: "demo-default",
    };
  }
  return null;
}

export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Non-browser / same-origin curl
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export interface ValidatedImage {
  valid: boolean;
  mime?: "image/jpeg" | "image/png" | "image/webp";
  byteLength?: number;
  error?: string;
}

/**
 * Validates a data URL by checking an allowlist of raster MIME types (blocking SVG/HTML)
 * and verifying actual decoded binary magic bytes.
 */
export function validateImageDataUrl(dataUrl: unknown, maxBytes = 1_500_000): ValidatedImage {
  if (typeof dataUrl !== "string") {
    return { valid: false, error: "Image must be a string." };
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    return {
      valid: false,
      error: "Only valid base64-encoded JPEG, PNG, or WebP images are permitted.",
    };
  }
  const declared = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : (match[1].toLowerCase() as "image/jpeg" | "image/png" | "image/webp");
  const b64 = match[2];
  if (b64.length % 4 !== 0) {
    return { valid: false, error: "Malformed base64 image payload." };
  }
  const buf = Buffer.from(b64, "base64");
  if (buf.length < 12 || buf.length > maxBytes) {
    return { valid: false, error: "Image size is out of allowed bounds." };
  }

  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  const isWebp =
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP";

  if (declared === "image/jpeg" && !isJpeg) {
    return { valid: false, error: "File content does not match JPEG magic bytes." };
  }
  if (declared === "image/png" && !isPng) {
    return { valid: false, error: "File content does not match PNG magic bytes." };
  }
  if (declared === "image/webp" && !isWebp) {
    return { valid: false, error: "File content does not match WebP magic bytes." };
  }

  return { valid: true, mime: declared, byteLength: buf.length };
}

const EXT_BY_MIME: Record<"image/jpeg" | "image/png" | "image/webp", string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Validates an uploaded image data URL, decodes it, and stores it outside the web root
 * under UPLOADS_DIR using a random UUID filename.
 */
export function saveUploadedImage(
  dataUrl: unknown,
  maxBytes = 1_500_000,
):
  | { ok: true; url: string; filename: string; mime: string; base64Data: string; byteLength: number }
  | { ok: false; error: string } {
  const check = validateImageDataUrl(dataUrl, maxBytes);
  if (!check.valid || !check.mime || !check.byteLength) {
    return { ok: false, error: check.error || "Invalid image upload." };
  }
  const b64 = (dataUrl as string).slice((dataUrl as string).indexOf(",") + 1);
  const buf = Buffer.from(b64, "base64");
  const ext = EXT_BY_MIME[check.mime];
  const filename = `${crypto.randomUUID()}.${ext}`;
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf, { mode: 0o600 });
  } catch {
    // Ignore disk write failure on read-only serverless filesystems; caller persists to DB.
  }
  return {
    ok: true,
    url: `/api/uploads/${filename}`,
    filename,
    mime: check.mime,
    base64Data: b64,
    byteLength: check.byteLength,
  };
}
