import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSessionActive } from "@/lib/db";
import { resolveAuthoritySessionFromCookies } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function AuthorityIndexPage() {
  const store = await cookies();
  const session = resolveAuthoritySessionFromCookies(store, isSessionActive);
  if (!session) {
    redirect("/demo");
  }
  redirect("/authority/dashboard");
}
