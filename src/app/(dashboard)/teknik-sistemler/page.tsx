import Link from "next/link";
import { Cpu, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { RoleGate } from "@/components/role-gate";

export default async function TeknikSistemlerPage() {
  const supabase = await createClient();

  const { data: systems } = await supabase
    .from("technical_systems")
    .select(
      `id, name, code, brand, model, is_active,
       facility:facilities!facility_id(name),
       system_type:dictionary_items!system_type_id(label)`
    )
    .order("name");

  const items = (systems ?? []) as any[];

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Cpu className="h-6 w-6 text-zinc-400" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Teknik Sistemler</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Toplam {items.length} envanter karti
            </p>
          </div>
        </div>

        <RoleGate min="supervisor">
          <Link
            href="/teknik-sistemler/yeni"
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Yeni Sistem
          </Link>
        </RoleGate>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
              <th className="px-4 py-3 font-medium text-zinc-500">Kod</th>
              <th className="px-4 py-3 font-medium text-zinc-500">Ad</th>
              <th className="px-4 py-3 font-medium text-zinc-500 hidden sm:table-cell">Tur</th>
              <th className="px-4 py-3 font-medium text-zinc-500 hidden md:table-cell">Tesis</th>
              <th className="px-4 py-3 font-medium text-zinc-500 hidden lg:table-cell">Marka / Model</th>
              <th className="px-4 py-3 font-medium text-zinc-500">Durum</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr
                key={s.id}
                className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 transition-colors"
              >
                <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                  {s.code ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/teknik-sistemler/${s.id}`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {s.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-zinc-500 hidden sm:table-cell">
                  {s.system_type?.label ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-500 hidden md:table-cell">
                  {s.facility?.name ?? "—"}
                </td>
                <td className="px-4 py-3 text-zinc-500 hidden lg:table-cell">
                  {[s.brand, s.model].filter(Boolean).join(" ") || "—"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                      s.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {s.is_active ? "Aktif" : "Pasif"}
                  </span>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-400">
                  Henuz envanter karti yok
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
