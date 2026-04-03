import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/supabase/types";

const VALID_ROLES: UserRole[] = ["admin", "supervisor", "technician", "viewer"];

// PATCH /api/users/:id/role — kullanıcı rolünü değiştir (sadece admin)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const body = await request.json();
  const { role } = body;

  if (!role || !VALID_ROLES.includes(role)) {
    return NextResponse.json(
      { error: `Geçersiz rol. Geçerli: ${VALID_ROLES.join(", ")}` },
      { status: 400 }
    );
  }

  const { error } = await supabase.rpc("update_user_role", {
    target_user_id: id,
    new_role: role,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ message: "Rol güncellendi" });
}
