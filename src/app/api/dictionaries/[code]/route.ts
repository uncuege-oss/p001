import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/dictionaries/:code — kategori detayı + kalemleri
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dictionary_categories")
    .select("*, dictionary_items(*)")
    .eq("code", code)
    .order("sort_order", { referencedTable: "dictionary_items" })
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: `'${code}' sözlük kategorisi bulunamadı` },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// PATCH /api/dictionaries/:code — kategori güncelle (admin)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { code } = await params;
  const body = await request.json();
  const { name, description } = body;

  if (!name && description === undefined) {
    return NextResponse.json(
      { error: "Güncellenecek alan belirtilmedi" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  // Sistem sözlüğü kontrolü
  const { data: cat } = await supabase
    .from("dictionary_categories")
    .select("is_system")
    .eq("code", code)
    .single();

  if (!cat) {
    return NextResponse.json(
      { error: `'${code}' sözlük kategorisi bulunamadı` },
      { status: 404 }
    );
  }

  const update: Record<string, string | null> = {};
  if (name) update.name = name;
  if (description !== undefined) update.description = description;

  const { data, error } = await supabase
    .from("dictionary_categories")
    .update(update)
    .eq("code", code)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// DELETE /api/dictionaries/:code — kategori sil (admin, sistem sözlüğü silinemez)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { code } = await params;
  const supabase = await createClient();

  const { data: cat } = await supabase
    .from("dictionary_categories")
    .select("is_system")
    .eq("code", code)
    .single();

  if (!cat) {
    return NextResponse.json(
      { error: `'${code}' sözlük kategorisi bulunamadı` },
      { status: 404 }
    );
  }

  if (cat.is_system) {
    return NextResponse.json(
      { error: "Sistem sözlükleri silinemez" },
      { status: 403 }
    );
  }

  const { error } = await supabase
    .from("dictionary_categories")
    .delete()
    .eq("code", code);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: "Sözlük kategorisi silindi" });
}
