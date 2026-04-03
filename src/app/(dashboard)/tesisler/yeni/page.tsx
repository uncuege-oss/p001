import { createClient } from "@/lib/supabase/server";
import { FacilityForm } from "./facility-form";

export default async function YeniTesisPage() {
  const supabase = await createClient();

  const [facTypeCat, neighborhoodCat] = await Promise.all([
    supabase
      .from("dictionary_categories")
      .select("id")
      .eq("code", "facility_type")
      .single(),
    supabase
      .from("dictionary_categories")
      .select("id")
      .eq("code", "neighborhood")
      .single(),
  ]);

  const facTypeCatId = (facTypeCat.data as { id: string } | null)?.id ?? "";
  const neighborhoodCatId = (neighborhoodCat.data as { id: string } | null)?.id ?? "";

  const [facilityTypesRes, neighborhoodsRes, usersRes] = await Promise.all([
    supabase
      .from("dictionary_items")
      .select("id, label")
      .eq("category_id", facTypeCatId)
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("dictionary_items")
      .select("id, label")
      .eq("category_id", neighborhoodCatId)
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("profiles")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight">Yeni Tesis</h1>
      <p className="mt-1 text-sm text-zinc-500">Tesis bilgilerini girin.</p>

      <div className="mt-6">
        <FacilityForm
          facilityTypes={(facilityTypesRes.data as any) ?? []}
          neighborhoods={(neighborhoodsRes.data as any) ?? []}
          users={(usersRes.data as any) ?? []}
        />
      </div>
    </div>
  );
}
