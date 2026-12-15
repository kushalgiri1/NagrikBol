import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthorityDashboard } from "@/components/AuthorityDashboard";
import { BuildingIcon, ShieldIcon } from "@/components/Icons";
import { RoleSwitcher } from "@/components/RoleSwitcher";
import { isSessionActive } from "@/lib/db";
import { getAuthorityTierLabel, resolveAuthoritySessionFromCookies } from "@/lib/security";

export const metadata: Metadata = {
  title: "Authority Console · NagrikBol",
  description: "Operational municipal and NGO complaint management workspace.",
};

export const dynamic = "force-dynamic";

export default async function AuthorityDashboardPage() {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    redirect("/demo");
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-navy px-2.5 py-1 text-xs font-semibold text-white">
              <BuildingIcon className="h-3.5 w-3.5" />
              {session.organisation}
            </span>
            <span className="inline-flex items-center rounded-md border border-hairline bg-paper px-2.5 py-1 text-xs font-semibold text-teal">
              {getAuthorityTierLabel(session.role)}
            </span>
            <span className="text-xs font-medium text-ink-soft">
              Signed in as {session.name}
              {session.assignedWard ? ` · Ward: ${session.assignedWard}` : ""}
            </span>
          </div>
          <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Authority Operations Console
          </h1>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-hairline bg-paper px-3 py-2 text-xs text-ink-soft">
          <ShieldIcon className="h-4 w-4 shrink-0 text-teal" />
          <span>
            Scoped access enforced ·{" "}
            {process.env.NAGRIKBOL_DEMO_MODE !== "false" ? "Demo mode active" : "Production scope"}
          </span>
        </div>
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
