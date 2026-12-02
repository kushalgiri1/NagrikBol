# NagrikBol

**Your Voice. Your Complaint. Your Civic Rights.**

A multilingual, voice-first civic grievance reporting prototype built for the **Scaler × Wispr Flow Hackathon**. Citizens can speak or type civic issues in **Marathi (मराठी)**, **Hindi (हिन्दी)**, or **Indian English**, review and edit extracted details, attach optional photos, confirm submission, and track status alongside a simulated authority console.

---

## Quick Start (Docker — Recommended)

No `.env` file or API keys are required.

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.

To stop:

```bash
docker compose down
```

SQLite data persists in the `nagrikbol_data` Docker volume (`/app/.data/nagrikbol.db`).

---

## Local Development (Without Docker)

**Prerequisites:** Node.js 20+ (or 22+) and npm.

```bash
npm ci
npm run dev
```

Open **http://localhost:3000**.

For production mode locally:

```bash
npm run build
npm start
```

---

## Environment Variables (Optional)

NagrikBol runs out-of-the-box with **zero configuration**. See [`.env.example`](.env.example) for optional variables:

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | No | *(unset)* | Enables optional LLM-assisted extraction in `/api/extract`. When unset, the app uses the built-in deterministic multilingual extractor and displays **"Local fallback (AI key not configured)"**. |
| `AI_CHAT_ENDPOINT` | No | `https://freebuff.com/api/v1/paid/chat/completions` | Custom OpenAI-compatible chat completions endpoint. |
| `AI_MODEL` | No | `gpt-4o-mini` | Model name for optional AI extraction. |
| `NAGRIKBOL_DATA_DIR` | No | `.data` | Directory where `nagrikbol.db` is stored. |

---

## Features & Workflow

1. **Language Selection:** Marathi (`mr-IN`), Hindi (`hi-IN`), and Indian English (`en-IN`).
2. **Voice Input + Text Fallback:** Uses the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with live transcript display, and automatically falls back to text input when unsupported.
3. **Structured Extraction:** Extracts category (`pothole`, `garbage`, `water`, `drainage`, `streetlight`, `other`), description, location, duration, and urgency.
4. **Follow-up Questions & Editing:** Highlights missing fields (e.g., location or duration) without inventing data; every field is editable before submission.
5. **Photo Upload & Confirmation:** Optional upload of up to 3 compressed images, plus explicit citizen confirmation checkbox.
6. **Reference ID & Tracking:** Generates a unique reference ID (`NB-YYYY-XXXXXX`), persists complaints in SQLite, and displays them in `/dashboard` and `/authority`.

---

## Real vs. Simulated Functionality

- **Real:** Multi-page Next.js App Router UI, browser Web Speech API voice recognition, text fallback, deterministic multilingual NLP extractor (`lib/extract.ts`), SQLite persistence (`better-sqlite3`), image compression, unique reference ID generation, citizen dashboard (`/dashboard`), and authority status updates (`/authority`).
- **Simulated / Optional:**
  - **Authority Console (`/authority`):** Demonstrates municipal staff reviewing and updating complaint statuses (`pending` → `in_progress` → `resolved`) with resolution notes. Not connected to any real municipal corporation.
  - **AI Extraction (`/api/extract`):** Optional OpenAI-compatible extraction (`lib/ai.ts`) when `OPENAI_API_KEY` is provided; otherwise uses deterministic local rules with a clear fallback indicator.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, standalone output)
- **Language:** TypeScript, React 19
- **Styling:** Tailwind CSS v4
- **Database:** SQLite via `better-sqlite3`
- **Containerization:** Multi-stage `Dockerfile` + `docker-compose.yml`
