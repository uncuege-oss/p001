import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

// GET /api/reports/faults — arıza raporları
// Query params:
//   ?report=by_facility|by_type|by_priority|monthly_trend
//   &date_from=...&date_to=...&facility_id=...&months=12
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
  const report = searchParams.get("report") || "by_facility";
  const dateFrom = searchParams.get("date_from") || null;
  const dateTo = searchParams.get("date_to") || null;
  const facilityId = searchParams.get("facility_id") || null;
  const months = parseInt(searchParams.get("months") || "12", 10);

  const supabase = await createClient();
  let result;

  switch (report) {
    case "by_facility":
      result = await supabase.rpc("rpt_faults_by_facility", {
        p_date_from: dateFrom,
        p_date_to: dateTo,
      });
      break;

    case "by_type":
      result = await supabase.rpc("rpt_faults_by_type", {
        p_date_from: dateFrom,
        p_date_to: dateTo,
        p_facility_id: facilityId,
      });
      break;

    case "by_priority":
      result = await supabase.rpc("rpt_faults_by_priority", {
        p_date_from: dateFrom,
        p_date_to: dateTo,
        p_facility_id: facilityId,
      });
      break;

    case "monthly_trend":
      result = await supabase.rpc("rpt_faults_monthly_trend", {
        p_facility_id: facilityId,
        p_months: months,
      });
      break;

    default:
      return NextResponse.json(
        { error: "Geçersiz rapor tipi. Kullanılabilir: by_facility, by_type, by_priority, monthly_trend" },
        { status: 400 }
      );
  }

  if (result.error) {
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }

  return NextResponse.json(result.data);
}
