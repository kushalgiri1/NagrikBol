export interface OfflineComplaintDraft {
  localId: string;
  language: "mr" | "hi" | "hg" | "en";
  category: string;
  description: string;
  location: string;
  duration: string;
  urgency: string;
  photos: string[];
  state: "saved_locally" | "waiting_for_network" | "submitted" | "failed";
  updatedAt: string;
}

const DRAFT_KEY = "nagrikbol_offline_draft_v1";
const QUEUE_KEY = "nagrikbol_pending_queue_v1";

export function saveLocalDraft(draft: OfflineComplaintDraft) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalDraft(): OfflineComplaintDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as OfflineComplaintDraft) : null;
  } catch {
    return null;
  }
}

export function clearLocalDraft() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function enqueuePendingComplaint(item: OfflineComplaintDraft) {
  if (typeof window === "undefined") return;
  try {
    const existing = listPendingComplaints();
    const next = [...existing.filter((x) => x.localId !== item.localId), item];
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

export function listPendingComplaints(): OfflineComplaintDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineComplaintDraft[]) : [];
  } catch {
    return [];
  }
}

export function removePendingComplaint(localId: string) {
  if (typeof window === "undefined") return;
  try {
    const next = listPendingComplaints().filter((x) => x.localId !== localId);
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}
