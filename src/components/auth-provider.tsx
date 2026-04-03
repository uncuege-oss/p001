"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/lib/supabase/types";

interface AuthState {
  userId: string | null;
  name: string;
  role: UserRole | null;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({
  userId: null,
  name: "",
  role: null,
  loading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    userId: null,
    name: "",
    role: null,
    loading: true,
  });

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        setState({ userId: null, name: "", role: null, loading: false });
        return;
      }

      supabase
        .from("profiles")
        .select("name, role")
        .eq("id", user.id)
        .single()
        .then(({ data: profile }) => {
          setState({
            userId: user.id,
            name: profile?.name ?? user.email ?? "",
            role: (profile?.role as UserRole) ?? null,
            loading: false,
          });
        });
    });
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth() {
  return useContext(AuthContext);
}

// ── Yardımcı: rol kontrol fonksiyonları ──

const ROLE_LEVEL: Record<UserRole, number> = {
  viewer: 0,
  technician: 1,
  supervisor: 2,
  admin: 3,
};

/** Kullanıcının belirtilen rollerden birine sahip olup olmadığını döner */
export function hasRole(
  userRole: UserRole | null,
  allowed: UserRole[]
): boolean {
  if (!userRole) return false;
  return allowed.includes(userRole);
}

/** Kullanıcının minimum belirtilen rol seviyesinde olup olmadığını döner */
export function hasMinRole(
  userRole: UserRole | null,
  minRole: UserRole
): boolean {
  if (!userRole) return false;
  return ROLE_LEVEL[userRole] >= ROLE_LEVEL[minRole];
}
