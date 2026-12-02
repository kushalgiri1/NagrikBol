"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { DemoRole } from "@/lib/types";

export interface RoleProfile {
  role: DemoRole;
  label: string;
  organisation: string;
}

export const ROLE_PROFILES: Record<DemoRole, RoleProfile> = {
  citizen: {
    role: "citizen",
    label: "Citizen",
    organisation: "Personal Device (Citizen)",
  },
  municipal: {
    role: "municipal",
    label: "Municipal Authority",
    organisation: "Pune Municipal Works & Sanitation (Demo)",
  },
  ngo: {
    role: "ngo",
    label: "NGO",
    organisation: "JanAwaaz Civic Watch NGO (Demo)",
  },
  officer: {
    role: "officer",
    label: "Assigned Officer",
    organisation: "Pune Municipal Works & Sanitation (Demo)",
  },
  supervisor: {
    role: "supervisor",
    label: "Supervisor",
    organisation: "Pune Civic Oversight Office (Demo)",
  },
  org_admin: {
    role: "org_admin",
    label: "Organisation Admin",
    organisation: "Pune Municipal Works & Sanitation (Demo)",
  },
  system_admin: {
    role: "system_admin",
    label: "System Admin",
    organisation: "NagrikBol Administration (Demo)",
  },
  admin: {
    role: "admin",
    label: "Administrator",
    organisation: "NagrikBol Administration (Demo)",
  },
};

const STORAGE_KEY = "nagrikbol_demo_role";

interface RoleContextValue {
  role: DemoRole;
  profile: RoleProfile;
  setRole: (role: DemoRole) => Promise<void>;
  logout: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue>({
  role: "citizen",
  profile: ROLE_PROFILES.citizen,
  setRole: async () => {},
  logout: async () => {},
});

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<DemoRole>("citizen");

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { session?: { role?: DemoRole } | null };
          if (data.session?.role && data.session.role in ROLE_PROFILES) {
            setRoleState(data.session.role);
            return;
          }
        }
        const saved = window.localStorage.getItem(STORAGE_KEY) as DemoRole | null;
        if (saved && saved in ROLE_PROFILES) {
          setRoleState(saved);
        }
      } catch {
        // Ignore
      }
    })();
  }, []);

  async function setRole(next: DemoRole) {
    setRoleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: next }),
      });
    } catch {
      // Ignore storage/network errors
    }
  }

  async function logout() {
    setRoleState("citizen");
    try {
      window.localStorage.setItem(STORAGE_KEY, "citizen");
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore
    }
  }

  return (
    <RoleContext.Provider value={{ role, profile: ROLE_PROFILES[role], setRole, logout }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useDemoRole() {
  return useContext(RoleContext);
}
