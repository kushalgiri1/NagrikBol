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

function resolveRecipients(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  scope: string | null,
): string | string[] | null {
  if (scope === "authority") {
    const auth = resolveAuthoritySessionFromCookies(cookieStore, isSessionActive);
    if (!auth) return null;
    const targets = [auth.userId, auth.organisation];
    if (auth.role === "admin" || auth.role === "system_admin" || auth.role === "org_admin") {
      targets.push("admin");
    }
    if (auth.role === "supervisor" || auth.role === "zone_supervisor") {
      targets.push("supervisor");
    }
    return targets;
  }
  return resolveCitizenIdFromCookies(cookieStore);
}

export async function GET(request: NextRequest) {
  const store = await cookies();
  const scope = request.nextUrl.searchParams.get("scope");
  const recipients = resolveRecipients(store, scope);
  if (!recipients) {
    return NextResponse.json({ notifications: [], unreadCount: 0 });
  }
  const items = listNotifications(recipients, 40);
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
  const recipients = resolveRecipients(store, scope);
  if (!recipients) {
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
    markAllNotificationsRead(recipients);
  }
  const items = listNotifications(recipients, 40);
  return NextResponse.json({
    notifications: items,
    unreadCount: items.filter((n) => n.is_read === 0).length,
  });
}
