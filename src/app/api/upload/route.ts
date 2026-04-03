import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// POST /api/upload — dosya yükle (Supabase Storage)
// FormData: file (File), bucket? (string, default "attachments"), path? (string)
export async function POST(request: Request) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const bucket = (formData.get("bucket") as string) || "attachments";
  const pathPrefix = (formData.get("path") as string) || "";

  if (!file) {
    return NextResponse.json({ error: "file alanı zorunludur" }, { status: 400 });
  }

  const ext = file.name.split(".").pop();
  const fileName = `${pathPrefix}${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(fileName, file, { contentType: file.type, upsert: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(data.path);

  return NextResponse.json({ path: data.path, url: publicUrl }, { status: 201 });
}
