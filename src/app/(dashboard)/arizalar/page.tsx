import Link from "next/link";
import { AlertTriangle, Plus } from "lucide-react";
import { RoleGate } from "@/components/role-gate";

export default function ArizalarPage() {
  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-6 w-6 text-zinc-400" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Arizalar</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Ariza bildirimleri ve takip
            </p>
          </div>
        </div>

        <RoleGate min="technician">
          <Link
            href="/arizalar/yeni"
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Yeni Ariza
          </Link>
        </RoleGate>
      </div>
    </div>
  );
}
