import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../lib/supabase";

type TurnRequest = {
  serviceId: string;
  documentType?: string;
  documentNumber?: string;
  fullName?: string;
  phone?: string;
};

function isTurnRequest(value: unknown): value is TurnRequest {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  return (
    typeof body.serviceId === "string" &&
    (body.documentType === undefined || typeof body.documentType === "string") &&
    (body.documentNumber === undefined || typeof body.documentNumber === "string") &&
    (body.fullName === undefined || typeof body.fullName === "string") &&
    (body.phone === undefined || typeof body.phone === "string")
  );
}

function normalizeDocument(value: string) {
  return value.trim().replace(/[.\s-]/g, "").toUpperCase();
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "El cuerpo debe ser JSON válido." }, { status: 400 });
  }

  if (!isTurnRequest(body) || !body.serviceId) {
    return NextResponse.json({ error: "Selecciona un servicio para solicitar turno." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdminClient();
    const authorization = request.headers.get("authorization");
    const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    let userId: string | null = null;
    let identity: { fullName: string; documentType: string; documentNumber: string; phone: string };

    if (accessToken) {
      const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
      if (authError || !user) {
        return NextResponse.json({ error: "Tu sesión no es válida. Inicia sesión de nuevo." }, { status: 401 });
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("full_name, document_type, document_number, phone, role")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) {
        console.error("Unable to load patient profile", error);
        return NextResponse.json({ error: "No se pudo validar el perfil." }, { status: 500 });
      }
      if (!profile || profile.role !== "patient") {
        return NextResponse.json({ error: "Esta cuenta no tiene un perfil de paciente completo." }, { status: 403 });
      }
      if (
        body.documentNumber &&
        normalizeDocument(body.documentNumber) !== profile.document_number
      ) {
        return NextResponse.json({ error: "El documento no coincide con tu perfil." }, { status: 400 });
      }

      identity = {
        fullName: profile.full_name,
        documentType: profile.document_type,
        documentNumber: profile.document_number,
        phone: profile.phone,
      };
      userId = user.id;
    } else {
      identity = {
        fullName: body.fullName?.trim() ?? "",
        documentType: body.documentType ?? "CC",
        documentNumber: normalizeDocument(body.documentNumber ?? ""),
        phone: body.phone?.trim().replace(/[\s()-]/g, "") ?? "",
      };
    }

    if (
      identity.fullName.length < 2 ||
      identity.fullName.length > 120 ||
      !/^[A-Z0-9]{4,20}$/.test(identity.documentNumber) ||
      !/^\+?\d{7,15}$/.test(identity.phone) ||
      !["CC", "CE", "TI", "PA", "PPT"].includes(identity.documentType)
    ) {
      return NextResponse.json({ error: "Revisa nombre, documento y teléfono." }, { status: 400 });
    }

    const { data: queueService, error: serviceError } = await supabase
      .from("queue_services")
      .select("id, code, name, queue_mode, is_public")
      .eq("id", body.serviceId)
      .eq("is_active", true)
      .eq("is_public", true)
      .eq("queue_mode", "arrival")
      .maybeSingle();
    if (serviceError) {
      console.error("Unable to load queue service", serviceError);
      return NextResponse.json({ error: "No se pudo validar el servicio." }, { status: 500 });
    }
    if (!queueService) {
      return NextResponse.json({ error: "El servicio de turnos no está disponible." }, { status: 404 });
    }

    const { data: existingCustomer, error: customerLookupError } = await supabase
      .from("customers")
      .select("id, auth_user_id")
      .eq("document_type", identity.documentType)
      .eq("document_number", identity.documentNumber)
      .maybeSingle();
    if (customerLookupError) {
      console.error("Unable to find customer", customerLookupError);
      return NextResponse.json({ error: "No se pudo validar el paciente." }, { status: 500 });
    }

    if (userId && existingCustomer?.auth_user_id && existingCustomer.auth_user_id !== userId) {
      return NextResponse.json({ error: "Este documento ya está asociado a otra cuenta." }, { status: 409 });
    }

    let customerId = existingCustomer?.id;
    if (customerId && userId && !existingCustomer?.auth_user_id) {
      const { error } = await supabase.from("customers").update({ auth_user_id: userId }).eq("id", customerId);
      if (error) {
        console.error("Unable to link customer profile", error);
        return NextResponse.json({ error: "No se pudo asociar el perfil del paciente." }, { status: 500 });
      }
    }
    if (!customerId) {
      const { data: customer, error } = await supabase
        .from("customers")
        .insert({
          full_name: identity.fullName,
          phone: identity.phone,
          document_type: identity.documentType,
          document_number: identity.documentNumber,
          auth_user_id: userId,
        })
        .select("id")
        .single();
      if (error || !customer) {
        console.error("Unable to save turn customer", error);
        return NextResponse.json({ error: "No se pudo registrar la información del paciente." }, { status: 500 });
      }
      customerId = customer.id;
    }

    const queueDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
    const { data: ticketNumber, error: numberError } = await supabase.rpc("next_queue_number", {
      p_service_id: queueService.id,
      p_queue_date: queueDate,
    });
    if (numberError || typeof ticketNumber !== "number") {
      console.error("Unable to assign queue number", numberError);
      return NextResponse.json({ error: "No se pudo asignar el turno." }, { status: 500 });
    }

    const { data: ticket, error: ticketError } = await supabase
      .from("queue_tickets")
      .insert({
        queue_service_id: queueService.id,
        customer_id: customerId,
        user_id: userId,
        queue_date: queueDate,
        ticket_number: ticketNumber,
        status: "waiting",
      })
      .select("id, queue_date, ticket_number, status")
      .single();
    if (ticketError || !ticket) {
      console.error("Unable to create queue ticket", ticketError);
      return NextResponse.json({ error: "No se pudo guardar el turno." }, { status: 500 });
    }

    const { count } = await supabase
      .from("queue_tickets")
      .select("id", { count: "exact", head: true })
      .eq("queue_service_id", queueService.id)
      .eq("queue_date", queueDate)
      .eq("status", "waiting")
      .lt("ticket_number", ticketNumber);

    return NextResponse.json({
      ticket: {
        ...ticket,
        code: `${queueService.code}${String(ticketNumber).padStart(3, "0")}`,
        serviceName: queueService.name,
        waitingAhead: count ?? 0,
      },
    }, { status: 201 });
  } catch (error) {
    console.error("Supabase is not configured", error);
    return NextResponse.json({ error: "El servidor no está configurado con Supabase." }, { status: 503 });
  }
}
