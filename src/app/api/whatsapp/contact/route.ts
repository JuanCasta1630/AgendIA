import { NextResponse } from "next/server";

export async function GET() {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !accessToken) {
    return NextResponse.json(
      { error: "WhatsApp contact is not configured" },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}?fields=display_phone_number`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Unable to retrieve WhatsApp display number", response.status, errorText);
      return NextResponse.json(
        { error: "WhatsApp contact is temporarily unavailable" },
        { status: 502 },
      );
    }

    const result = await response.json() as { display_phone_number?: string };
    const phone = result.display_phone_number?.replace(/\D/g, "") ?? "";
    if (!phone) {
      return NextResponse.json(
        { error: "WhatsApp display number was not returned" },
        { status: 502 },
      );
    }

    return NextResponse.json({ phone });
  } catch (error) {
    console.error("Unable to retrieve WhatsApp contact", error);
    return NextResponse.json(
      { error: "WhatsApp contact is temporarily unavailable" },
      { status: 502 },
    );
  }
}
