import { getSupabaseAdminClient } from "./supabase";

export async function getActiveQueueServices() {
  const supabase = getSupabaseAdminClient();
  return supabase
    .from("queue_services")
    .select("id, code, name, description")
    .eq("is_active", true)
    .eq("is_public", true)
    .eq("queue_mode", "arrival")
    .order("name");
}
