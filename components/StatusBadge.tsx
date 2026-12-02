import { STATUS_LABELS, STATUS_STYLES, URGENCY_LABELS, URGENCY_STYLES } from "@/lib/labels";
import type { Status, Urgency } from "@/lib/types";

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`pill inline-flex items-center gap-1.5 px-2.5 py-1 text-[0.7rem] font-semibold ring-1 ring-inset ${STATUS_STYLES[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span
      className={`pill inline-flex items-center px-2.5 py-1 text-[0.7rem] font-semibold ring-1 ring-inset ${URGENCY_STYLES[urgency]}`}
    >
      {URGENCY_LABELS.en[urgency]}
    </span>
  );
}
