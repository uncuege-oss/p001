import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

const LIST_SELECT = `*,
  category:dictionary_items!category_id(id, label, value),
  unit:dictionary_items!unit_id(id, label, value)`;

// GET /api/stock — malzeme kartı listesi
// Query params: ?category_id=...&active=true|false&low_stock=true
export async function GET(request: Request) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const categoryId = searchParams.get("category_id");
  const active = searchParams.get("active");
  const lowStock = searchParams.get("low_stock");

  let query = supabase
    .from("stock_items")
    .select(LIST_SELECT)
    .order("name");

  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }

  if (active === "true") {
    query = query.eq("is_active", true);
  } else if (active === "false") {
    query = query.eq("is_active", false);
  }

  if (lowStock === "true") {
    query = query.lte("current_quantity", supabase.rpc ? 0 : 0);
    // PostgREST: current_quantity <= min_quantity filtresi
    // column-to-column karşılaştırma PostgREST'te doğrudan desteklenmez
    // RPC veya client-side filtreleme gerekir — şimdilik tümünü çekip filtrele
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // low_stock filtresi: column-to-column karşılaştırma
  if (lowStock === "true" && data) {
    const filtered = data.filter(
      (item: { current_quantity: number; min_quantity: number }) =>
        item.current_quantity <= item.min_quantity
    );
    return NextResponse.json(filtered);
  }

  return NextResponse.json(data);
}

// POST /api/stock — yeni malzeme kartı oluştur (admin)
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
  const {
    name,
    code,
    category_id,
    unit_id,
    min_quantity,
    description,
    notes,
  } = body;

  if (!name || !category_id || !unit_id) {
    return NextResponse.json(
      { error: "name, category_id ve unit_id alanları zorunludur" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("stock_items")
    .insert({
      name,
      code: code || null,
      category_id,
      unit_id,
      min_quantity: min_quantity ?? 0,
      description: description || null,
      notes: notes || null,
    })
    .select(LIST_SELECT)
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${code}' malzeme kodu zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
