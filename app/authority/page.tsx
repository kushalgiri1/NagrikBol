import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSessionActive } from "@/lib/db";
import { isAuthorityRole, SESSION_COOKIE, verifySessionToken } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function AuthorityIndexPage() {
  const store = await cookies();
  const session = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!session || !isSessionActive(session.nonce) || !isAuthorityRole(session.role)) {
    redirect("/authority/login");
  }
  redirect("/authority/dashboard");
}
