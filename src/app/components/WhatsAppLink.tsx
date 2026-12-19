"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

type WhatsAppLinkProps = {
  className?: string;
  label?: string;
  compact?: boolean;
  children?: ReactNode;
};

export default function WhatsAppLink({
  className = "",
  label = "Abrir chat de WhatsApp",
  compact = false,
  children,
}: WhatsAppLinkProps) {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadContact() {
      try {
        const response = await fetch("/api/whatsapp/contact", {
          signal: controller.signal,
        });
        const result = await response.json();
        if (response.ok) setPhone(result.phone ?? "");
      } catch {
        if (!controller.signal.aborted) setPhone("");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadContact();
    return () => controller.abort();
  }, []);

  if (loading) {
    return null;
  }

  if (!phone) {
    return null;
  }

  const message = encodeURIComponent("Hola, quiero agendar una cita con AgendIA");

  return (
    <a
      aria-label={`${label} (se abre en una pestaña nueva)`}
      className={className}
      href={`https://wa.me/${phone}?text=${message}`}
      rel="noopener noreferrer"
      title={label}
      target="_blank"
    >
      {children ?? (compact ? "WhatsApp" : label)}
    </a>
  );
}
