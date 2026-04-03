import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { RoleGate } from "@/components/role-gate";

export default async function TesislerPage() {
  const supabase = await createClient();

  const [facilitiesRes, assignmentsRes] = await Promise.all([
    supabase
      .from("facilities")
      .select("id, code, name, neighborhood, is_active")
      .order("name"),
    supabase
      .from("user_facilities")
      .select("facility_id, user:profiles!user_id(name)"),
  ]);

  const facilities = facilitiesRes.data ?? [];

  // facility_id -> yetkili isim map'i
  const assignMap = new Map<string, string>();
  for (const row of (assignmentsRes.data ?? []) as any[]) {
    const name = row.user?.name;
    if (name) {
      const existing = assignMap.get(row.facility_id);
      assignMap.set(row.facility_id, existing ? `${existing}, ${name}` : name);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Building2 className="h-6 w-6 text-zinc-400" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tesisler</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Toplam {facilities.length} tesis
            </p>
          </div>
        </div>

        <RoleGate min="supervisor">
          <Link
            href="/tesisler/yeni"
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Yeni Tesis
          </Link>
        </RoleGate>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
              <th className="px-4 py-3 font-medium text-zinc-500">Kod</th>
              <th className="px-4 py-3 font-medium text-zinc-500">Ad</th>
              <th className="px-4 py-3 font-medium text-zinc-500 hidden sm:table-cell">Mahalle</th>
              <th className="px-4 py-3 font-medium text-zinc-500 hidden md:table-cell">Yetkili</th>
              <th className="px-4 py-3 font-medium text-zinc-500">Durum</th>
            </tr>
          </thead>
          <tbody>
            {facilities.map((f) => (
              <tr
                key={f.id}
                className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 transition-colors"
              >
                <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                  {f.code ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/tesisler/${f.id}`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {f.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-zinc-500 hidden sm:table-cell">
                  {f.neighborhood ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-500 hidden md:table-cell">
                  {assignMap.get(f.id) ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      f.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {f.is_active ? "Aktif" : "Pasif"}
                  </span>
                </td>
              </tr>
            ))}
            {facilities.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-zinc-400">
                  Henuz tesis kaydi yok
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
