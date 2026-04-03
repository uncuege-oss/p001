import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SystemDetailClient } from "./system-detail-client";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function SystemDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const [systemRes, typeCat] = await Promise.all([
    supabase
      .from("technical_systems")
      .select(
        `*, facility:facilities!facility_id(id, name),
         system_type:dictionary_items!system_type_id(id, label)`
      )
      .eq("id", id)
      .single(),
    supabase
      .from("dictionary_categories")
      .select("id")
      .eq("code", "system_type")
      .single(),
  ]);

  if (!systemRes.data) notFound();

  const catId = (typeCat.data as { id: string } | null)?.id ?? "";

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
    <SystemDetailClient
      system={systemRes.data as any}
      facilities={(facilitiesRes.data as any) ?? []}
      systemTypes={(typesRes.data as any) ?? []}
    />
  );
}
