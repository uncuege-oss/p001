import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/reports/dashboard — genel özet kartları
export async function GET() {
  try {
    await requireRole(["admin", "supervisor"]);
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rpt_dashboard_summary");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
