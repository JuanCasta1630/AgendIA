"use client";

import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";

type QueueService = {
  id: string;
  code: string;
  name: string;
  description: string;
};

type PatientProfile = {
  full_name: string;
  document_type: string;
  document_number: string;
  phone: string;
  role: string;
};

type IssuedTicket = {
  id: string;
  queue_date: string;
  ticket_number: number;
  code: string;
  status: string;
  serviceName: string;
  waitingAhead: number;
};

const supabase = getSupabaseBrowserClient();

function normalizeDocument(value: string) {
  return value.trim().replace(/[.\s-]/g, "").toUpperCase();
}

export default function TurnosPage() {
  const [services, setServices] = useState<QueueService[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [identityStep, setIdentityStep] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [documentNumber, setDocumentNumber] = useState("");
  const [documentType, setDocumentType] = useState("CC");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loadingServices, setLoadingServices] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [ticket, setTicket] = useState<IssuedTicket | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/queue-services", { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "No se pudieron cargar los servicios.");
        setServices(result.services ?? []);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setErrorMessage(error instanceof Error ? error.message : "No se pudieron cargar los servicios.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingServices(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    let active = true;
    setProfileLoading(true);
    void supabase
      .from("profiles")
      .select("full_name, document_type, document_number, phone, role")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setErrorMessage("No se pudo cargar tu perfil de paciente.");
        const nextProfile = data as PatientProfile | null;
        setProfile(nextProfile);
        if (nextProfile) {
          setDocumentType(nextProfile.document_type);
          setDocumentNumber(nextProfile.document_number);
        }
        setProfileLoading(false);
      });
    return () => { active = false; };
  }, [session]);

  async function requestTicket(selectedServiceId: string, event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!selectedServiceId || profileLoading) return;
    const registeredPatient = Boolean(session && profile?.role === "patient");
    if (session && !registeredPatient) {
      setErrorMessage("Esta cuenta no tiene un perfil de paciente. Revisa tu perfil antes de pedir el turno.");
      return;
    }
    if (!registeredPatient && !identityStep) return;

    setSubmitting(true);
    setErrorMessage("");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
    const identity = registeredPatient
      ? {}
      : { documentType, documentNumber, fullName, phone };

    try {
      const response = await fetch("/api/turns", {
        method: "POST",
        headers,
        body: JSON.stringify({ serviceId: selectedServiceId, ...identity }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "No se pudo asignar el turno.");
      setTicket(result.ticket);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo asignar el turno.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-7 py-5 sm:py-9">
      <Link href="/" className="min-h-11 w-fit rounded-lg px-2 py-2 font-bold text-[#174e43]">← Volver a AgendIA</Link>
      <header className="max-w-2xl">
        <p className="text-sm font-bold uppercase text-[#a63d2b]">AgendIA · Turnos del día</p>
        <h1 className="mt-2 text-3xl font-black text-[#172521] sm:text-4xl">Solicita un turno</h1>
        <p className="mt-3 text-lg leading-7 text-[#52635d]">
          Recibe un número para atención por llegada. No es una cita con hora programada.
        </p>
      </header>

      <aside className="rounded-xl border-l-4 border-[#d78a3e] bg-[#fff7e9] p-4 text-[#513713]">
        Este turno no reemplaza urgencias ni triage. Si necesitas atención urgente, acude al servicio de urgencias.
      </aside>

      {ticket ? (
        <section aria-live="polite" className="rounded-2xl border border-[#d6dfd8] bg-white p-6 text-center shadow-sm sm:p-9">
          <p className="text-sm font-bold uppercase text-[#52635d]">Tu turno para {ticket.serviceName}</p>
          <p className="mt-3 text-6xl font-black tracking-normal text-[#174e43] sm:text-7xl">{ticket.code}</p>
          <p className="mt-3 text-lg text-[#172521]">Atención por llegada · {ticket.queue_date}</p>
          <p className="mt-2 text-base text-[#52635d]">
            {ticket.waitingAhead === 0 ? "Eres el siguiente en la fila." : `Hay ${ticket.waitingAhead} turno${ticket.waitingAhead === 1 ? "" : "s"} antes del tuyo.`}
          </p>
          <button className="mt-7 min-h-12 rounded-xl border-2 border-[#174e43] px-5 font-bold text-[#174e43]" onClick={() => setTicket(null)} type="button">
            Solicitar otro turno
          </button>
        </section>
      ) : (
        <form className="flex flex-col gap-6 rounded-2xl border border-[#d6dfd8] bg-white p-5 shadow-sm sm:p-7" onSubmit={(event) => void requestTicket(serviceId, event)}>
          <fieldset>
            <legend className="mb-3 text-xl font-bold text-[#172521]">¿Qué servicio necesitas?</legend>
            {loadingServices ? (
              <p className="py-4 text-[#52635d]" role="status">Cargando servicios de turnos...</p>
            ) : services.length === 0 ? (
              <p className="rounded-lg bg-[#f1f5f0] p-4 text-[#43544d]">No hay servicios de turnos activos.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {services.map((service) => (
                  <button
                    key={service.id}
                    aria-pressed={serviceId === service.id}
                    className={`min-h-28 rounded-xl border-2 p-4 text-left transition-colors ${serviceId === service.id ? "border-[#174e43] bg-[#edf5ee] shadow-sm" : "border-[#d6dfd8] bg-white hover:border-[#174e43] hover:bg-[#f5f8f4]"}`}
                    disabled={profileLoading || submitting}
                    onClick={() => {
                      setServiceId(service.id);
                      setErrorMessage("");
                      if (session && profile?.role === "patient") {
                        void requestTicket(service.id);
                      } else if (session) {
                        setIdentityStep(false);
                      } else {
                        setIdentityStep(true);
                      }
                    }}
                    type="button"
                  >
                    <span className="block text-lg font-bold text-[#172521]">{service.name}</span>
                    <span className="mt-1 block text-sm leading-5 text-[#52635d]">{service.description}</span>
                  </button>
                ))}
              </div>
            )}
          </fieldset>

          {profileLoading ? (
            <p className="py-2 text-[#52635d]" role="status">Cargando tu perfil...</p>
          ) : session && profile?.role === "patient" ? (
            <div className="rounded-xl bg-[#edf2ed] p-4 text-base leading-6 text-[#33463e]">
              {serviceId ? (
                <span>Asignaremos el turno de <strong>{services.find((service) => service.id === serviceId)?.name}</strong> a <strong>{profile.full_name}</strong>.</span>
              ) : (
                <span>Al elegir un servicio, asignaremos el turno con los datos guardados en tu perfil.</span>
              )}
            </div>
          ) : session ? (
            <p className="rounded-lg bg-amber-50 p-4 text-amber-950" role="alert">
              Esta cuenta no tiene un perfil de paciente. <Link className="font-bold underline" href="/cuenta">Completa o revisa tu perfil</Link> para pedir el turno.
            </p>
          ) : identityStep ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-lg border-l-4 border-[#d78a3e] bg-[#fff7e9] p-4">
                <p className="text-sm font-bold uppercase text-[#7d2c20]">{services.find((service) => service.id === serviceId)?.name}</p>
                <p className="mt-1 text-sm leading-6 text-[#513713]">Completa tus datos para asignarte el turno.</p>
                <p className="mt-2 text-sm text-[#513713]">¿Ya tienes cuenta? <Link className="font-bold underline" href="/cuenta">Inicia sesión</Link> para usar tu perfil.</p>
              </div>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Nombre completo</span>
                <input autoComplete="name" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" maxLength={120} minLength={2} onChange={(event) => setFullName(event.target.value)} required value={fullName} />
              </label>
              <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3">
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-bold text-[#172521]">Tipo de documento</span>
                  <select className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-2 text-base" onChange={(event) => setDocumentType(event.target.value)} value={documentType}>
                    <option value="CC">Cédula</option>
                    <option value="CE">Cédula extranjería</option>
                    <option value="TI">Tarjeta identidad</option>
                    <option value="PA">Pasaporte</option>
                    <option value="PPT">PPT</option>
                  </select>
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-bold text-[#172521]">Número de documento</span>
                  <input autoComplete="off" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" maxLength={20} minLength={4} onChange={(event) => setDocumentNumber(event.target.value)} required value={documentNumber} />
                </label>
              </div>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Teléfono o WhatsApp</span>
                <input autoComplete="tel" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" maxLength={24} minLength={7} onChange={(event) => setPhone(event.target.value)} pattern="[+0-9() -]{7,24}" required type="tel" value={phone} />
              </label>
              <button className="min-h-11 w-fit font-bold text-[#174e43] underline" onClick={() => setIdentityStep(false)} type="button">Cambiar servicio</button>
            </div>
          ) : (
            <p className="rounded-lg bg-[#edf2ed] p-4 text-[#33463e]">
              Elige un servicio para continuar. Los datos personales se solicitarán después de elegirlo.
            </p>
          )}

          {errorMessage && <p className="rounded-lg bg-red-50 p-3 font-semibold text-red-900" role="alert">{errorMessage}</p>}
          {!session && identityStep && (
            <button className="min-h-14 rounded-xl bg-[#174e43] px-5 text-lg font-bold text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={!serviceId || submitting || loadingServices} type="submit">
              {submitting ? "Asignando turno..." : "Pedir turno para hoy"}
            </button>
          )}
        </form>
      )}
    </main>
  );
}
