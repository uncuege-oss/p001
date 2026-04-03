import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ code: string; itemId: string }> };

// PATCH /api/dictionaries/:code/items/:itemId — kalem güncelle (admin)
export async function PATCH(request: Request, { params }: Params) {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { itemId } = await params;
  const body = await request.json();
  const { label, value, sort_order, is_active, metadata } = body;

  const update: Record<string, unknown> = {};
  if (label !== undefined) update.label = label.trim();
  if (value !== undefined) update.value = value;
  if (sort_order !== undefined) update.sort_order = sort_order;
  if (is_active !== undefined) update.is_active = is_active;
  if (metadata !== undefined) update.metadata = metadata;

  if (Object.keys(update).length === 0) {
    return NextResponse.json(
      { error: "Güncellenecek alan belirtilmedi" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dictionary_items")
    .update(update)
    .eq("id", itemId)
    .select()
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Sözlük kalemi bulunamadı" },
        { status: 404 }
      );
    }
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "Bu isimde bir kalem zaten mevcut" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// DELETE /api/dictionaries/:code/items/:itemId — kalem sil (admin)
export async function DELETE(_request: Request, { params }: Params) {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { itemId } = await params;
  const supabase = await createClient();

  const { error } = await supabase
    .from("dictionary_items")
    .delete()
    .eq("id", itemId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: "Sözlük kalemi silindi" });
}
