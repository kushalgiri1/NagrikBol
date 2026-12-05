"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon, ShieldIcon } from "@/components/Icons";
import { useDemoRole } from "@/components/RoleProvider";

export default function CitizenRegisterPage() {
  const router = useRouter();
  const { setRole } = useDemoRole();
  const [loading, setLoading] = useState(false);

  async function enterCitizenDemo() {
    setLoading(true);
    await setRole("citizen");
    setLoading(false);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md items-center px-4 py-12 sm:px-6">
      <div className="card w-full p-6 sm:p-8">
        <span className="pill inline-flex items-center gap-1.5 bg-plum-soft px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-plum">
          <ShieldIcon className="h-3.5 w-3.5" />
          Demo Mode Active
        </span>
        <h1 className="mt-3 font-serif text-3xl tracking-tight text-ink">No Sign-Up Needed</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          NagrikBol is running in Demo Mode. You can report issues and track complaints directly
          without creating an account.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void enterCitizenDemo()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-plum px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-plum-deep disabled:opacity-50"
          >
            {loading ? "Entering…" : "Open Citizen Dashboard"}
            <ArrowRightIcon className="h-4 w-4" />
          </button>
          <Link
            href="/demo"
            className="inline-flex w-full items-center justify-center rounded-full border border-hairline bg-paper px-5 py-3 text-xs font-semibold text-ink hover:border-plum"
          >
            Open Demo Role Switcher
          </Link>
        </div>
      </div>
    </div>
  );
}
