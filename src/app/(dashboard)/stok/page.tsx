import { createClient } from "@/lib/supabase/server";
import { StockClient } from "./stock-client";

export default async function StokPage() {
  const supabase = await createClient();

  const { data: items } = await supabase
    .from("stock_items")
    .select(
      `*, category:dictionary_items!category_id(label), unit:dictionary_items!unit_id(label)`
    )
    .order("name");

  const { data: facilities } = await supabase
    .from("facilities")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  return (
    <StockClient items={items ?? []} facilities={facilities ?? []} />
  );
}
