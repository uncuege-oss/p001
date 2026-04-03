import { createClient } from "@/lib/supabase/server";
import { MaintenanceForm } from "./maintenance-form";

export default async function YeniBakimPage() {
  const supabase = await createClient();

  // Önce kategori ID'lerini al
  const catIds = await Promise.all([
    supabase
      .from("dictionary_categories")
      .select("id")
      .eq("code", "maintenance_type")
      .single(),
    supabase
      .from("dictionary_categories")
      .select("id")
      .eq("code", "priority")
      .single(),
    supabase
      .from("dictionary_categories")
      .select("id")
      .eq("code", "status")
      .single(),
  ]);

  const maintTypeCatId = (catIds[0].data as { id: string } | null)?.id ?? "";
  const priorityCatId = (catIds[1].data as { id: string } | null)?.id ?? "";
  const statusCatId = (catIds[2].data as { id: string } | null)?.id ?? "";

  const [systemsRes, typesRes, prioritiesRes, statusesRes, stockRes] =
    await Promise.all([
      supabase
        .from("technical_systems")
        .select("id, name, code, facility:facilities!facility_id(id, name)")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("dictionary_items")
        .select("id, label")
        .eq("category_id", maintTypeCatId)
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("dictionary_items")
        .select("id, label")
        .eq("category_id", priorityCatId)
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("dictionary_items")
        .select("id, label")
        .eq("category_id", statusCatId)
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("stock_items")
        .select("id, name, code, current_quantity, unit:dictionary_items!unit_id(label)")
        .eq("is_active", true)
        .order("name"),
    ]);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Yeni Bakım Kaydı</h1>
      <p className="mt-1 text-sm text-zinc-500">
        Bakım detaylarını girin, malzeme ve dosya ekleyin
      </p>

      <div className="mt-6">
        <MaintenanceForm
          systems={systemsRes.data ?? []}
          types={typesRes.data ?? []}
          priorities={prioritiesRes.data ?? []}
          statuses={statusesRes.data ?? []}
          stockItems={stockRes.data ?? []}
        />
      </div>
    </div>
  );
}
