import type { Category, Language, Status, Urgency } from "./types";

export const CATEGORY_LABELS: Record<Language, Record<Category, string>> = {
  en: {
    pothole: "Potholes & roads",
    garbage: "Garbage",
    water: "Water leakage",
    drainage: "Drainage",
    streetlight: "Streetlight",
    other: "Other issue",
  },
  mr: {
    pothole: "खड्डे व रस्ते",
    garbage: "कचरा",
    water: "पाणी गळती",
    drainage: "गटार / सांडपाणी",
    streetlight: "स्ट्रीट लाइट",
    other: "इतर समस्या",
  },
  hi: {
    pothole: "गड्ढे व सड़कें",
    garbage: "कूड़ा",
    water: "पानी लीक",
    drainage: "नाली / सीवर",
    streetlight: "स्ट्रीट लाइट",
    other: "अन्य समस्या",
  },
  hg: {
    pothole: "Khadda & Road",
    garbage: "Kachra / Garbage",
    water: "Paani Leak",
    drainage: "Gutter / Naali",
    streetlight: "Streetlight",
    other: "Other Issue",
  },
};

export const URGENCY_LABELS: Record<Language, Record<Urgency, string>> = {
  en: { low: "Low", medium: "Medium", high: "Urgent" },
  mr: { low: "कमी", medium: "मध्यम", high: "तातडीचे" },
  hi: { low: "कमी", medium: "सामान्य", high: "तात्कालिक" },
  hg: { low: "Kam", medium: "Normal", high: "Turant / Urgent" },
};

export const STATUS_LABELS: Record<Status, string> = {
  pending: "Submitted",
  assigned: "Assigned",
  in_progress: "In progress",
  awaiting_verification: "Awaiting citizen verification",
  resolved: "Citizen verified",
  disputed: "Disputed",
  under_review: "Under review",
  reopened: "Reopened",
};

export const LANGUAGE_LABELS: Record<Language, string> = {
  mr: "मराठी",
  hi: "हिन्दी",
  hg: "Hinglish",
  en: "English",
};

export const LANGUAGE_NAMES: Record<Language, string> = {
  mr: "Marathi",
  hi: "Hindi",
  hg: "Hinglish",
  en: "English",
};

export const STATUS_STYLES: Record<Status, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200/70",
  assigned: "bg-sky-50 text-sky-800 ring-sky-200/70",
  in_progress: "bg-indigo-50 text-indigo-800 ring-indigo-200/70",
  awaiting_verification: "bg-orange-50 text-orange-800 ring-orange-200/80",
  resolved: "bg-emerald-50 text-emerald-800 ring-emerald-200/70",
  disputed: "bg-rose-50 text-rose-800 ring-rose-200/80",
  under_review: "bg-purple-50 text-purple-800 ring-purple-200/70",
  reopened: "bg-amber-100 text-amber-900 ring-amber-300/80",
};

export const URGENCY_STYLES: Record<Urgency, string> = {
  low: "bg-slate-100 text-slate-700 ring-slate-200",
  medium: "bg-amber-50 text-amber-800 ring-amber-200/70",
  high: "bg-rose-50 text-rose-800 ring-rose-200/70",
};

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}
