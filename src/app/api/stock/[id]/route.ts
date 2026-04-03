import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

const DETAIL_SELECT = `*,
  category:dictionary_items!category_id(id, label, value),
  unit:dictionary_items!unit_id(id, label, value)`;

// GET /api/stock/:id — malzeme kartı detayı
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("stock_items")
    .select(DETAIL_SELECT)
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Malzeme kartı bulunamadı" },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// PATCH /api/stock/:id — malzeme kartı güncelle (admin)
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;

  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const body = await request.json();

  const allowed = [
    "name",
    "code",
    "category_id",
    "unit_id",
    "min_quantity",
    "description",
    "is_active",
    "notes",
  ] as const;

  const updates: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) {
      updates[key] = body[key];
    }
  }

  // current_quantity doğrudan güncellenemez — sadece hareket ile değişir
  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Güncellenecek alan belirtilmedi" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("stock_items")
    .update(updates)
    .eq("id", id)
    .select(DETAIL_SELECT)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Malzeme kartı bulunamadı" },
        { status: 404 }
      );
    }
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${updates.code}' malzeme kodu zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
