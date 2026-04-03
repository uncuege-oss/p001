import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

const DETAIL_SELECT = `*,
  technical_system:technical_systems!technical_system_id(
    id, name, code,
    facility:facilities!facility_id(id, name, code)
  ),
  maintenance_type:dictionary_items!maintenance_type_id(id, label, value),
  priority:dictionary_items!priority_id(id, label, value, metadata),
  status:dictionary_items!status_id(id, label, value, metadata),
  assignee:profiles!assigned_to(id, name),
  creator:profiles!created_by(id, name)`;

// GET /api/maintenance/:id — bakım kaydı detayı
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("maintenance_records")
    .select(DETAIL_SELECT)
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Bakım kaydı bulunamadı" },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// PATCH /api/maintenance/:id — bakım kaydı güncelle
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;

  // RLS update policy kontrolü yapacak (admin / supervisor / assigned technician)
  // Minimum yetki kontrolü: viewer yazamaz
  try {
    await requireRole(["admin", "supervisor", "technician"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const body = await request.json();

  const allowed = [
    "technical_system_id",
    "maintenance_type_id",
    "priority_id",
    "status_id",
    "title",
    "description",
    "assigned_to",
    "scheduled_date",
    "completed_date",
    "estimated_duration_min",
    "actual_duration_min",
    "cost",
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
    .from("maintenance_records")
    .update(updates)
    .eq("id", id)
    .select(DETAIL_SELECT)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return NextResponse.json(
        { error: "Bakım kaydı bulunamadı veya güncelleme yetkiniz yok" },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
