import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/dictionaries — tüm sözlük kategorilerini listele
export async function GET() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dictionary_categories")
    .select("*, dictionary_items(count)")
    .order("name");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/dictionaries — yeni sözlük kategorisi oluştur (admin)
export async function POST(request: Request) {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const body = await request.json();
  const { code, name, description } = body;

  if (!code || !name) {
    return NextResponse.json(
      { error: "code ve name alanları zorunludur" },
      { status: 400 }
    );
  }

  if (!/^[a-z][a-z0-9_]*$/.test(code)) {
    return NextResponse.json(
      { error: "code sadece küçük harf, rakam ve alt çizgi içerebilir" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dictionary_categories")
    .insert({ code, name, description: description || null })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${code}' kodu zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
