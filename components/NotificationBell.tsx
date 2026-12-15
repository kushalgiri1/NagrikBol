"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatDateTime } from "@/lib/labels";
import type { NotificationItem } from "@/lib/types";

export function NotificationBell({
  scope = "citizen",
  baseHref = "/dashboard",
}: {
  scope?: "citizen" | "authority";
  baseHref?: string;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications?scope=${scope}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications: NotificationItem[];
        unreadCount: number;
      };
      setItems(data.notifications || []);
      setUnread(data.unreadCount || 0);
    } catch {
      // Ignore transient fetch errors
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAllRead() {
    try {
      const res = await fetch(`/api/notifications?scope=${scope}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications: NotificationItem[];
        unreadCount: number;
      };
      setItems(data.notifications || []);
      setUnread(data.unreadCount || 0);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="pill inline-flex items-center gap-2 border border-hairline bg-paper px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-ink/30"
      >
        <span>Notifications</span>
        {unread > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-plum px-1.5 text-[0.68rem] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="card absolute right-0 z-50 mt-2 w-80 max-w-[90vw] p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-hairline pb-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
              Updates ({items.length})
            </p>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-semibold text-plum hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-faint">No notifications yet.</p>
          ) : (
            <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto">
              {items.slice(0, 12).map((n) => (
                <li
                  key={n.id}
                  className={`rounded-xl border p-2.5 text-xs ${
                    n.is_read === 0
                      ? "border-plum/30 bg-plum-soft/40"
                      : "border-hairline bg-paper"
                  }`}
                >
                  <Link
                    href={`${baseHref}/${n.complaint_id}`}
                    onClick={() => setOpen(false)}
                    className="block font-medium text-ink hover:text-plum"
                  >
                    {n.message}
                  </Link>
                  <p className="mt-1 text-[0.68rem] text-ink-faint">
                    {formatDateTime(n.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
