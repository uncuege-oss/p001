import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// POST /api/facilities/assign — kullaniciyi tesise ata
export async function POST(request: Request) {
  try {
    await requireRole(["admin", "supervisor"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { user_id, facility_id } = await request.json();

  if (!user_id || !facility_id) {
    return NextResponse.json(
      { error: "user_id ve facility_id zorunludur" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("user_facilities")
    .upsert({ user_id, facility_id }, { onConflict: "user_id,facility_id" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
