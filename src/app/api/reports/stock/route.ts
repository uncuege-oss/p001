import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/reports/stock — stok raporları
// Query params:
//   ?report=summary|movements
//   &date_from=...&date_to=...&stock_item_id=...&facility_id=...&movement_type=in|out|adjustment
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
  const report = searchParams.get("report") || "summary";

  const supabase = await createClient();
  let result;

  switch (report) {
    case "summary":
      result = await supabase.rpc("rpt_stock_summary");
      break;

    case "movements":
      result = await supabase.rpc("rpt_stock_movements_report", {
        p_date_from: searchParams.get("date_from") || null,
        p_date_to: searchParams.get("date_to") || null,
        p_stock_item_id: searchParams.get("stock_item_id") || null,
        p_facility_id: searchParams.get("facility_id") || null,
        p_movement_type: searchParams.get("movement_type") || null,
      });
      break;

    default:
      return NextResponse.json(
        { error: "Geçersiz rapor tipi. Kullanılabilir: summary, movements" },
        { status: 400 }
      );
  }

  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }

  return NextResponse.json(result.data);
}
