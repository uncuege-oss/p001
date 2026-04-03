import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/supabase/types";

const VALID_ROLES: UserRole[] = ["admin", "supervisor", "technician", "viewer"];

// POST /api/users/invite — yeni kullanıcı davet et (sadece admin)
export async function POST(request: Request) {
  const supabase = await createClient();

  // Yetki kontrolü
  const { data: role } = await supabase.rpc("get_my_role");
  if (role !== "admin") {
    return NextResponse.json({ error: "Yetki hatası" }, { status: 403 });
  }

  const body = await request.json();
  const { email, name, userRole, facility_ids } = body;

  // Validasyon
  if (!email || typeof email !== "string") {
    return NextResponse.json(
      { error: "Geçerli bir email adresi gerekli" },
      { status: 400 }
    );
  }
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

  // Service role ile kullanıcı oluştur (RLS bypass)
  const admin = createAdminClient();

  const { data: invited, error: inviteError } =
    await admin.auth.admin.inviteUserByEmail(email, {
      data: {
        name: name.trim(),
        // role meta_data'ya yazılmaz — trigger her zaman technician atar
      },
    });

  if (inviteError) {
    return NextResponse.json(
      { error: inviteError.message },
      { status: 400 }
    );
  }

  // Trigger technician olarak oluşturdu, istenilen rol farklıysa güncelle
  const assignedRole = userRole || "technician";
  if (assignedRole !== "technician") {
    await admin
      .from("profiles")
      .update({ role: assignedRole })
      .eq("id", invited.user.id);
  }

  // Tesis erişimleri ekle
  if (
    invited.user &&
    Array.isArray(facility_ids) &&
    facility_ids.length > 0
  ) {
    const rows = facility_ids.map((fid: string) => ({
      user_id: invited.user.id,
      facility_id: fid,
    }));
    const { error: facilityError } = await admin
      .from("user_facilities")
      .insert(rows);

    if (facilityError) {
      return NextResponse.json(
        {
          message: "Kullanıcı oluşturuldu ama tesis ataması başarısız",
          user_id: invited.user.id,
          error: facilityError.message,
        },
        { status: 207 }
      );
    }
  }

  return NextResponse.json(
    { message: "Davet gönderildi", user_id: invited.user.id },
    { status: 201 }
  );
}
