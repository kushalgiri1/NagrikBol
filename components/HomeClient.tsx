"use client";

import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  ListIcon,
  MicIcon,
  PinIcon,
  ShieldIcon,
} from "@/components/Icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ReadAloudButton } from "@/components/ReadAloudButton";
import { StatusBadge } from "@/components/StatusBadge";
import { CITIZEN_STATUS_SIMPLE } from "@/lib/i18n";
import { CATEGORY_LABELS, formatDate } from "@/lib/labels";
import type { Complaint, Language } from "@/lib/types";

const HOME_COPY: Record<
  Language,
  {
    badge: string;
    heading: string;
    subtitle: string;
    listenWelcome: string;
    reportTitle: string;
    reportDesc: string;
    reportSpeech: string;
    complaintsTitle: string;
    complaintsDesc: string;
    complaintsSpeech: string;
    helpTitle: string;
    helpDesc: string;
    helpSpeech: string;
    howTitle: string;
    howSubtitle: string;
    steps: Array<{ title: string; desc: string }>;
    recentTitle: string;
    viewAll: string;
  }
> = {
  en: {
    badge: "Simple Civic Help · Voice First",
    heading: "Speak about a problem in your area.",
    subtitle:
      "You do not need to fill long forms. Choose what you want to do below, or tap Listen to hear instructions.",
    listenWelcome:
      "Welcome to NagrikBol. You have three simple choices: Report a problem using your voice, check My complaints, or Get help.",
    reportTitle: "Report a problem",
    reportDesc: "Press the microphone and speak in your language.",
    reportSpeech: "Tap Report a problem to speak about a road, garbage, water, drain, or light issue.",
    complaintsTitle: "My complaints",
    complaintsDesc: "See what is happening with your reported problems.",
    complaintsSpeech: "Tap My complaints to check updates and confirm when work is finished.",
    helpTitle: "Get help",
    helpDesc: "Step-by-step guide with voice support.",
    helpSpeech: "Tap Get help to hear and read simple steps on how to use NagrikBol.",
    howTitle: "How it works",
    howSubtitle: "Four simple steps from your voice to fixed work.",
    steps: [
      { title: "1. Speak or write", desc: "Tell us the problem and where it is." },
      { title: "2. Team is assigned", desc: "The right local team receives your complaint." },
      { title: "3. You check the work", desc: "When the team says it is fixed, you confirm if it is done." },
      { title: "4. Higher officer helps", desc: "If work is late or not done, it goes to a higher officer." },
    ],
    recentTitle: "Your recent complaints",
    viewAll: "See all",
  },
  mr: {
    badge: "सोपी नागरिक मदत · आवाजाद्वारे तक्रार",
    heading: "तुमच्या परिसरातील समस्या बोलून सांगा.",
    subtitle:
      "लांबलचक फॉर्म भरण्याची गरज नाही. खालीलपैकी एक पर्याय निवडा किंवा ऐकण्यासाठी बटण दाबा.",
    listenWelcome:
      "नागरिकबोल मध्ये स्वागत आहे. तुमच्याकडे तीन सोपे पर्याय आहेत: तक्रार नोंदवा, माझ्या तक्रारी पहा, किंवा मदत मिळवा.",
    reportTitle: "तक्रार नोंदवा",
    reportDesc: "मायक्रोफोन दाबा आणि तुमच्या भाषेत बोला.",
    reportSpeech: "रस्ता, कचरा, पाणी, गटार किंवा दिव्याची तक्रार देण्यासाठी तक्रार नोंदवा दाबा.",
    complaintsTitle: "माझ्या तक्रारी",
    complaintsDesc: "तुम्ही केलेल्या तक्रारींची स्थिती पहा.",
    complaintsSpeech: "तुमच्या तक्रारींची माहिती पाहण्यासाठी माझ्या तक्रारी दाबा.",
    helpTitle: "मदत मिळवा",
    helpDesc: "आवाजाच्या मदतीने सोपी माहिती.",
    helpSpeech: "अॅप कसे वापरावे हे ऐकण्यासाठी आणि वाचण्यासाठी मदत मिळवा दाबा.",
    howTitle: "हे कसे काम करते",
    howSubtitle: "तुमच्या आवाजापासून काम पूर्ण होईपर्यंत चार सोपे टप्पे.",
    steps: [
      { title: "१. बोला किंवा लिहा", desc: "समस्या आणि ठिकाण सांगा." },
      { title: "२. पथक नेमले जाते", desc: "योग्य स्थानिक पथकाकडे तक्रार जाते." },
      { title: "३. तुम्ही काम तपासा", desc: "काम पूर्ण झाल्यावर ते खरेच झाले का ते सांगा." },
      { title: "४. वरिष्ठ अधिकारी मदत करतात", desc: "वेळेत काम न झाल्यास तक्रार वरिष्ठ अधिकाऱ्याकडे जाते." },
    ],
    recentTitle: "तुमच्या अलीकडील तक्रारी",
    viewAll: "सर्व पहा",
  },
  hi: {
    badge: "आसान नागरिक मदद · आवाज़ से शिकायत",
    heading: "अपने मोहल्ले की समस्या बोलकर बताएं।",
    subtitle:
      "लंबे फॉर्म भरने की ज़रूरत नहीं है। नीचे से एक विकल्प चुनें या सुनने के लिए बटन दबाएं।",
    listenWelcome:
      "नागरिकबोल में आपका स्वागत है। आपके पास तीन आसान विकल्प हैं: समस्या बताएं, मेरी शिकायतें देखें, या मदद लें।",
    reportTitle: "समस्या बताएं",
    reportDesc: "माइक्रोफ़ोन दबाएं और अपनी भाषा में बोलें।",
    reportSpeech: "सड़क, कचरा, पानी, नाली या स्ट्रीट लाइट की शिकायत करने के लिए समस्या बताएं दबाएं।",
    complaintsTitle: "मेरी शिकायतें",
    complaintsDesc: "अपनी दर्ज शिकायतों की ताज़ा जानकारी देखें।",
    complaintsSpeech: "अपनी शिकायत की स्थिति देखने के लिए मेरी शिकायतें दबाएं।",
    helpTitle: "मदद लें",
    helpDesc: "आवाज़ के साथ आसान जानकारी।",
    helpSpeech: "नागरिकबोल का उपयोग कैसे करें यह सुनने के लिए मदद लें दबाएं।",
    howTitle: "यह कैसे काम करता है",
    howSubtitle: "आपकी आवाज़ से काम पूरा होने तक चार आसान कदम।",
    steps: [
      { title: "1. बोलें या लिखें", desc: "समस्या और जगह बताएं।" },
      { title: "2. टीम तय होती है", desc: "सही स्थानीय टीम को आपकी शिकायत मिलती है।" },
      { title: "3. आप काम जांचें", desc: "टीम के काम पूरा बताने पर आप पुष्टि करें।" },
      { title: "4. बड़े अधिकारी की मदद", desc: "देरी होने या काम न होने पर शिकायत बड़े अधिकारी के पास जाती है।" },
    ],
    recentTitle: "आपकी हाल की शिकायतें",
    viewAll: "सभी देखें",
  },
  hg: {
    badge: "Aasaan Citizen Help · Voice First",
    heading: "Apne area ki problem bolkar batayein.",
    subtitle:
      "Lambe form bharne ki zaroorat nahi hai. Neeche se ek option chunein ya Listen dabayein.",
    listenWelcome:
      "NagrikBol mein aapka swagat hai. Teen aasaan options hain: Problem report karein, Meri complaints dekhein, ya Help lein.",
    reportTitle: "Report a problem",
    reportDesc: "Mic dabayein aur apni bhasha mein bolein.",
    reportSpeech: "Road, kachra, paani, naali ya light ki complaint ke liye Report a problem dabayein.",
    complaintsTitle: "My complaints",
    complaintsDesc: "Apni complaints ka current status dekhein.",
    complaintsSpeech: "Apni complaints ki update dekhne ke liye My complaints dabayein.",
    helpTitle: "Get help",
    helpDesc: "Voice ke saath aasaan guide.",
    helpSpeech: "NagrikBol kaise use karein yeh sunne ke liye Get help dabayein.",
    howTitle: "How it works",
    howSubtitle: "4 simple steps mein problem solve hoti hai.",
    steps: [
      { title: "1. Bolein ya likhein", desc: "Problem aur jagah batayein." },
      { title: "2. Team assign hoti hai", desc: "Sahi local team ko complaint milti hai." },
      { title: "3. Aap kaam check karein", desc: "Team ke complete bolne par aap confirm karein." },
      { title: "4. Higher officer help", desc: "Late hone ya kaam na hone par higher officer dekhte hain." },
    ],
    recentTitle: "Aapki haal ki complaints",
    viewAll: "Sab dekhein",
  },
};

export function HomeClient({ recentComplaints }: { recentComplaints: Complaint[] }) {
  const { lang } = useLanguage();
  const c = HOME_COPY[lang];

  return (
    <div>
      <section className="border-b border-hairline bg-paper">
        <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-md border border-hairline bg-cream px-3 py-1 text-xs font-semibold text-navy">
              <span className="h-2 w-2 rounded-full bg-teal" />
              {c.badge}
            </span>
            <ReadAloudButton text={c.listenWelcome} lang={lang} label="Listen" />
          </div>

          <h1 className="mt-5 max-w-3xl font-serif text-3xl leading-[1.15] tracking-tight text-navy sm:text-5xl">
            {c.heading}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
            {c.subtitle}
          </p>

          {/* Only 3 prominent actions for citizens */}
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="card flex flex-col justify-between border-2 border-teal bg-teal-soft/50 p-6">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal text-white">
                    <MicIcon className="h-8 w-8" />
                  </span>
                  <ReadAloudButton text={c.reportSpeech} lang={lang} label="Listen" />
                </div>
                <h2 className="mt-5 font-display text-xl font-bold text-navy">{c.reportTitle}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{c.reportDesc}</p>
              </div>
              <Link
                href="/report"
                className="btn-primary mt-6 min-h-[52px] w-full px-5 py-3.5 text-base"
              >
                <MicIcon className="h-5 w-5" />
                <span>{c.reportTitle}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>

            <div className="card flex flex-col justify-between p-6">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cream-deep text-navy">
                    <ListIcon className="h-8 w-8" />
                  </span>
                  <ReadAloudButton text={c.complaintsSpeech} lang={lang} label="Listen" />
                </div>
                <h2 className="mt-5 font-display text-xl font-bold text-navy">
                  {c.complaintsTitle}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{c.complaintsDesc}</p>
              </div>
              <Link
                href="/dashboard"
                className="btn-secondary mt-6 min-h-[52px] w-full px-5 py-3.5 text-base"
              >
                <ListIcon className="h-5 w-5 text-teal" />
                <span>{c.complaintsTitle}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>

            <div className="card flex flex-col justify-between p-6">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cream-deep text-teal">
                    <ShieldIcon className="h-8 w-8" />
                  </span>
                  <ReadAloudButton text={c.helpSpeech} lang={lang} label="Listen" />
                </div>
                <h2 className="mt-5 font-display text-xl font-bold text-navy">{c.helpTitle}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{c.helpDesc}</p>
              </div>
              <Link
                href="/help"
                className="btn-secondary mt-6 min-h-[52px] w-full px-5 py-3.5 text-base"
              >
                <ShieldIcon className="h-5 w-5 text-teal" />
                <span>{c.helpTitle}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {recentComplaints.length > 0 && (
        <section className="mx-auto w-full max-w-5xl px-4 pt-10 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-navy">{c.recentTitle}</h2>
            <Link href="/dashboard" className="text-sm font-semibold text-teal hover:underline">
              {c.viewAll}
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {recentComplaints.map((item) => {
              const simple = CITIZEN_STATUS_SIMPLE[lang]?.[item.status] || item.status;
              return (
                <Link
                  key={item.id}
                  href={`/dashboard/${item.id}`}
                  className="card block p-4 transition hover:border-teal"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-faint">
                      {item.id}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-2 font-semibold text-navy">
                    {CATEGORY_LABELS[lang][item.category]}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-soft">
                    <PinIcon className="h-3.5 w-3.5 shrink-0 text-teal" />
                    <span className="truncate">{item.location}</span>
                  </p>
                  <p className="mt-2 text-xs font-medium text-teal">{simple}</p>
                  <p className="mt-1 text-[0.72rem] text-ink-faint">
                    {formatDate(item.updated_at)}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section id="how-it-works" className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy">{c.howTitle}</h2>
            <p className="mt-1 text-sm text-ink-soft">{c.howSubtitle}</p>
          </div>
          <ReadAloudButton
            text={`${c.howTitle}. ${c.steps.map((s) => `${s.title}: ${s.desc}`).join(" ")}`}
            lang={lang}
            label="Listen"
          />
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {c.steps.map((step) => (
            <div key={step.title} className="card p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-soft text-teal">
                <CheckIcon className="h-4 w-4" />
              </span>
              <h3 className="mt-3 text-base font-bold text-navy">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
