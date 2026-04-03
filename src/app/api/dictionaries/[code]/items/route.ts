import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/dictionaries/:code/items — kategoriye ait kalemleri listele
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const { searchParams } = new URL(request.url);
  const activeOnly = searchParams.get("active") !== "false";

  const supabase = await createClient();

  // Önce kategori ID'sini bul
  const { data: cat } = await supabase
    .from("dictionary_categories")
    .select("id")
    .eq("code", code)
    .single();

  if (!cat) {
    return NextResponse.json(
      { error: `'${code}' sözlük kategorisi bulunamadı` },
      { status: 404 }
    );
  }

  let query = supabase
    .from("dictionary_items")
    .select("*")
    .eq("category_id", cat.id)
    .order("sort_order")
    .order("label");

  if (activeOnly) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/dictionaries/:code/items — yeni kalem ekle (admin)
export async function POST(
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
  const { label, value, sort_order, metadata } = body;

  if (!label || label.trim().length < 1) {
    return NextResponse.json(
      { error: "label alanı zorunludur" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data: cat } = await supabase
    .from("dictionary_categories")
    .select("id")
    .eq("code", code)
    .single();

  if (!cat) {
    return NextResponse.json(
      { error: `'${code}' sözlük kategorisi bulunamadı` },
      { status: 404 }
    );
  }

  const { data, error } = await supabase
    .from("dictionary_items")
    .insert({
      category_id: cat.id,
      label: label.trim(),
      value: value || null,
      sort_order: sort_order ?? 0,
      metadata: metadata || {},
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${label}' bu kategoride zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
