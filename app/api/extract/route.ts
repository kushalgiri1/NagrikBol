import { NextResponse } from "next/server";
import { readWithAi } from "@/lib/ai";
import { checkRateLimit } from "@/lib/db";
import { readComplaint } from "@/lib/extract";
import { LANGUAGES, type Language } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rl = checkRateLimit(`extract:${clientIp}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many extraction requests. Please wait a minute." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { text, language } = (body ?? {}) as { text?: unknown; language?: unknown };
  if (typeof text !== "string" || text.trim().length < 3) {
    return NextResponse.json(
      { error: "Please describe the issue in at least a few words." },
      { status: 400 },
    );
  }

  const lang: Language = LANGUAGES.includes(language as Language)
    ? (language as Language)
    : "en";

  const trimmed = text.trim().slice(0, 2000);
  const reading = (await readWithAi(trimmed, lang)) ?? readComplaint(trimmed, lang);

  return NextResponse.json(reading, {
    headers: { "Cache-Control": "no-store" },
  });
}
