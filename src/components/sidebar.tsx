"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Building2,
  Cpu,
  Wrench,
  AlertTriangle,
  Package,
  Users,
  CreditCard,
  BookOpen,
  BarChart3,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useAuth, hasMinRole } from "@/components/auth-provider";
import type { UserRole } from "@/lib/supabase/types";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  minRole?: UserRole;
  children?: { label: string; href: string }[];
}

const navigation: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Tesisler", href: "/tesisler", icon: Building2 },
  { label: "Teknik Sistemler", href: "/teknik-sistemler", icon: Cpu },
  { label: "Bakım", href: "/bakim", icon: Wrench },
  { label: "Arızalar", href: "/arizalar", icon: AlertTriangle },
  { label: "Stok", href: "/stok", icon: Package },
  { label: "Abonelikler", href: "/abonelikler", icon: CreditCard },
  { label: "Personel", href: "/personel", icon: Users },
  {
    label: "Raporlar",
    href: "/raporlar",
    icon: BarChart3,
    children: [
      { label: "Arıza Raporu", href: "/raporlar/arizalar" },
      { label: "Bakım Raporu", href: "/raporlar/bakim" },
      { label: "Stok Raporu", href: "/raporlar/stok" },
      { label: "Maliyet", href: "/raporlar/maliyet" },
      { label: "KPI", href: "/raporlar/kpi" },
    ],
  },
  { label: "Sozlukler", href: "/sozlukler", icon: BookOpen, minRole: "admin" as UserRole },
  { label: "Kullanicilar", href: "/kullanicilar", icon: Users, minRole: "admin" as UserRole },
];

function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const isActive =
    item.href === "/"
      ? pathname === "/"
      : pathname.startsWith(item.href);
  const [open, setOpen] = useState(isActive && !!item.children);
  const Icon = item.icon;

  if (item.children) {
    return (
      <div>
        <button
          onClick={() => setOpen(!open)}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive
              ? "bg-blue-50 text-blue-700"
              : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">{item.label}</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform",
              open && "rotate-180"
            )}
          />
        </button>
        {open && (
          <div className="ml-7 mt-1 space-y-1 border-l border-zinc-200 pl-3">
            {item.children.map((child) => {
              const childActive = pathname === child.href;
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  className={cn(
                    "block rounded-md px-3 py-1.5 text-sm transition-colors",
                    childActive
                      ? "font-medium text-blue-700"
                      : "text-zinc-500 hover:text-zinc-900"
                  )}
                >
                  {child.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        isActive
          ? "bg-blue-50 text-blue-700"
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {item.label}
    </Link>
  );
}

export function Sidebar() {
  const router = useRouter();
  const { role } = useAuth();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const visibleNav = navigation.filter(
    (item) => !item.minRole || hasMinRole(role, item.minRole)
  );

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-zinc-200 bg-white">
      {/* Logo */}
      <div className="flex h-14 items-center border-b border-zinc-200 px-4">
        <span className="text-lg font-bold tracking-tight text-zinc-900">
          NTGRVTY
        </span>
        <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
          CMMS
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map((item) => (
          <NavLink key={item.href} item={item} />
        ))}
      </nav>

      {/* Logout */}
      <div className="border-t border-zinc-200 p-3">
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
        >
          <LogOut className="h-4 w-4" />
          Çıkış Yap
        </button>
      </div>
    </aside>
  );
}
