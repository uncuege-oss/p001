"use client";

import { useAuth, hasRole, hasMinRole } from "@/components/auth-provider";
import type { UserRole } from "@/lib/supabase/types";
import type { ReactNode } from "react";

interface RoleGateProps {
  children: ReactNode;
  /** Tam eşleşme: bu rollerden biri olmalı */
  allowed?: UserRole[];
  /** Minimum seviye: bu rol veya üstü */
  min?: UserRole;
  /** Ters çevir: bu roller dışındakiler görür */
  denied?: UserRole[];
  /** Yüklenirken gösterilecek (varsayılan: hiçbir şey) */
  fallback?: ReactNode;
}

export function RoleGate({
  children,
  allowed,
  min,
  denied,
  fallback = null,
}: RoleGateProps) {
  const { role, loading } = useAuth();

  if (loading) return <>{fallback}</>;

  // denied: bu roller göremez
  if (denied && role && denied.includes(role)) return null;

  // allowed: sadece bu roller görebilir
  if (allowed && !hasRole(role, allowed)) return null;

  // min: minimum seviye kontrolü
  if (min && !hasMinRole(role, min)) return null;

  return <>{children}</>;
}
