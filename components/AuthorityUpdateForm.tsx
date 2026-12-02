"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CameraIcon, CheckIcon, CloseIcon } from "@/components/Icons";
import { useDemoRole } from "@/components/RoleProvider";
import { STATUS_LABELS } from "@/lib/labels";
import { STATUSES, type Status } from "@/lib/types";

function compressCompletionPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        const max = 1024;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function AuthorityUpdateForm({
  complaintId,
  initialStatus,
  initialNote,
  initialProgressNotes,
  initialAssignedOrg,
  initialAssignedRole,
  initialPhotos,
}: {
  complaintId: string;
  initialStatus: Status;
  initialNote: string;
  initialProgressNotes: string;
  initialAssignedOrg: string;
  initialAssignedRole: "municipal" | "ngo" | "officer" | "supervisor" | "org_admin" | "system_admin" | "admin" | null;
  initialPhotos: string[];
}) {
  const router = useRouter();
  const { profile } = useDemoRole();
  const [status, setStatus] = useState<Status>(initialStatus);
  const [assignedRole, setAssignedRole] = useState<"municipal" | "ngo">(
    initialAssignedRole === "ngo" || profile.role === "ngo" ? "ngo" : "municipal",
  );
  const [assignedOrg, setAssignedOrg] = useState(
    initialAssignedOrg ||
      (profile.role === "citizen"
        ? "Pune Municipal Works & Sanitation (Demo)"
        : profile.organisation),
  );
  const [progressNotes, setProgressNotes] = useState(initialProgressNotes);
  const [note, setNote] = useState(initialNote);
  const [photos, setPhotos] = useState<string[]>(initialPhotos);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;
    if (photos.length + files.length > 3) {
      setError("You can attach up to 3 completion photos.");
      return;
    }
    try {
      const encoded = await Promise.all(
        files.slice(0, 3 - photos.length).map(compressCompletionPhoto),
      );
      setPhotos((prev) => [...prev, ...encoded]);
      setError(null);
    } catch {
      setError("Could not read one of the photos. Try JPG or PNG.");
    }
  }

  async function savePatch(nextStatus: Status, overrideOrg?: string) {
    setSaving(true);
    setError(null);
    setMessage(null);

    if (
      (nextStatus === "awaiting_verification" || nextStatus === "resolved") &&
      note.trim().length < 5
    ) {
      setError("Add a resolution explanation before marking this complaint resolved.");
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(`/api/authority/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          assigned_org: (overrideOrg ?? assignedOrg).trim(),
          assigned_role: assignedRole,
          progress_notes: progressNotes.trim(),
          note: note.trim(),
          authority_photos: photos,
          actor: profile.organisation,
          actor_role: profile.role,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not update the complaint");
      setStatus(nextStatus);
      setMessage(
        nextStatus === "awaiting_verification"
          ? "Marked resolved! Citizen has been notified to verify the fix."
          : "Complaint updated and logged to audit history.",
      );
      router.refresh();
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Could not update the complaint",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void savePatch(status);
  }

  return (
    <form onSubmit={handleSubmit} className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          Authority Action Panel
        </h2>
        <span className="pill bg-cream px-2.5 py-0.5 text-[0.65rem] font-semibold text-ink-soft">
          {profile.label}
        </span>
      </div>

      {status === "pending" && (
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            const org =
              profile.role === "citizen"
                ? "Pune Municipal Works & Sanitation (Demo)"
                : profile.organisation;
            setAssignedOrg(org);
            void savePatch("assigned", org);
          }}
          className="mt-3 w-full rounded-xl border border-plum/30 bg-plum-soft px-3.5 py-2.5 text-xs font-semibold text-plum transition hover:bg-plum hover:text-white"
        >
          Accept &amp; Assign to {profile.role === "ngo" ? "NGO" : "Municipal Team"}
        </button>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="assign-type" className="text-xs font-semibold text-ink">
            Unit type
          </label>
          <select
            id="assign-type"
            value={assignedRole}
            onChange={(e) => setAssignedRole(e.target.value as "municipal" | "ngo")}
            className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/50 px-3 py-2 text-xs font-semibold text-ink focus:border-plum focus:bg-paper focus:outline-none"
          >
            <option value="municipal">Municipal Authority</option>
            <option value="ngo">Authorised NGO</option>
          </select>
        </div>

        <div>
          <label htmlFor="assign-org" className="text-xs font-semibold text-ink">
            Assigned organisation
          </label>
          <input
            id="assign-org"
            value={assignedOrg}
            onChange={(e) => setAssignedOrg(e.target.value)}
            placeholder="Organisation name"
            className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/50 px-3 py-2 text-xs text-ink focus:border-plum focus:bg-paper focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="authority-status" className="text-xs font-semibold text-ink">
          Lifecycle status
        </label>
        <select
          id="authority-status"
          value={status}
          onChange={(event) => setStatus(event.target.value as Status)}
          className="mt-1.5 w-full rounded-xl border border-hairline bg-cream/50 px-3 py-2.5 text-sm text-ink focus:border-plum focus:bg-paper focus:outline-none"
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {value === "awaiting_verification"
                ? "Marked Resolved → Awaiting Citizen Verification"
                : STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <label htmlFor="authority-progress" className="text-xs font-semibold text-ink">
          Progress notes
        </label>
        <textarea
          id="authority-progress"
          value={progressNotes}
          onChange={(e) => setProgressNotes(e.target.value)}
          rows={2}
          maxLength={1200}
          placeholder="e.g. Field crew inspected site; cleaning truck scheduled for morning."
          className="mt-1.5 w-full resize-y rounded-xl border border-hairline bg-cream/50 px-3 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-faint/70 focus:border-plum focus:bg-paper focus:outline-none"
        />
      </div>

      <div className="mt-4">
        <label htmlFor="authority-note" className="text-xs font-semibold text-ink">
          Resolution explanation
        </label>
        <textarea
          id="authority-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          maxLength={1200}
          placeholder="e.g. Sanitation team cleared the garbage and disinfected the lane."
          className="mt-1.5 w-full resize-y rounded-xl border border-hairline bg-cream/50 px-3 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-faint/70 focus:border-plum focus:bg-paper focus:outline-none"
        />
        <p className="mt-1 text-right text-[0.65rem] text-ink-faint">{note.length}/1200</p>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Completion photo(s)</span>
          <span className="text-[0.65rem] text-ink-faint">{photos.length}/3</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {photos.map((src, idx) => (
            <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-xl border border-hairline">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Completion ${idx + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                aria-label="Remove completion photo"
                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink/80 text-white"
              >
                <CloseIcon className="h-3 w-3" />
              </button>
            </div>
          ))}
          {photos.length < 3 && (
            <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-hairline bg-cream/50 text-ink-faint transition hover:border-plum hover:text-plum">
              <CameraIcon className="h-4 w-4" />
              <span className="mt-0.5 text-[0.6rem] font-semibold">Add</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={handlePhotoUpload}
              />
            </label>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-3 flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {message}
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-sm font-semibold text-cream transition hover:bg-[#16264f] disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save Update"}
          <CheckIcon className="h-4 w-4" />
        </button>

        {status !== "awaiting_verification" && status !== "resolved" && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void savePatch("awaiting_verification")}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            Mark Resolved &amp; Request Citizen Verification
          </button>
        )}
      </div>
    </form>
  );
}
