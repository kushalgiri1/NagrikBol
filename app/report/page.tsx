import type { Metadata } from "next";
import { ReportFlow } from "@/components/ReportFlow";
import { LANGUAGES, type Language } from "@/lib/types";

export const metadata: Metadata = {
  title: "Report an issue · NagrikBol",
  description: "Speak your civic complaint in Marathi, Hindi or English.",
};

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; lang?: string }>;
}) {
  const { mode, lang } = await searchParams;
  const initialLanguage = LANGUAGES.includes(lang as Language) ? (lang as Language) : undefined;
  return (
    <div className="hero-glow min-h-[calc(100vh-72px)]">
      <ReportFlow
        initialMode={mode === "text" ? "text" : "voice"}
        initialLanguage={initialLanguage}
      />
    </div>
  );
}
