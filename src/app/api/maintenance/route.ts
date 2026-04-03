import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentUser, AuthError } from "@/lib/auth";

// GET /api/maintenance — bakım kaydı listesi (RLS ile filtrelenir)
// Query params: ?system_id=...&status_id=...&type_id=...&assigned_to=...&facility_id=...
export async function GET(request: Request) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const systemId = searchParams.get("system_id");
  const facilityId = searchParams.get("facility_id");
  const statusId = searchParams.get("status_id");
  const typeId = searchParams.get("type_id");
  const assignedTo = searchParams.get("assigned_to");

  let query = supabase
    .from("maintenance_records")
    .select(
      `*,
       technical_system:technical_systems!technical_system_id(
         id, name, code,
         facility:facilities!facility_id(id, name, code)
       ),
       maintenance_type:dictionary_items!maintenance_type_id(id, label, value),
       priority:dictionary_items!priority_id(id, label, value, metadata),
       status:dictionary_items!status_id(id, label, value, metadata),
       assignee:profiles!assigned_to(id, name),
       creator:profiles!created_by(id, name)`
    )
    .order("created_at", { ascending: false });

  if (systemId) {
    query = query.eq("technical_system_id", systemId);
  }

  if (facilityId) {
    query = query.eq(
      "technical_system_id",
      supabase
        .from("technical_systems")
        .select("id")
        .eq("facility_id", facilityId)
    );
    // PostgREST doesn't support subquery in eq — use filter via system join
    // Fallback: filter by facility through the relation
    query = supabase
      .from("maintenance_records")
      .select(
        `*,
         technical_system:technical_systems!technical_system_id!inner(
           id, name, code,
           facility:facilities!facility_id(id, name, code)
         ),
         maintenance_type:dictionary_items!maintenance_type_id(id, label, value),
         priority:dictionary_items!priority_id(id, label, value, metadata),
         status:dictionary_items!status_id(id, label, value, metadata),
         assignee:profiles!assigned_to(id, name),
         creator:profiles!created_by(id, name)`
      )
      .eq("technical_system.facility_id", facilityId)
      .order("created_at", { ascending: false });
  }

  if (statusId) {
    query = query.eq("status_id", statusId);
  }

  if (typeId) {
    query = query.eq("maintenance_type_id", typeId);
  }

  if (assignedTo) {
    query = query.eq("assigned_to", assignedTo);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/maintenance — yeni bakım kaydı oluştur (admin/supervisor/technician)
export async function POST(request: Request) {
  let profile;
  try {
    profile = await requireRole(["admin", "supervisor", "technician"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const body = await request.json();
  const {
    technical_system_id,
    maintenance_type_id,
    priority_id,
    status_id,
    title,
    description,
    assigned_to,
    scheduled_date,
    estimated_duration_min,
    cost,
    notes,
  } = body;

  if (!technical_system_id || !maintenance_type_id || !priority_id || !status_id || !title) {
    return NextResponse.json(
      {
        error:
          "technical_system_id, maintenance_type_id, priority_id, status_id ve title alanları zorunludur",
      },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("maintenance_records")
    .insert({
      technical_system_id,
      maintenance_type_id,
      priority_id,
      status_id,
      title,
      description: description || null,
      assigned_to: assigned_to || null,
      scheduled_date: scheduled_date || null,
      estimated_duration_min: estimated_duration_min ?? null,
      cost: cost ?? null,
      notes: notes || null,
      created_by: profile.id,
    })
    .select(
      `*,
       technical_system:technical_systems!technical_system_id(
         id, name, code,
         facility:facilities!facility_id(id, name, code)
       ),
       maintenance_type:dictionary_items!maintenance_type_id(id, label, value),
       priority:dictionary_items!priority_id(id, label, value, metadata),
       status:dictionary_items!status_id(id, label, value, metadata),
       assignee:profiles!assigned_to(id, name),
       creator:profiles!created_by(id, name)`
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
