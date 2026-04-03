import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

const LIST_SELECT = `*,
  facility:facilities!facility_id(id, name, code),
  fault_type:dictionary_items!fault_type_id(id, label, value),
  priority:dictionary_items!priority_id(id, label, value, metadata),
  status:dictionary_items!status_id(id, label, value, metadata),
  reporter:profiles!reported_by(id, name),
  assignee:profiles!assigned_to(id, name),
  creator:profiles!created_by(id, name)`;

// GET /api/faults — arıza listesi (RLS ile filtrelenir)
// Query params: ?facility_id=...&status_id=...&type_id=...&priority_id=...&assigned_to=...
export async function GET(request: Request) {
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const facilityId = searchParams.get("facility_id");
  const statusId = searchParams.get("status_id");
  const typeId = searchParams.get("type_id");
  const priorityId = searchParams.get("priority_id");
  const assignedTo = searchParams.get("assigned_to");

  let query = supabase
    .from("fault_reports")
    .select(LIST_SELECT)
    .order("reported_date", { ascending: false });

  if (facilityId) {
    query = query.eq("facility_id", facilityId);
  }

  if (statusId) {
    query = query.eq("status_id", statusId);
  }

  if (typeId) {
    query = query.eq("fault_type_id", typeId);
  }

  if (priorityId) {
    query = query.eq("priority_id", priorityId);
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

// POST /api/faults — yeni arıza bildirimi (admin/supervisor/technician)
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
    facility_id,
    fault_type_id,
    priority_id,
    status_id,
    title,
    description,
    location_detail,
    reported_by,
    assigned_to,
    reported_date,
    estimated_duration_min,
    cost,
    notes,
  } = body;

  if (!facility_id || !fault_type_id || !priority_id || !status_id || !title) {
    return NextResponse.json(
      {
        error:
          "facility_id, fault_type_id, priority_id, status_id ve title alanları zorunludur",
      },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("fault_reports")
    .insert({
      facility_id,
      fault_type_id,
      priority_id,
      status_id,
      title,
      description: description || null,
      location_detail: location_detail || null,
      reported_by: reported_by || profile.id,
      assigned_to: assigned_to || null,
      reported_date: reported_date || new Date().toISOString(),
      estimated_duration_min: estimated_duration_min ?? null,
      cost: cost ?? null,
      notes: notes || null,
      created_by: profile.id,
    })
    .select(LIST_SELECT)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
