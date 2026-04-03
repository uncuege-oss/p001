import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// POST /api/seed — admin kullanici olusturur (tek sefer)
// Body: { "secret": "SEED_SECRET" }  (opsiyonel koruma)
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));

  // Basit koruma: production'da SEED_SECRET env ile kilitle
  const secret = process.env.SEED_SECRET;
  if (secret && body.secret !== secret) {
    return NextResponse.json({ error: "Gecersiz secret" }, { status: 403 });
  }

  const supabase = createAdminClient();

  const email = "admin@admin.com";
  const password = "admin";

  // 1. Kullanici var mi kontrol et
  const { data: existingUsers } = await supabase.auth.admin.listUsers();
  const existing = existingUsers?.users?.find(
    (u) => u.email === email
  );

  if (existing) {
    // Profili admin yap (belki technician olarak kalmistir)
    await supabase
      .from("profiles")
      .update({ role: "admin", name: "Admin" })
      .eq("id", existing.id);

    return NextResponse.json({
      message: "Admin kullanici zaten var, rol guncellendi",
      user_id: existing.id,
    });
  }

  // 2. Yeni kullanici olustur
  const { data: authData, error: authError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: "Admin" },
    });

  if (authError) {
    return NextResponse.json(
      { error: authError.message, code: authError.code, status: authError.status },
      { status: 500 }
    );
  }

  // 3. Profili admin yap (trigger technician olarak olusturur)
  const userId = authData.user.id;
  await supabase
    .from("profiles")
    .update({ role: "admin", name: "Admin" })
    .eq("id", userId);

  return NextResponse.json({
    message: "Admin kullanici olusturuldu",
    user_id: userId,
    email,
    password,
  });
}
