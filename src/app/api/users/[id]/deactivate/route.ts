import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Params = { params: Promise<{ id: string }> };

// PATCH /api/users/:id/deactivate — personeli pasife al (admin)
export async function PATCH(_request: Request, { params }: Params) {
  const { id } = await params;
  const supabase = await createClient();

  // Yetki kontrolü
  const { data: myRole } = await supabase.rpc("get_my_role");
  if (myRole !== "admin") {
    return NextResponse.json({ error: "Yetki hatası" }, { status: 403 });
  }

  const admin = createAdminClient();

  const { error } = await admin
    .from("profiles")
    .update({ is_active: false })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ message: "Personel pasife alındı" });
}
