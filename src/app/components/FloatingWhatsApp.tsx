"use client";

import { MessageCircle } from "lucide-react";
import WhatsAppLink from "./WhatsAppLink";

export default function FloatingWhatsApp() {
  return (
    <WhatsAppLink
      label="Abrir chat de WhatsApp"
      className="fixed bottom-5 right-5 z-50 grid size-14 place-items-center rounded-full bg-[#0f7b55] text-white shadow-xl shadow-[#0f7b55]/30 transition hover:bg-[#0a6244] focus-visible:outline-offset-4 sm:bottom-6 sm:right-6"
    >
      <MessageCircle aria-hidden="true" size={28} strokeWidth={2.2} />
      <span className="sr-only">Abrir chat de WhatsApp</span>
    </WhatsAppLink>
  );
}
