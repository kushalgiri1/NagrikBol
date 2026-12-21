"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CloseIcon } from "@/components/Icons";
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
  const [toast, setToast] = useState<NotificationItem | null>(null);
  const lastSeenIdRef = useRef<number>(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications?scope=${scope}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications: NotificationItem[];
        unreadCount: number;
      };
      const list = data.notifications || [];
      setItems(list);
      setUnread(data.unreadCount || 0);

      const newestUnread = list.find((n) => n.is_read === 0);
      if (newestUnread && newestUnread.id > lastSeenIdRef.current) {
        if (lastSeenIdRef.current > 0 || scope === "authority" || newestUnread.event_type === "verification_requested") {
          setToast(newestUnread);
        }
        lastSeenIdRef.current = newestUnread.id;
      } else if (list[0] && list[0].id > lastSeenIdRef.current) {
        lastSeenIdRef.current = list[0].id;
      }
    } catch {
      // Ignore transient fetch errors
    }
  }, [scope]);

  useEffect(() => {
    void load();
    const interval = setInterval(() => void load(), 8000);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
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
      setToast(null);
    } catch {
      // Ignore
    }
  }

  async function dismissToast() {
    const current = toast;
    setToast(null);
    if (!current) return;
    try {
      await fetch(`/api/notifications?scope=${scope}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: current.id }),
      });
      void load();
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
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-teal px-1.5 text-[0.68rem] font-bold text-white">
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
                className="text-xs font-semibold text-teal hover:underline"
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
                      ? "border-teal/30 bg-teal-soft/50"
                      : "border-hairline bg-paper"
                  }`}
                >
                  <Link
                    href={`${baseHref}/${n.complaint_id}`}
                    onClick={() => setOpen(false)}
                    className="block font-medium text-ink hover:text-teal"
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

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 w-80 max-w-[90vw] rounded-xl border border-teal/40 bg-paper p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-teal">
              {toast.event_type === "verification_requested"
                ? "Please Check Completed Work"
                : toast.event_type === "new_complaint"
                  ? "New Complaint Received"
                  : "New Update"}
            </p>
            <button
              type="button"
              onClick={() => void dismissToast()}
              aria-label="Dismiss notification"
              className="text-ink-faint hover:text-navy"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs font-medium leading-relaxed text-navy">{toast.message}</p>
          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void dismissToast()}
              className="text-xs font-medium text-ink-soft hover:underline"
            >
              Dismiss
            </button>
            <Link
              href={`${baseHref}/${toast.complaint_id}`}
              onClick={() => void dismissToast()}
              className="btn-primary px-3 py-1.5 text-xs"
            >
              {toast.event_type === "verification_requested" ? "Verify Now" : "Open"}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
