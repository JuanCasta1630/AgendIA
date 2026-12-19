import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "../../../lib/supabase";
import {
  getAvailableSlotTimes,
  getDateBounds,
  isValidDate,
  toAppointmentTimestamp,
} from "../../../lib/slots";
import type { BookedAppointment } from "../../../types/database";

type WhatsAppSession = {
  step: string;
  temp_data: Record<string, unknown>;
};

type Service = {
  id: string;
  name: string;
  duration_minutes: number;
  category: string;
};

const DOCUMENT_TYPES = ["CC", "CE", "TI", "PA", "PPT"];

function normalizeDocument(value: string) {
  return value.trim().replace(/[.\s-]/g, "").toUpperCase();
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null, appSecret: string) {
  if (!signatureHeader?.startsWith("sha256=")) {
    return false;
  }

  const receivedHash = signatureHeader.slice("sha256=".length);
  const expectedHash = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const receivedBuffer = Buffer.from(receivedHash, "hex");
  const expectedBuffer = Buffer.from(expectedHash, "hex");
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

async function sendWhatsAppMessage(to: string, body: string) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken) {
    throw new Error("WhatsApp credentials are missing");
  }

  const response = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("WhatsApp Graph API error", response.status, errorText);
    throw new Error("WhatsApp Graph API rejected the message");
  }
}

async function saveSession(phone: string, step: string, tempData: Record<string, unknown>) {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("whatsapp_sessions").upsert({
    phone,
    step,
    temp_data: tempData,
    updated_at: new Date().toISOString(),
  }, { onConflict: "phone" });
  if (error) {
    console.error("Unable to save WhatsApp session", error);
    throw error;
  }
}

async function loadSession(phone: string): Promise<WhatsAppSession> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("whatsapp_sessions")
    .select("step, temp_data")
    .eq("phone", phone)
    .maybeSingle();
  if (error) {
    console.error("Unable to load WhatsApp session", error);
    throw error;
  }
  return {
    step: data?.step ?? "idle",
    temp_data: (data?.temp_data ?? {}) as Record<string, unknown>,
  };
}

async function loadServices() {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("services")
    .select("id, name, duration_minutes, category")
    .eq("is_active", true)
    .order("category")
    .order("name");
  if (error) {
    console.error("Unable to load WhatsApp services", error);
    throw error;
  }
  return (data ?? []) as Service[];
}

function categoryMenu(services: Service[]) {
  const categories = [...new Set(services.map((service) => service.category))];
  const lines = categories.map((category, index) => `${index + 1}. ${category}`);
  return `¡Hola! 👋 Soy AgendIA.\n\nElige una categoría:\n${lines.join("\n")}\n\nEscribe *menu* para comenzar de nuevo.`;
}

function serviceMenu(category: string, services: Service[]) {
  const filtered = services.filter((service) => service.category === category);
  const lines = filtered.map((service, index) => `${index + 1}. ${service.name} (${service.duration_minutes} min)`);
  return `Servicios de ${category}:\n${lines.join("\n")}\n\nResponde con el número del servicio.`;
}

async function getAvailableSlots(serviceId: string, date: string) {
  const supabase = getSupabaseAdminClient();
  const { data: service, error: serviceError } = await supabase
    .from("services")
    .select("duration_minutes")
    .eq("id", serviceId)
    .eq("is_active", true)
    .maybeSingle();
  if (serviceError || !service) {
    throw serviceError ?? new Error("Service not found");
  }

  const bounds = getDateBounds(date);
  const { data: appointments, error } = await supabase
    .from("appointments")
    .select("start_time, end_time")
    .gte("start_time", bounds.start)
    .lt("start_time", bounds.end)
    .in("status", ["pending", "confirmed"]);
  if (error) {
    throw error;
  }

  return getAvailableSlotTimes(service.duration_minutes, (appointments ?? []) as BookedAppointment[]);
}

async function createWhatsAppAppointment(
  phone: string,
  serviceId: string,
  date: string,
  time: string,
  fullName: string,
  documentType: string,
  documentNumber: string,
) {
  const supabase = getSupabaseAdminClient();
  const { data: service, error: serviceError } = await supabase
    .from("services")
    .select("id, duration_minutes")
    .eq("id", serviceId)
    .eq("is_active", true)
    .maybeSingle();
  if (serviceError || !service) {
    throw serviceError ?? new Error("Service not found");
  }

  const { data: existingCustomer, error: customerError } = await supabase
    .from("customers")
    .select("id")
    .eq("document_type", documentType)
    .eq("document_number", documentNumber)
    .maybeSingle();
  if (customerError) {
    throw customerError;
  }

  let customerId = existingCustomer?.id;
  if (!customerId) {
    const { data: customer, error } = await supabase
      .from("customers")
      .insert({
        full_name: fullName,
        phone,
        document_type: documentType,
        document_number: documentNumber,
      })
      .select("id")
      .single();
    if (error || !customer) {
      throw error ?? new Error("Unable to create customer");
    }
    customerId = customer.id;
  }

  const startTime = toAppointmentTimestamp(date, time);
  const endTime = new Date(Date.parse(startTime) + service.duration_minutes * 60_000).toISOString();
  const { data: appointment, error } = await supabase
    .from("appointments")
    .insert({
      service_id: service.id,
      customer_id: customerId,
      start_time: startTime,
      end_time: endTime,
      channel: "whatsapp",
      status: "pending",
    })
    .select("id, start_time, end_time, status, channel")
    .single();
  if (error) {
    throw error;
  }
  return appointment;
}

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  if (
    searchParams.get("hub.mode") === "subscribe" &&
    searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN
  ) {
    return new NextResponse(searchParams.get("hub.challenge"), { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json({ error: "WhatsApp app secret is missing" }, { status: 503 });
  }
  if (!verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"), appSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const message = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!message || message.type !== "text") {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    const phone = String(message.from ?? "");
    const text = String(message.text?.body ?? "").trim();
    if (!phone || !text) {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    const normalizedText = text.toLowerCase();
    if (normalizedText === "menu" || normalizedText === "hola" || normalizedText === "inicio") {
      await saveSession(phone, "choosing_category", {});
      const services = await loadServices();
      await sendWhatsAppMessage(phone, categoryMenu(services));
      return NextResponse.json({ received: true }, { status: 200 });
    }

    const session = await loadSession(phone);
    const tempData = session.temp_data;
    const services = await loadServices();

    if (session.step === "idle" || session.step === "choosing_category") {
      const categories = [...new Set(services.map((service) => service.category))];
      const categoryIndex = Number(text) - 1;
      const category = categories[categoryIndex];
      if (!category) {
        await sendWhatsAppMessage(phone, "Selecciona una categoría usando su número.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      await saveSession(phone, "choosing_service", { category });
      await sendWhatsAppMessage(phone, serviceMenu(category, services));
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (session.step === "choosing_service") {
      const category = String(tempData.category ?? "");
      const categoryServices = services.filter((service) => service.category === category);
      const selectedService = categoryServices[Number(text) - 1];
      if (!selectedService) {
        await sendWhatsAppMessage(phone, "Selecciona un servicio usando su número.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      await saveSession(phone, "choosing_date", {
        service_id: selectedService.id,
        service_name: selectedService.name,
        duration_minutes: selectedService.duration_minutes,
      });
      await sendWhatsAppMessage(phone, `Perfecto. Elegiste ${selectedService.name}.\n\nEscribe la fecha en formato AAAA-MM-DD.`);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (session.step === "choosing_date") {
      if (!isValidDate(text)) {
        await sendWhatsAppMessage(phone, "Escribe una fecha válida en formato AAAA-MM-DD.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      const slots = await getAvailableSlots(String(tempData.service_id), text);
      if (slots.length === 0) {
        await sendWhatsAppMessage(phone, "No hay horarios disponibles esa fecha. Escribe otra fecha AAAA-MM-DD.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      await saveSession(phone, "choosing_time", { ...tempData, date: text, slots });
      await sendWhatsAppMessage(phone, `Horarios disponibles para ${text}:\n${slots.map((slot, index) => `${index + 1}. ${slot}`).join("\n")}\n\nResponde con el número del horario.`);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (session.step === "choosing_time") {
      const slots = (tempData.slots ?? []) as string[];
      const selectedSlot = slots[Number(text) - 1];
      if (!selectedSlot) {
        await sendWhatsAppMessage(phone, "Selecciona un horario usando su número.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      await saveSession(phone, "choosing_name", { ...tempData, time: selectedSlot });
      await sendWhatsAppMessage(phone, `Horario seleccionado: ${selectedSlot}.\n\nEscribe el nombre completo del paciente.`);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (session.step === "choosing_name") {
      if (text.length < 2 || text.length > 120) {
        await sendWhatsAppMessage(phone, "Escribe un nombre completo válido.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      await saveSession(phone, "choosing_document_type", { ...tempData, full_name: text });
      await sendWhatsAppMessage(phone, "Escribe el tipo de documento: CC, CE, TI, PA o PPT.");
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (session.step === "choosing_document_type") {
      const documentType = text.toUpperCase();
      if (!DOCUMENT_TYPES.includes(documentType)) {
        await sendWhatsAppMessage(phone, "Tipo no válido. Escribe CC, CE, TI, PA o PPT.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      await saveSession(phone, "choosing_document_number", { ...tempData, document_type: documentType });
      await sendWhatsAppMessage(phone, `Tipo ${documentType}. Ahora escribe el número de documento.`);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (session.step === "choosing_document_number") {
      const documentNumber = normalizeDocument(text);
      if (!/^[A-Z0-9]{4,20}$/.test(documentNumber)) {
        await sendWhatsAppMessage(phone, "Escribe un número de documento válido.");
        return NextResponse.json({ received: true }, { status: 200 });
      }
      await saveSession(phone, "confirming", {
        ...tempData,
        document_number: documentNumber,
      });
      await sendWhatsAppMessage(phone, `Confirma tu cita:\n${tempData.service_name}\n${tempData.date} a las ${tempData.time}\nPaciente: ${tempData.full_name}\nDocumento: ${tempData.document_type} ${documentNumber}\n\nResponde *sí* para confirmar o *menu* para cancelar.`);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (session.step === "confirming") {
      if (normalizedText !== "si" && normalizedText !== "sí") {
        await sendWhatsAppMessage(phone, "Responde *sí* para confirmar o *menu* para comenzar de nuevo.");
        return NextResponse.json({ received: true }, { status: 200 });
      }

      try {
        await createWhatsAppAppointment(
          phone,
          String(tempData.service_id),
          String(tempData.date),
          String(tempData.time),
          String(tempData.full_name),
          String(tempData.document_type),
          String(tempData.document_number),
        );
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "";
        if (code === "23P01") {
          await saveSession(phone, "choosing_date", {
            service_id: tempData.service_id,
            service_name: tempData.service_name,
            duration_minutes: tempData.duration_minutes,
          });
          await sendWhatsAppMessage(phone, "Ese horario acaba de ocuparse. Escribe otra fecha AAAA-MM-DD.");
          return NextResponse.json({ received: true }, { status: 200 });
        }
        throw error;
      }
      await saveSession(phone, "idle", {});
      await sendWhatsAppMessage(phone, `✅ Cita solicitada para ${tempData.date} a las ${tempData.time}. El equipo confirmará el horario.`);
      return NextResponse.json({ received: true }, { status: 200 });
    }

    await saveSession(phone, "idle", {});
    await sendWhatsAppMessage(phone, "Escribe *hola* para comenzar de nuevo.");
    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("WhatsApp webhook error", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
