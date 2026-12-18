"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { DemoRole } from "@/lib/types";

export interface RoleProfile {
  role: DemoRole;
  label: string;
  organisation: string;
}

export interface ClientSession {
  userId: string;
  email?: string;
  role: DemoRole;
  organisation: string;
  name: string;
}

export const ROLE_PROFILES: Record<DemoRole, RoleProfile> = {
  citizen: {
    role: "citizen",
    label: "Citizen",
    organisation: "Personal Device (Citizen)",
  },
  municipal: {
    role: "municipal",
    label: "Vashi Ward Officer — Demo",
    organisation: "Municipal Administration — Demo",
  },
  zone_supervisor: {
    role: "zone_supervisor",
    label: "Zone Supervisor — Demo",
    organisation: "Municipal Administration — Demo",
  },
  area_officer: {
    role: "area_officer",
    label: "Vashi Naka Area Officer — Demo",
    organisation: "Vashi Naka Area Office (Demo)",
  },
  field_supervisor: {
    role: "field_supervisor",
    label: "Road Maintenance Supervisor — Demo",
    organisation: "Vashi Naka Area Office (Demo)",
  },
  field_worker: {
    role: "field_worker",
    label: "Field Worker 1 — Demo",
    organisation: "Vashi Naka Area Office (Demo)",
  },
  ngo: {
    role: "ngo",
    label: "NGO Coordinator — Demo",
    organisation: "JanAwaaz Civic Watch NGO (Demo)",
  },
  ngo_member: {
    role: "ngo_member",
    label: "NGO Field Member — Demo",
    organisation: "JanAwaaz Civic Watch NGO (Demo)",
  },
  officer: {
    role: "officer",
    label: "Ward Officer — Demo",
    organisation: "Municipal Administration — Demo",
  },
  supervisor: {
    role: "supervisor",
    label: "Zone Supervisor — Demo",
    organisation: "Zone & Civic Oversight Office (Demo)",
  },
  org_admin: {
    role: "org_admin",
    label: "Organisation Admin — Demo",
    organisation: "Pune Municipal Works & Sanitation (Demo)",
  },
  system_admin: {
    role: "system_admin",
    label: "Municipal Administrator — Demo",
    organisation: "Municipal Administration — Demo",
  },
  admin: {
    role: "admin",
    label: "Municipal Administrator — Demo",
    organisation: "Municipal Administration — Demo",
  },
};

const STORAGE_KEY = "nagrikbol_demo_role";

interface RoleContextValue {
  role: DemoRole;
  profile: RoleProfile;
  session: ClientSession | null;
  authenticated: boolean;
  loading: boolean;
  refreshSession: () => Promise<ClientSession | null>;
  setRole: (role: DemoRole, userId?: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue>({
  role: "citizen",
  profile: ROLE_PROFILES.citizen,
  session: null,
  authenticated: false,
  loading: true,
  refreshSession: async () => null,
  setRole: async () => ({ ok: false }),
  logout: async () => {},
});

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<DemoRole>("citizen");
  const [session, setSession] = useState<ClientSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async (): Promise<ClientSession | null> => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { session?: ClientSession | null };
        if (data.session?.role && data.session.role in ROLE_PROFILES) {
          setSession(data.session);
          setRoleState(data.session.role);
          try {
            window.localStorage.setItem(STORAGE_KEY, data.session.role);
          } catch {
            // Ignore storage errors
          }
          return data.session;
        }
      }
      setSession(null);
      setRoleState("citizen");
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      return null;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  async function setRole(next: DemoRole, userId?: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: next, userId }),
      });
      const raw = await res.text();
      let data: { session?: ClientSession; error?: string } = {};
      try {
        data = JSON.parse(raw) as { session?: ClientSession; error?: string };
      } catch {
        // Non-JSON response
      }
      if (!res.ok || !data.session) {
        return { ok: false, error: data.error || `Demo login failed (HTTP ${res.status}).` };
      }
      setSession(data.session);
      setRoleState(data.session.role);
      try {
        window.localStorage.setItem(STORAGE_KEY, data.session.role);
      } catch {
        // Ignore storage errors
      }
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while switching demo role." };
    }
  }

  async function logout() {
    setSession(null);
    setRoleState("citizen");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore
    }
  }

  return (
    <RoleContext.Provider
      value={{
        role,
        profile: ROLE_PROFILES[role],
        session,
        authenticated: Boolean(session),
        loading,
        refreshSession,
        setRole,
        logout,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useDemoRole() {
  return useContext(RoleContext);
}
