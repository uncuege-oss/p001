import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// POST /api/users/:id/facilities — tesis erişimi ekle (admin)
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const body = await request.json();
  const { facility_id } = body;

  if (!facility_id) {
    return NextResponse.json(
      { error: "facility_id gerekli" },
      { status: 400 }
    );
  }

  const { error } = await supabase.rpc("assign_facility", {
    target_user_id: id,
    target_facility_id: facility_id,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ message: "Tesis erişimi eklendi" });
}

// DELETE /api/users/:id/facilities?facility_id=uuid — tesis erişimi kaldır (admin)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const { searchParams } = new URL(request.url);
  const facility_id = searchParams.get("facility_id");

  if (!facility_id) {
    return NextResponse.json(
      { error: "facility_id query parametresi gerekli" },
      { status: 400 }
    );
  }

  const { error } = await supabase.rpc("revoke_facility", {
    target_user_id: id,
    target_facility_id: facility_id,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ message: "Tesis erişimi kaldırıldı" });
}
