# NagrikBol — Codebase & Security Audit

## 1. Architecture Summary
- **Framework:** Next.js 15.5.29 (App Router, `output: "standalone"`), React 19, TypeScript 5.8, Tailwind CSS v4.
- **Database:** SQLite (`better-sqlite3` primary, `node:sqlite` automatic fallback on Node 22.5+/26+ without native build tools).
- **Pages:** `/` (Home), `/report` (Multilingual Voice/Text Reporting), `/dashboard` & `/dashboard/[id]` (Citizen Console), `/authority` & `/authority/[id]` (Authority Console).
- **APIs:** `/api/extract`, `/api/complaints`, `/api/complaints/[id]/verify`, `/api/authority/complaints`, `/api/authority/complaints/[id]`, `/api/accountability`.

## 2. Audit Findings (Pre-Hardening)
| Severity | Finding | Location |
| --- | --- | --- |
| **Critical** | Authority & Accountability APIs had no backend authentication/RBAC and leaked `citizen_id` & private photos | `app/api/authority/*`, `app/api/accountability/route.ts` |
| **High** | Unsigned `nb_citizen` cookie allowed spoofing `demo-citizen` or arbitrary IDs | `middleware.ts`, `lib/citizen.ts` |
| **High** | `data:image/svg+xml` and malformed base64 accepted by upload endpoints | `app/api/complaints/route.ts`, `verify/route.ts` |
| **High** | No CSRF/Origin validation on state-changing routes | `app/api/*/route.ts` |
| **Medium** | No persistent rate limiting on `/api/extract` or `/api/complaints` | `app/api/*` |
| **Medium** | No duplicate complaint detection, no EXIF/binary image verification, no escalation engine, no CVRS/public transparency stats | `lib/*` |
| **Low** | SQLite WAL backups require `VACUUM INTO` or checkpointing before copying | `lib/db.ts` |

## 3. Hardening & Extensions Implemented
- Signed HMAC-SHA256 cookies + backend RBAC sessions (`/api/auth/login`, `/api/auth/logout`, `/api/auth/session`) with organisation isolation.
- Magic-byte image validation (JPEG, PNG, WebP only; blocks SVG & malformed base64).
- SQLite-backed rate limiting & audit logging (`rate_limits`, `audit_logs`).
- Confidence-based duplicate detection (`lib/duplicates.ts`) with manual merge/separate & false-match tracking.
- Deterministic EXIF/metadata & image-similarity evidence engine (`lib/evidence.ts`).
- Idempotent SLA escalation engine (`lib/escalation.ts`) & in-app notifications (`notifications`).
- Public Transparency Dashboard (`/public`) with privacy-preserving CVRS calculations and Research Evaluation suite (`/research`).
- Offline complaint draft & submission queue (`lib/offline-queue.ts`).
