import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  isSessionActive,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/db";
import {
  resolveAuthoritySessionFromCookies,
  resolveCitizenIdFromCookies,
  verifySameOrigin,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveRecipient(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  scope: string | null,
): string | null {
  if (scope === "authority") {
    const auth = resolveAuthoritySessionFromCookies(cookieStore, isSessionActive);
    if (!auth) return null;
    if (auth.role === "admin" || auth.role === "system_admin" || auth.role === "org_admin") {
      return "admin";
    }
    if (auth.role === "supervisor") return "supervisor";
    return auth.organisation;
  }
  return resolveCitizenIdFromCookies(cookieStore);
}

export async function GET(request: NextRequest) {
  const store = await cookies();
  const scope = request.nextUrl.searchParams.get("scope");
  const recipientId = resolveRecipient(store, scope);
  if (!recipientId) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
  const items = listNotifications(recipientId, 40);
  const unreadCount = items.filter((n) => n.is_read === 0).length;
  return NextResponse.json(
    { notifications: items, unreadCount },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const store = await cookies();
  const scope = request.nextUrl.searchParams.get("scope");
  const recipientId = resolveRecipient(store, scope);
  if (!recipientId) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty body to mark all read
  }
  const id = (body as { id?: unknown })?.id;
  if (typeof id === "number") {
    markNotificationRead(id);
  } else {
    markAllNotificationsRead(recipientId);
  }
  const items = listNotifications(recipientId, 40);
  return NextResponse.json({
    notifications: items,
    unreadCount: items.filter((n) => n.is_read === 0).length,
  });
}
