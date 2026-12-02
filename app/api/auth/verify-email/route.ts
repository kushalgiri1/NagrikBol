import { NextResponse, type NextRequest } from "next/server";
import { consumeEmailVerificationToken } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") || "";
  if (token.length < 16) {
    return NextResponse.json({ verified: false, error: "Invalid verification token." }, { status: 400 });
  }
  const ok = consumeEmailVerificationToken(token);
  if (!ok) {
    return NextResponse.json(
      { verified: false, error: "Verification token is invalid or expired." },
      { status: 400 },
    );
  }
  return NextResponse.json({ verified: true });
}
