import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

// Service role client — sadece sunucu tarafında, API route'larda kullanılır
// RLS'i bypass eder — dikkatli kullan
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
