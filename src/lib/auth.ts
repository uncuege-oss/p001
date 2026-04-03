import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;

// Mevcut oturum kullanıcısını ve profilini döner
// Opsiyonel supabase parametresi ile dışarıdan client geçilebilir
export async function getCurrentUser(supabase?: Client) {
  const client = supabase ?? (await createClient());

  const {
    data: { user },
  } = await client.auth.getUser();

  if (!user) return null;

  const { data: profile } = await client
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return profile;
}

// Kullanıcının belirtilen role sahip olup olmadığını kontrol eder
export async function requireRole(allowedRoles: UserRole[]) {
  const profile = await getCurrentUser();

  if (!profile) {
    throw new AuthError("Oturum açılmamış", 401);
  }

  if (!profile.is_active) {
    throw new AuthError("Hesap devre dışı", 403);
  }

  if (!allowedRoles.includes(profile.role)) {
    throw new AuthError("Yetki hatası", 403);
  }

  return profile;
}

// Kullanıcının belirtilen tesise erişimi olup olmadığını kontrol eder
export async function requireFacilityAccess(facilityId: string) {
  const supabase = await createClient();
  const profile = await getCurrentUser(supabase);

  if (!profile) {
    throw new AuthError("Oturum açılmamış", 401);
  }

  // Admin tüm tesislere erişir
  if (profile.role === "admin") return profile;

  const { data } = await supabase
    .from("user_facilities")
    .select("facility_id")
    .eq("user_id", profile.id)
    .eq("facility_id", facilityId)
    .single();

  if (!data) {
    throw new AuthError("Bu tesise erişim yetkiniz yok", 403);
  }

  return profile;
}

// Auth hata sınıfı — API route'larda catch ile yakalanır
export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
