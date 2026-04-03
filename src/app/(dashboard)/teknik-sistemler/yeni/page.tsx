import { createClient } from "@/lib/supabase/server";
import { SystemForm } from "./system-form";

export default async function YeniSistemPage() {
  const supabase = await createClient();

  const { data: cat } = await supabase
    .from("dictionary_categories")
    .select("id")
    .eq("code", "system_type")
    .single();

  const catId = (cat as { id: string } | null)?.id ?? "";

  const [facilitiesRes, typesRes] = await Promise.all([
    supabase
      .from("facilities")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("dictionary_items")
      .select("id, label")
      .eq("category_id", catId)
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight">Yeni Teknik Sistem</h1>
      <p className="mt-1 text-sm text-zinc-500">Envanter karti bilgilerini girin.</p>

      <div className="mt-6">
        <SystemForm
          facilities={(facilitiesRes.data as any) ?? []}
          systemTypes={(typesRes.data as any) ?? []}
        />
      </div>
    </div>
  );
}
