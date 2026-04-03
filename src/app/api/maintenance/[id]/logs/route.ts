import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

// GET /api/maintenance/:id/logs — bakım kaydı geçmişi
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("maintenance_logs")
    .select("*, creator:profiles!created_by(id, name)")
    .eq("maintenance_record_id", id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/maintenance/:id/logs — bakım kaydına not/yorum ekle
export async function POST(request: Request, { params }: Params) {
  const { id } = await params;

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
  const { comment } = body;

  if (!comment) {
    return NextResponse.json(
      { error: "comment alanı zorunludur" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  // Bakım kaydının varlığını kontrol et (RLS select policy ile)
  const { data: record } = await supabase
    .from("maintenance_records")
    .select("id")
    .eq("id", id)
    .single();

  if (!record) {
    return NextResponse.json(
      { error: "Bakım kaydı bulunamadı" },
      { status: 404 }
    );
  }

  const { data, error } = await supabase
    .from("maintenance_logs")
    .insert({
      maintenance_record_id: id,
      action: "note",
      comment,
      created_by: profile.id,
    })
    .select("*, creator:profiles!created_by(id, name)")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
