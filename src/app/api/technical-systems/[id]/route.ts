import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

// GET /api/technical-systems/:id — teknik sistem detayı
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("technical_systems")
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       system_type:dictionary_items!system_type_id(id, label, value)`
    )
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Teknik sistem bulunamadı" },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// PATCH /api/technical-systems/:id — teknik sistem güncelle (admin)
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
    "system_type_id",
    "name",
    "code",
    "brand",
    "model",
    "serial_no",
    "capacity",
    "location_detail",
    "installation_date",
    "warranty_start_date",
    "warranty_end_date",
    "supplier",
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
    .from("technical_systems")
    .update(updates)
    .eq("id", id)
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       system_type:dictionary_items!system_type_id(id, label, value)`
    )
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Teknik sistem bulunamadı" },
        { status: 404 }
      );
    }
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${updates.code}' sistem kodu zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// DELETE /api/technical-systems/:id — teknik sistem sil (admin)
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;

  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const supabase = await createClient();
  const { error } = await supabase.from("technical_systems").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
