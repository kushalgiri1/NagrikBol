import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, CheckIcon, ListIcon, MicIcon, ShieldIcon } from "@/components/Icons";
import { ReadAloudButton } from "@/components/ReadAloudButton";

export const metadata: Metadata = {
  title: "Get Help · NagrikBol",
};

const HELP_STEPS = [
  {
    num: "Step 1",
    title: "Report a Problem by Voice or Text",
    body: "Tap 'Report a Problem', choose Marathi, Hindi, Hinglish, or English, and speak into your phone or type what happened. Add your street or landmark and a photo if you have one.",
    speech: "Step 1. Tap Report a Problem, choose your language, and speak or type what is wrong in your street. Tell us the location and add a photo if you can.",
    icon: MicIcon,
    href: "/report",
    cta: "Report a Problem",
  },
  {
    num: "Step 2",
    title: "Track Your Complaint",
    body: "Open 'Track My Complaint' to see your Complaint ID, which department or officer is handling it, and what work has been done so far.",
    speech: "Step 2. Open Track My Complaint to see your Complaint ID, which officer is handling it, and the latest update.",
    icon: ListIcon,
    href: "/dashboard",
    cta: "Track My Complaint",
  },
  {
    num: "Step 3",
    title: "Confirm If the Work Is Done",
    body: "When an officer marks your problem fixed, we ask you to check on the ground. Tap 'Problem Solved' if it is fixed, or 'Problem Not Solved' to send it back for review.",
    speech: "Step 3. When the officer says the work is done, check it yourself. Tap Problem Solved if it is fixed, or Problem Not Solved if it is still broken.",
    icon: CheckIcon,
    href: "/dashboard",
    cta: "Verify Completed Work",
  },
  {
    num: "Step 4",
    title: "Send to a Higher Officer (Escalate)",
    body: "If nobody responds or the deadline passes without action, open your complaint and tap 'Send to Higher Officer'. Your full complaint history is sent to the supervisor or municipal administrator.",
    speech: "Step 4. If nobody takes action or the deadline passes, open your complaint and tap Send to Higher Officer. Your complaint goes to the supervisor or municipal administrator.",
    icon: ShieldIcon,
    href: "/dashboard",
    cta: "View Escalation Options",
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-20 pt-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-plum">
            Citizen Help Guide
          </p>
          <h1 className="mt-2 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
            How NagrikBol works
          </h1>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-ink-soft">
            Simple steps to report a problem, check progress, verify repairs, and ask a higher
            officer for help.
          </p>
        </div>
        <ReadAloudButton
          text="How NagrikBol works. Step 1: Tap Report a Problem and speak or write your issue. Step 2: Track your complaint to see which officer is working on it. Step 3: Check and confirm if the work is actually done. Step 4: If nobody acts, tap Send to Higher Officer."
          label="Listen to full guide"
        />
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {HELP_STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.num} className="card flex flex-col justify-between gap-4 p-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="pill bg-plum-soft px-3 py-1 text-xs font-semibold text-plum">
                    {step.num}
                  </span>
                  <ReadAloudButton text={step.speech} label="Listen" />
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-plum-soft text-plum">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h2 className="text-lg font-semibold text-ink">{step.title}</h2>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{step.body}</p>
              </div>

              <Link
                href={step.href}
                className="inline-flex items-center gap-2 text-sm font-semibold text-plum hover:underline"
              >
                {step.cta}
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
