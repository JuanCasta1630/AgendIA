import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// 1. Verificación inicial del webhook por Meta
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Forbidden", { status: 403 });
}

// Helper para enviar mensajes por WhatsApp Cloud API
async function sendWhatsAppMessage(to: string, body: string) {
  const url = `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body },
    }),
  });
}

// 2. Recepción de mensajes entrantes
export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    const message = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];

    // Ignorar eventos de estado (entregado, leído)
    if (!message || message.type !== "text") {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    const from = message.from; // Ej: "573001234567"
    const text = message.text.body.trim();

    // Consultar o crear sesión en Supabase
    const { data: session } = await supabaseAdmin
      .from("whatsapp_sessions")
      .select("*")
      .eq("phone", from)
      .single();

    const currentStep = session?.step ?? "idle";

    if (currentStep === "idle" || text.toLowerCase() === "hola" || text.toLowerCase() === "menu") {
      await supabaseAdmin.from("whatsapp_sessions").upsert({
        phone: from,
        step: "choosing_service",
        temp_data: {},
        updated_at: new Date().toISOString(),
      });

      await sendWhatsAppMessage(
        from,
        "¡Hola! 👋 Bienvenido al sistema de citas.\n\nResponde con el número del servicio que necesitas:\n1️⃣ Consulta General (30 min)\n2️⃣ Atención Especializada (60 min)\n\n(O escribe *menu* en cualquier momento para reiniciar)."
      );
    } else if (currentStep === "choosing_service") {
      // Aquí guardas el servicio elegido y pasas a pedir fecha
      await supabaseAdmin.from("whatsapp_sessions").update({
        step: "choosing_date",
        temp_data: { service_choice: text },
        updated_at: new Date().toISOString(),
      }).eq("phone", from);

      await sendWhatsAppMessage(
        from,
        "Perfecto. ¿Para qué fecha deseas tu cita?\nEscríbela en formato *AAAA-MM-DD* (ejemplo: *2026-12-22*)."
      );
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Error en webhook de WhatsApp:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
