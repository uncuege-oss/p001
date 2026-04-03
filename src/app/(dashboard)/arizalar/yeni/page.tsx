import { createClient } from "@/lib/supabase/server";
import { FaultForm } from "../fault-form";

async function getDictCategoryId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  code: string
): Promise<string> {
  const { data } = await supabase
    .from("dictionary_categories")
    .select("id")
    .eq("code", code)
    .single();
  return (data as { id: string } | null)?.id ?? "";
}

export default async function YeniArizaPage() {
  const supabase = await createClient();

  // Önce kategori ID'lerini al
  const [faultTypeCatId, priorityCatId, statusCatId] = await Promise.all([
    getDictCategoryId(supabase, "fault_type"),
    getDictCategoryId(supabase, "priority"),
    getDictCategoryId(supabase, "status"),
  ]);

  // Sonra verileri paralel çek
  const [facilitiesRes, faultTypesRes, prioritiesRes, statusRes, stockRes] =
    await Promise.all([
      supabase
        .from("facilities")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("dictionary_items")
        .select("id, label, value, metadata")
        .eq("category_id", faultTypeCatId)
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("dictionary_items")
        .select("id, label, value, metadata")
        .eq("category_id", priorityCatId)
        .eq("is_active", true)
        .order("sort_order"),
      supabase
        .from("dictionary_items")
        .select("id, label, value, metadata")
        .eq("category_id", statusCatId)
        .eq("is_active", true)
        .eq("value", "open"),
      supabase
        .from("stock_items")
        .select(
          "id, name, code, current_quantity, unit:dictionary_items!unit_id(label)"
        )
        .eq("is_active", true)
        .order("name"),
    ]);

  const facilities = facilitiesRes.data ?? [];
  const faultTypes = faultTypesRes.data ?? [];
  const priorities = prioritiesRes.data ?? [];
  const defaultStatusId =
    (statusRes.data as { id: string }[] | null)?.[0]?.id ?? "";
  const stockItems = stockRes.data ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight">
        Yeni Ariza Bildirimi
      </h1>
      <p className="mt-1 text-sm text-zinc-500">
        Ariza detaylarini girin, malzeme ve dosya ekleyin.
      </p>

      <div className="mt-6">
        <FaultForm
          facilities={facilities}
          faultTypes={faultTypes as any}
          priorities={priorities as any}
          defaultStatusId={defaultStatusId}
          stockItems={stockItems as any}
        />
      </div>
    </div>
  );
}
