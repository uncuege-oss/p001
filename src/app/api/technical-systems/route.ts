import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/technical-systems — teknik sistem listesi (RLS ile filtrelenir)
// Query params: ?facility_id=...&type_id=...&active=true|false
export async function GET(request: Request) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const facilityId = searchParams.get("facility_id");
  const typeId = searchParams.get("type_id");
  const active = searchParams.get("active");

  let query = supabase
    .from("technical_systems")
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       system_type:dictionary_items!system_type_id(id, label, value)`
    )
    .order("name");

  if (facilityId) {
    query = query.eq("facility_id", facilityId);
  }

  if (typeId) {
    query = query.eq("system_type_id", typeId);
  }

  if (active === "true") {
    query = query.eq("is_active", true);
  } else if (active === "false") {
    query = query.eq("is_active", false);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/technical-systems — yeni teknik sistem kartı oluştur (admin)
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
    facility_id,
    system_type_id,
    name,
    code,
    brand,
    model,
    serial_no,
    capacity,
    location_detail,
    installation_date,
    warranty_start_date,
    warranty_end_date,
    supplier,
    notes,
  } = body;

  if (!facility_id || !system_type_id || !name) {
    return NextResponse.json(
      { error: "facility_id, system_type_id ve name alanları zorunludur" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("technical_systems")
    .insert({
      facility_id,
      system_type_id,
      name,
      code: code || null,
      brand: brand || null,
      model: model || null,
      serial_no: serial_no || null,
      capacity: capacity || null,
      location_detail: location_detail || null,
      installation_date: installation_date || null,
      warranty_start_date: warranty_start_date || null,
      warranty_end_date: warranty_end_date || null,
      supplier: supplier || null,
      notes: notes || null,
    })
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       system_type:dictionary_items!system_type_id(id, label, value)`
    )
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${code}' sistem kodu zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
