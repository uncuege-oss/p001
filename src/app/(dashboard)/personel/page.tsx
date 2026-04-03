import { createClient } from "@/lib/supabase/server";
import { PersonelClient } from "./personel-client";

export default async function PersonelPage() {
  const supabase = await createClient();

  const [profilesRes, userFacRes, allFacRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name, phone, email, role, is_active")
      .order("name"),
    supabase
      .from("user_facilities")
      .select("user_id, facility_id, facility:facilities!facility_id(name)"),
    supabase
      .from("facilities")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  // user_id -> { names, ids }
  const facilityMap = new Map<string, { names: string[]; ids: string[] }>();
  for (const row of (userFacRes.data ?? []) as any[]) {
    const entry = facilityMap.get(row.user_id) ?? { names: [], ids: [] };
    if (row.facility?.name) entry.names.push(row.facility.name);
    entry.ids.push(row.facility_id);
    facilityMap.set(row.user_id, entry);
  }

  const users = (profilesRes.data ?? []).map((p: any) => ({
    ...p,
    facilityNames: facilityMap.get(p.id)?.names ?? [],
    facilityIds: facilityMap.get(p.id)?.ids ?? [],
  }));

  return (
    <PersonelClient
      users={users}
      allFacilities={(allFacRes.data as any) ?? []}
    />
  );
}
