import { createClient } from "@/lib/supabase/server";
import { DictionaryClient } from "./dictionary-client";

export default async function SozluklerPage() {
  const supabase = await createClient();

  const [catRes, itemsRes] = await Promise.all([
    supabase
      .from("dictionary_categories")
      .select("id, code, name, description, is_system")
      .order("name"),
    supabase
      .from("dictionary_items")
      .select("id, category_id, label, value, sort_order, is_active, metadata")
      .order("sort_order"),
  ]);

  return (
    <DictionaryClient
      categories={(catRes.data as any) ?? []}
      items={(itemsRes.data as any) ?? []}
    />
  );
}
