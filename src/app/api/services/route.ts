import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../lib/supabase";

export async function GET() {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("services")
      .select("id, name, duration_minutes, category, is_active")
      .eq("is_active", true)
      .order("name");

    if (error) {
      if (error.code === "42703" || error.code === "PGRST204") {
        const legacyResult = await supabase
          .from("services")
          .select("id, name, duration_minutes, is_active")
          .eq("is_active", true)
          .order("name");

        if (!legacyResult.error) {
          return NextResponse.json({
            services: (legacyResult.data ?? []).map((service) => ({
              ...service,
              category: "Consulta externa",
            })),
          });
        }
      }

      console.error("Unable to load services", error);
      return NextResponse.json({ error: "No se pudieron cargar los servicios." }, { status: 500 });
    }

    return NextResponse.json({ services: data });
  } catch (error) {
    console.error("Supabase is not configured", error);
    return NextResponse.json({ error: "El servidor no está configurado con Supabase." }, { status: 503 });
  }
}