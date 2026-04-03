import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

// GET /api/subscriptions/:id — abonelik detayı
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("subscriptions")
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       subscription_type:dictionary_items!subscription_type_id(id, label, value)`
    )
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Abonelik bulunamadı" },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// PATCH /api/subscriptions/:id — abonelik güncelle (admin)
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
    "facility_id",
    "subscription_type_id",
    "subscriber_no",
    "meter_no",
    "provider",
    "contract_start_date",
    "contract_end_date",
    "is_active",
    "notes",
  ] as const;

  const updates: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) {
      updates[key] = body[key];
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Güncellenecek alan belirtilmedi" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("subscriptions")
    .update(updates)
    .eq("id", id)
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       subscription_type:dictionary_items!subscription_type_id(id, label, value)`
    )
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Abonelik bulunamadı" },
        { status: 404 }
      );
    }
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${updates.subscriber_no}' abone numarası zaten aktif bir abonelikte kullanılıyor` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
