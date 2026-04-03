import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/subscriptions — abonelik listesi (RLS ile filtrelenir)
// Query params: ?facility_id=...&type_id=...&active=true|false
export async function GET(request: Request) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const facilityId = searchParams.get("facility_id");
  const typeId = searchParams.get("type_id");
  const active = searchParams.get("active");

  let query = supabase
    .from("subscriptions")
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       subscription_type:dictionary_items!subscription_type_id(id, label, value)`
    )
    .order("created_at", { ascending: false });

  if (facilityId) {
    query = query.eq("facility_id", facilityId);
  }

  if (typeId) {
    query = query.eq("subscription_type_id", typeId);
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

// POST /api/subscriptions — yeni abonelik oluştur (admin)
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
    subscription_type_id,
    subscriber_no,
    meter_no,
    provider,
    contract_start_date,
    contract_end_date,
    notes,
  } = body;

  if (!facility_id || !subscription_type_id || !subscriber_no) {
    return NextResponse.json(
      {
        error:
          "facility_id, subscription_type_id ve subscriber_no alanları zorunludur",
      },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("subscriptions")
    .insert({
      facility_id,
      subscription_type_id,
      subscriber_no,
      meter_no: meter_no || null,
      provider: provider || null,
      contract_start_date: contract_start_date || null,
      contract_end_date: contract_end_date || null,
      notes: notes || null,
    })
    .select(
      `*,
       facility:facilities!facility_id(id, name, code),
       subscription_type:dictionary_items!subscription_type_id(id, label, value)`
    )
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `'${subscriber_no}' abone numarası zaten aktif bir abonelikte kullanılıyor` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
