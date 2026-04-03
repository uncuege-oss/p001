import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/facilities — tesis listesi (RLS ile filtrelenir)
export async function GET(request: Request) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const active = searchParams.get("active"); // "true" | "false" | null (hepsi)
  const typeId = searchParams.get("type_id"); // facility_type_id filtresi

  let query = supabase
    .from("facilities")
    .select("*, facility_type:dictionary_items!facility_type_id(id, label, value)")
    .order("name");

  if (active === "true") {
    query = query.eq("is_active", true);
  } else if (active === "false") {
    query = query.eq("is_active", false);
  }

  if (typeId) {
    query = query.eq("facility_type_id", typeId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/facilities — yeni tesis oluştur (admin)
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
    facility_type_id,
    address,
    neighborhood,
    district,
    city,
    latitude,
    longitude,
    phone,
    email,
    capacity,
    area_sqm,
    year_built,
    notes,
  } = body;

  if (!name || !facility_type_id) {
    return NextResponse.json(
      { error: "name ve facility_type_id alanları zorunludur" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  // Her zaman otomatik benzersiz kod uret: TSS-001, TSS-002...
  const { data: lastFac } = await supabase
    .from("facilities")
    .select("code")
    .not("code", "is", null)
    .like("code", "TSS-%")
    .order("code", { ascending: false })
    .limit(1);

  let lastNum = 0;
  if (lastFac && lastFac.length > 0 && lastFac[0].code) {
    const match = lastFac[0].code.match(/TSS-(\d+)/);
    if (match) lastNum = parseInt(match[1], 10);
  }
  const finalCode = `TSS-${String(lastNum + 1).padStart(3, "0")}`;

  const { data, error } = await supabase
    .from("facilities")
    .insert({
      name,
      code: finalCode,
      facility_type_id,
      address: address || null,
      neighborhood: neighborhood || null,
      district: district || undefined,
      city: city || undefined,
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      phone: phone || null,
      email: email || null,
      capacity: capacity ?? null,
      area_sqm: area_sqm ?? null,
      year_built: year_built ?? null,
      notes: notes || null,
    })
    .select("*, facility_type:dictionary_items!facility_type_id(id, label, value)")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${code}' tesis kodu zaten mevcut` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
