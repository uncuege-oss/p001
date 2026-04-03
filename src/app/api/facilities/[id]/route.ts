import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, requireFacilityAccess, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

// GET /api/facilities/:id — tesis detayı
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;

  try {
    await requireFacilityAccess(id);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("facilities")
    .select("*, facility_type:dictionary_items!facility_type_id(id, label, value)")
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json({ error: "Tesis bulunamadı" }, { status: 404 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// PATCH /api/facilities/:id — tesis güncelle (admin)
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

  // Güncellenebilecek alanlar
  const allowed = [
    "name",
    "code",
    "facility_type_id",
    "address",
    "neighborhood",
    "district",
    "city",
    "latitude",
    "longitude",
    "phone",
    "email",
    "capacity",
    "area_sqm",
    "year_built",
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
    .from("facilities")
    .update(updates)
    .eq("id", id)
    .select("*, facility_type:dictionary_items!facility_type_id(id, label, value)")
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json({ error: "Tesis bulunamadı" }, { status: 404 });
    }
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${updates.code}' tesis kodu zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// DELETE /api/facilities/:id — tesis sil (admin)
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

  const { error } = await supabase.from("facilities").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
