import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FacilityDetailClient } from "./facility-detail-client";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function FacilityDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  // Paralel: tesis + sozluk kategorileri
  const [facilityRes, facTypeCat, neighborhoodCat] = await Promise.all([
    supabase
      .from("facilities")
      .select("*, facility_type:dictionary_items!facilities_facility_type_id_fkey(label)")
      .eq("id", id)
      .single(),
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

  if (!facilityRes.data) notFound();

  const facTypeCatId = (facTypeCat.data as { id: string } | null)?.id ?? "";
  const neighborhoodCatId = (neighborhoodCat.data as { id: string } | null)?.id ?? "";

  // Paralel: dropdown verileri + atanmis kullanicilar
  const [typesRes, neighborhoodsRes, usersRes, assignedRes] = await Promise.all([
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
    supabase
      .from("user_facilities")
      .select("user_id")
      .eq("facility_id", id),
  ]);

  const assignedUserIds = (assignedRes.data ?? []).map(
    (r: { user_id: string }) => r.user_id
  );

  return (
    <FacilityDetailClient
      facility={facilityRes.data as any}
      facilityTypes={(typesRes.data as any) ?? []}
      neighborhoods={(neighborhoodsRes.data as any) ?? []}
      users={(usersRes.data as any) ?? []}
      assignedUserIds={assignedUserIds}
    />
  );
}
