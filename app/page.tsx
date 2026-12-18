import { cookies } from "next/headers";
import { HomeClient } from "@/components/HomeClient";
import { listComplaints } from "@/lib/db";
import { resolveCitizenIdFromCookies } from "@/lib/security";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const citizenId = resolveCitizenIdFromCookies(cookieStore);
  const recentComplaints = citizenId ? listComplaints({ citizenId }).slice(0, 3) : [];

  return <HomeClient recentComplaints={recentComplaints} />;
}
