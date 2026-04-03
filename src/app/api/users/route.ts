import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/supabase/types";

const VALID_ROLES: UserRole[] = ["admin", "supervisor", "technician", "viewer"];

// GET /api/users — kullanıcı listesi (admin görür, diğerleri kendi profilini)
export async function GET() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("profiles")
    .select("*, user_facilities(facility_id)")
    .order("name");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json(data);
}

// POST /api/users — yeni personel ekle (auth kullanıcısı oluşturmadan)
export async function POST(request: Request) {
  const supabase = await createClient();

  // Yetki kontrolü
  const { data: myRole } = await supabase.rpc("get_my_role");
  if (myRole !== "admin") {
    return NextResponse.json({ error: "Yetki hatası" }, { status: 403 });
  }

  const body = await request.json();
  const { name, phone, role: userRole, facility_ids } = body;

  if (!name || typeof name !== "string" || name.trim().length < 2) {
    return NextResponse.json(
      { error: "İsim en az 2 karakter olmalı" },
      { status: 400 }
    );
  }

  if (userRole && !VALID_ROLES.includes(userRole)) {
    return NextResponse.json(
      { error: `Geçersiz rol. Geçerli: ${VALID_ROLES.join(", ")}` },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  // Profil oluştur (auth kullanıcısı olmadan)
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .insert({
      name: name.trim(),
      phone: phone?.trim() || null,
      role: userRole || "technician",
    })
    .select("id")
    .single();

  if (profileError) {
    return NextResponse.json(
      { error: profileError.message },
      { status: 400 }
    );
  }

  // Tesis erişimleri ekle
  if (Array.isArray(facility_ids) && facility_ids.length > 0) {
    const rows = facility_ids.map((fid: string) => ({
      user_id: profile.id,
      facility_id: fid,
    }));
    const { error: facError } = await admin
      .from("user_facilities")
      .insert(rows);

    if (facError) {
      return NextResponse.json(
        {
          message: "Personel oluşturuldu ama tesis ataması başarısız",
          user_id: profile.id,
          error: facError.message,
        },
        { status: 207 }
      );
    }
  }

  return NextResponse.json(
    { message: "Personel eklendi", user_id: profile.id },
    { status: 201 }
  );
}
