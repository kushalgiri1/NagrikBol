import type { Category, Language, PriorityLevel, Status, Urgency } from "./types";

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
  pending: "bg-[#FDF6E7] text-[#8A5A10] ring-[#E8D5A7]",
  assigned: "bg-[#EAF3F1] text-[#245C67] ring-[#BBD8D3]",
  in_progress: "bg-[#EDF2F7] text-[#17243B] ring-[#CBD5E1]",
  awaiting_verification: "bg-[#FEF3E6] text-[#9C4E12] ring-[#F3CFA6]",
  resolved: "bg-[#EAF3F1] text-[#1F635F] ring-[#A8D5CF]",
  disputed: "bg-[#FBEAEA] text-[#B83A3A] ring-[#E8BABA]",
  under_review: "bg-[#F3F0FA] text-[#4C3592] ring-[#D6CCF0]",
  reopened: "bg-[#FDF6E7] text-[#8A5A10] ring-[#E8D5A7]",
};

export const URGENCY_STYLES: Record<Urgency, string> = {
  low: "bg-[#F0F0EC] text-[#647084] ring-[#E3E2DC]",
  medium: "bg-[#FDF6E7] text-[#8A5A10] ring-[#E8D5A7]",
  high: "bg-[#FBEAEA] text-[#B83A3A] ring-[#E8BABA]",
};

export const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  Normal: "bg-[#F0F0EC] text-[#647084] ring-[#E3E2DC]",
  Medium: "bg-[#FDF6E7] text-[#8A5A10] ring-[#E8D5A7]",
  High: "bg-[#FEF3E6] text-[#9C4E12] ring-[#F3CFA6]",
  Urgent: "bg-[#FBEAEA] text-[#B83A3A] ring-[#E8BABA]",
  Critical: "bg-[#B83A3A] text-white ring-[#9A2C2C]",
};

export const PLAIN_STATUS_HELP: Record<Language, Record<Status, string>> = {
  en: {
    pending: "We received your complaint. A local ward officer will review it soon.",
    assigned: "A team has been assigned to fix this problem.",
    in_progress: "Work has started on your complaint.",
    awaiting_verification: "The team says the work is done. Please check and tell us if it is fixed.",
    resolved: "You confirmed the problem is solved. Thank you!",
    disputed: "You told us the problem is not solved. A higher officer is reviewing it.",
    under_review: "Your complaint has been sent to a higher officer for action.",
    reopened: "Your complaint was reopened for more work.",
  },
  hi: {
    pending: "आपकी शिकायत मिल गई है। जल्द ही वार्ड अधिकारी इसे देखेंगे।",
    assigned: "इस समस्या को ठीक करने के लिए एक टीम लगा दी गई है।",
    in_progress: "आपकी शिकायत पर काम शुरू हो गया है।",
    awaiting_verification: "टीम ने काम पूरा बताया है। कृपया जांच कर बताएं कि समस्या ठीक हुई या नहीं।",
    resolved: "आपने पुष्टि की कि समस्या हल हो गई है। धन्यवाद!",
    disputed: "आपने बताया कि समस्या अभी भी बनी है। उच्च अधिकारी इसकी जांच कर रहे हैं।",
    under_review: "आपकी शिकायत कार्रवाई के लिए उच्च अधिकारी को भेजी गई है।",
    reopened: "अतिरिक्त काम के लिए आपकी शिकायत फिर से खोली गई है।",
  },
  mr: {
    pending: "तुमची तक्रार नोंदवली आहे. प्रभाग अधिकारी लवकरच ती पाहतील.",
    assigned: "ही समस्या सोडवण्यासाठी पथक नेमले आहे.",
    in_progress: "तुमच्या तक्रारीवर काम सुरू झाले आहे.",
    awaiting_verification: "पथकाने काम पूर्ण झाल्याचे सांगितले आहे. कृपया तपासून खात्री करा.",
    resolved: "समस्या सुटल्याची तुम्ही खात्री केली आहे. धन्यवाद!",
    disputed: "समस्या अजून सुटली नसल्याचे तुम्ही कळवले आहे. वरिष्ठ अधिकारी तपास करत आहेत.",
    under_review: "तुमची तक्रार कारवाईसाठी वरिष्ठ अधिकाऱ्याकडे पाठवली आहे.",
    reopened: "पुढील कामासाठी तुमची तक्रार पुन्हा सुरू केली आहे.",
  },
  hg: {
    pending: "Aapki complaint mil gayi hai. Ward officer jaldi check karenge.",
    assigned: "Problem fix karne ke liye team assign ho gayi hai.",
    in_progress: "Aapki complaint par kaam shuru ho gaya hai.",
    awaiting_verification: "Team ne kaam poora bataya hai. Please check karke confirm karein.",
    resolved: "Aapne confirm kiya ki problem solve ho gayi. Shukriya!",
    disputed: "Aapne bataya ki problem abhi bhi hai. Higher officer review kar rahe hain.",
    under_review: "Aapki complaint action ke liye higher officer ko bheji gayi hai.",
    reopened: "Aur kaam ke liye complaint dobara kholi gayi hai.",
  },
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
