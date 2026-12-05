import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthorityDashboard } from "@/components/AuthorityDashboard";
import { BuildingIcon, ShieldIcon } from "@/components/Icons";
import { RoleSwitcher } from "@/components/RoleSwitcher";
import { isSessionActive } from "@/lib/db";
import { resolveAuthoritySessionFromCookies } from "@/lib/security";

export const metadata: Metadata = {
  title: "Authority Dashboard · NagrikBol",
  description: "Protected municipal and NGO complaint management workspace.",
};

export const dynamic = "force-dynamic";

export default async function AuthorityDashboardPage() {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    redirect("/demo");
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="pill inline-flex items-center gap-1.5 bg-ink px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-cream">
              <BuildingIcon className="h-3.5 w-3.5" />
              {session.organisation}
            </span>
            <span className="pill inline-flex items-center gap-1.5 border border-amber-300 bg-amber-50 px-2.5 py-1 text-[0.65rem] font-semibold text-amber-900">
              {session.name} · Role: {session.role}
            </span>
          </div>
          <h1 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
            Authority Complaint Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
            Accept and assign complaints, upload completion evidence, review citizen disputes, and
            track escalations for your authorised organisation.
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-hairline bg-paper/70 px-4 py-3">
        <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p className="text-[0.72rem] leading-relaxed text-ink-soft">
          Organisation isolation is enforced on the backend: you only see unassigned complaints and
          complaints assigned to <strong>{session.organisation}</strong> (unless signed in as
          Supervisor or System Admin).
        </p>
      </div>

      {process.env.NAGRIKBOL_DEMO_MODE !== "false" && (
        <div className="mt-4">
          <RoleSwitcher />
        </div>
      )}

      <AuthorityDashboard />
    </div>
  );
}
