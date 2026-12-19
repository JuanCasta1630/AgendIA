import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../lib/supabase";

export async function GET() {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("services")
      .select("id, name, duration_minutes, is_active")
      .eq("is_active", true)
      .order("name");

    if (error) {
      console.error("Unable to load services", error);
      return NextResponse.json({ error: "No se pudieron cargar los servicios." }, { status: 500 });
    }

    return NextResponse.json({ services: data });
  } catch (error) {
    console.error("Supabase is not configured", error);
    return NextResponse.json({ error: "El servidor no está configurado con Supabase." }, { status: 503 });
  }
}