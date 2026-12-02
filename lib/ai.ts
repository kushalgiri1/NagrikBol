import type { Category, Extracted, Language, Urgency } from "./types";
import {
  CATEGORIES,
  LANGUAGES,
  URGENCIES,
} from "./types";
import { missingFields, readComplaint } from "./extract";

/**
 * Optional AI reader.
 *
 * When OPENAI_API_KEY (and optionally AI_CHAT_ENDPOINT / AI_MODEL) is set, the
 * complaint is sent to an OpenAI-compatible chat-completions endpoint for
 * structured extraction. The deterministic multilingual reader in extract.ts
 * is always used as a verification layer and as the fallback, so reporting
 * keeps working with no key configured and nothing is ever invented.
 */

const ENDPOINT =
  process.env.AI_CHAT_ENDPOINT || "https://freebuff.com/api/v1/paid/chat/completions";
const MODEL = process.env.AI_MODEL || "gpt-4o-mini";

const SYSTEM_PROMPT = `You extract civic complaints for an Indian city grievance app.
Return ONLY a JSON object with keys:
category: one of ${CATEGORIES.join(", ")} or null
description: a concise factual restatement in the citizen's language, or null
location: the place exactly as mentioned by the citizen, or null
duration: how long the issue has existed, as mentioned, or null
urgency: one of ${URGENCIES.join(", ")} or null
Rules: never invent a location, name, phone number, landmark or duration that the citizen did not say. If the citizen gave no location, location MUST be null. Keep the citizen's language for description, location and duration. Output JSON only.`;

type AiPayload = {
  category?: unknown;
  description?: unknown;
  location?: unknown;
  duration?: unknown;
  urgency?: unknown;
};

function asText(value: unknown, max = 500): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed || trimmed.toLowerCase() === "null") return null;
  return trimmed.slice(0, max);
}

function normalizeForCheck(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s.,;:!?'"()\-–—।]/g, "");
}

function groundLocation(location: string | null, text: string): string | null {
  if (!location) return null;
  const needle = normalizeForCheck(location);
  const haystack = normalizeForCheck(text);
  if (needle.length < 3 || !haystack.includes(needle)) return null;
  return location;
}

export function combineReadings(
  ai: Partial<Omit<Extracted, "missing" | "source">>,
  text: string,
  language: Language,
): Extracted {
  const rules = readComplaint(text, language);

  const category = CATEGORIES.includes(ai.category as Category)
    ? (ai.category as Category)
    : rules.category;
  const urgency = URGENCIES.includes(ai.urgency as Urgency)
    ? (ai.urgency as Urgency)
    : rules.urgency;

  const fields = {
    category,
    description: asText(ai.description) ?? rules.description,
    location: groundLocation(asText(ai.location, 160), text) ?? rules.location,
    duration: asText(ai.duration, 120) ?? rules.duration,
    urgency,
  };

  return {
    ...fields,
    missing: missingFields(fields),
    source: "ai",
  };
}

export async function readWithAi(text: string, language: Language): Promise<Extracted | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Citizen language code: ${language}\nComplaint transcript: ${text}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      console.warn(`[nagrikbol] AI extraction unavailable (HTTP ${response.status})`);
      return null;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content) as AiPayload;
    return combineReadings(
      {
        category: parsed.category as Category | null,
        description: asText(parsed.description, 800),
        location: asText(parsed.location, 160),
        duration: asText(parsed.duration, 120),
        urgency: parsed.urgency as Urgency | null,
      },
      text,
      language,
    );
  } catch (error) {
    console.warn("[nagrikbol] AI extraction failed, using local reader", error);
    return null;
  }
}
