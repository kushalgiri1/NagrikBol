import { cookies } from "next/headers";
import { HomeClient } from "@/components/HomeClient";
import { listComplaints } from "@/lib/db";
import { resolveCitizenIdFromCookies } from "@/lib/security";
import type { Complaint } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let recentComplaints: Complaint[] = [];
  try {
    const cookieStore = await cookies();
    const citizenId = resolveCitizenIdFromCookies(cookieStore);
    if (citizenId) {
      recentComplaints = listComplaints({ citizenId }).slice(0, 3);
    }
  } catch {
    recentComplaints = [];
  }

  return <HomeClient recentComplaints={recentComplaints} />;
}
