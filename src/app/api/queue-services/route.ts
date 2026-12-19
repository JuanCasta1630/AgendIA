import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../lib/supabase";

export async function GET() {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("queue_services")
      .select("id, code, name, description")
      .eq("is_active", true)
      .eq("is_public", true)
      .eq("queue_mode", "arrival")
      .order("name");

    if (error) {
      console.error("Unable to load queue services", error);
      if (error.code === "42P01" || error.code === "PGRST205") {
        return NextResponse.json(
          { error: "La turnera aún no está inicializada. Ejecuta la migración 20261219030000_patient_profiles_and_turnera.sql en Supabase." },
          { status: 503 },
        );
      }
      if (error.code === "42703" || error.code === "PGRST204") {
        return NextResponse.json(
          { error: "Falta clasificar los servicios de turnos. Ejecuta la migración 20261219040000_expand_health_service_catalog.sql en Supabase." },
          { status: 503 },
        );
      }
      return NextResponse.json({ error: "No se pudieron cargar los servicios de turnos." }, { status: 500 });
    }

    return NextResponse.json({ services: data });
  } catch (error) {
    console.error("Supabase is not configured", error);
    return NextResponse.json({ error: "El servidor no está configurado con Supabase." }, { status: 503 });
  }
}
