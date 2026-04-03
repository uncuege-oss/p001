import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, AuthError } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

const MOVEMENT_SELECT = `*,
  facility:facilities!facility_id(id, name, code),
  maintenance_record:maintenance_records!maintenance_record_id(id, title),
  fault_report:fault_reports!fault_report_id(id, title),
  creator:profiles!created_by(id, name)`;

// GET /api/stock/:id/movements — malzemenin stok hareketleri
// Query params: ?type=in|out|adjustment
export async function GET(request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();
  const { searchParams } = new URL(request.url);

  const movementType = searchParams.get("type");

  let query = supabase
    .from("stock_movements")
    .select(MOVEMENT_SELECT)
    .eq("stock_item_id", id)
    .order("created_at", { ascending: false });

  if (movementType && ["in", "out", "adjustment"].includes(movementType)) {
    query = query.eq("movement_type", movementType);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/stock/:id/movements — stok hareketi ekle (admin/supervisor/technician)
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
  const {
    movement_type,
    quantity,
    facility_id,
    maintenance_record_id,
    fault_report_id,
    reference_note,
  } = body;

  if (!movement_type || quantity === undefined || quantity === null) {
    return NextResponse.json(
      { error: "movement_type ve quantity alanları zorunludur" },
      { status: 400 }
    );
  }

  if (!["in", "out", "adjustment"].includes(movement_type)) {
    return NextResponse.json(
      { error: "movement_type 'in', 'out' veya 'adjustment' olmalıdır" },
      { status: 400 }
    );
  }

  if (quantity <= 0) {
    return NextResponse.json(
      { error: "quantity sıfırdan büyük olmalıdır" },
      { status: 400 }
    );
  }

  // Sayım farkı sadece admin yapabilir
  if (movement_type === "adjustment" && profile.role !== "admin") {
    return NextResponse.json(
      { error: "Sayım farkı düzeltmesi sadece admin tarafından yapılabilir" },
      { status: 403 }
    );
  }

  // Çıkış yapılıyorsa facility_id zorunlu
  if (movement_type === "out" && !facility_id) {
    return NextResponse.json(
      { error: "Stok çıkışında facility_id zorunludur" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  // Malzeme kartının varlığını kontrol et
  const { data: item } = await supabase
    .from("stock_items")
    .select("id, is_active")
    .eq("id", id)
    .single();

  if (!item) {
    return NextResponse.json(
      { error: "Malzeme kartı bulunamadı" },
      { status: 404 }
    );
  }

  if (!item.is_active) {
    return NextResponse.json(
      { error: "Pasif malzeme kartına hareket eklenemez" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("stock_movements")
    .insert({
      stock_item_id: id,
      movement_type,
      quantity,
      facility_id: facility_id || null,
      maintenance_record_id: maintenance_record_id || null,
      fault_report_id: fault_report_id || null,
      reference_note: reference_note || null,
      created_by: profile.id,
    })
    .select(MOVEMENT_SELECT)
    .single();

  if (error) {
    // Trigger'dan gelen yetersiz stok hatası
    if (error.message.includes("Yetersiz stok")) {
      return NextResponse.json(
        { error: "Yetersiz stok: çıkış miktarı mevcut stoktan fazla" },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
