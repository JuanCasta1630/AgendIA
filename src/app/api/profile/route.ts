import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../lib/supabase";

type ProfileUpdate = {
  fullName: string;
  documentType: string;
  documentNumber: string;
  phone: string;
};

function isProfileUpdate(value: unknown): value is ProfileUpdate {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  return (
    typeof body.fullName === "string" &&
    typeof body.documentType === "string" &&
    typeof body.documentNumber === "string" &&
    typeof body.phone === "string"
  );
}

function normalizeDocument(value: string) {
  return value.trim().replace(/[.\s-]/g, "").toUpperCase();
}

export async function PATCH(request: Request) {
  const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return NextResponse.json({ error: "Inicia sesión para editar tu perfil." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "El cuerpo debe ser JSON válido." }, { status: 400 });
  }
  if (!isProfileUpdate(body)) {
    return NextResponse.json({ error: "Faltan datos del perfil." }, { status: 400 });
  }

  const fullName = body.fullName.trim();
  const documentNumber = normalizeDocument(body.documentNumber);
  const phone = body.phone.trim();
  if (
    fullName.length < 2 || fullName.length > 120 ||
    !["CC", "CE", "TI", "PA", "PPT"].includes(body.documentType) ||
    !/^[A-Z0-9]{4,20}$/.test(documentNumber) ||
    !/^\+?[0-9() -]{7,24}$/.test(phone)
  ) {
    return NextResponse.json({ error: "Revisa nombre, documento y teléfono." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
    if (authError || !user) {
      return NextResponse.json({ error: "La sesión no es válida. Inicia sesión de nuevo." }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (profileError) {
      console.error("Unable to verify profile role", profileError);
      return NextResponse.json({ error: "No se pudo validar la cuenta." }, { status: 500 });
    }
    if (!profile || profile.role !== "patient") {
      return NextResponse.json({ error: "Solo las cuentas de paciente pueden editar este perfil." }, { status: 403 });
    }

    const { error } = await supabase.rpc("update_patient_profile", {
      p_user_id: user.id,
      p_full_name: fullName,
      p_document_type: body.documentType,
      p_document_number: documentNumber,
      p_phone: phone,
    });
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "Ese documento ya está asociado a otro perfil." }, { status: 409 });
      }
      console.error("Unable to update patient profile", error);
      return NextResponse.json({ error: "No se pudo guardar el perfil." }, { status: 500 });
    }

    return NextResponse.json({ profile: { full_name: fullName, document_type: body.documentType, document_number: documentNumber, phone } });
  } catch (error) {
    console.error("Supabase is not configured", error);
    return NextResponse.json({ error: "El servidor no está configurado con Supabase." }, { status: 503 });
  }
}
