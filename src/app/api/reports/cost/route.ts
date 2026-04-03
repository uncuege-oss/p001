import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/reports/cost — maliyet özet raporu (arıza + bakım)
// Query params: ?date_from=...&date_to=...&facility_id=...
export async function GET(request: Request) {
  try {
    await requireRole(["admin", "supervisor"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { searchParams } = new URL(request.url);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rpt_cost_summary", {
    p_date_from: searchParams.get("date_from") || null,
    p_date_to: searchParams.get("date_to") || null,
    p_facility_id: searchParams.get("facility_id") || null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
