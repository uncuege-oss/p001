"use client";

import { useAuth } from "@/components/auth-provider";
import { Menu } from "lucide-react";

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { name, role } = useAuth();

  const roleBadge: Record<string, string> = {
    admin: "bg-red-100 text-red-700",
    supervisor: "bg-amber-100 text-amber-700",
    technician: "bg-blue-100 text-blue-700",
    viewer: "bg-zinc-100 text-zinc-600",
  };

  return (
    <header className="flex h-14 items-center gap-4 border-b border-zinc-200 bg-white px-4 lg:px-6">
      <button
        onClick={onMenuClick}
        className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="flex-1" />

      <div className="flex items-center gap-2">
        {role && (
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${roleBadge[role] ?? ""}`}
          >
            {role}
          </span>
        )}
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-700">
          {name.charAt(0).toUpperCase()}
        </div>
        <span className="hidden text-sm font-medium text-zinc-700 sm:block">
          {name}
        </span>
      </div>
    </header>
  );
}
