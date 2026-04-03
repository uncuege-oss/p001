import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/reports/kpi — KPI raporları (MTTR / MTBF)
// Query params:
//   ?report=mttr|mtbf
//   &date_from=...&date_to=...&facility_id=...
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
  const report = searchParams.get("report") || "mttr";
  const dateFrom = searchParams.get("date_from") || null;
  const dateTo = searchParams.get("date_to") || null;
  const facilityId = searchParams.get("facility_id") || null;

  const supabase = await createClient();
  let result;

  switch (report) {
    case "mttr":
      result = await supabase.rpc("rpt_kpi_mttr", {
        p_date_from: dateFrom,
        p_date_to: dateTo,
        p_facility_id: facilityId,
      });
      break;

    case "mtbf":
      result = await supabase.rpc("rpt_kpi_mtbf", {
        p_date_from: dateFrom,
        p_date_to: dateTo,
        p_facility_id: facilityId,
      });
      break;

    default:
      return NextResponse.json(
        { error: "Geçersiz KPI tipi. Kullanılabilir: mttr, mtbf" },
        { status: 400 }
      );
  }

  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }

  return NextResponse.json(result.data);
}
