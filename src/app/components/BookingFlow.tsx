"use client";

import { useEffect, useState } from "react";

type Service = {
  id: string;
  name: string;
  duration_minutes: number;
};

export default function BookingFlow() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [services, setServices] = useState<Service[]>([]);
  const [service, setService] = useState<Service | null>(null);
  const [date, setDate] = useState<string>("");
  const [time, setTime] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [slots, setSlots] = useState<string[]>([]);
  const [availabilityVersion, setAvailabilityVersion] = useState(0);
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [servicesError, setServicesError] = useState("");
  const [availabilityError, setAvailabilityError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [availabilityMessage, setAvailabilityMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadServices() {
      try {
        const response = await fetch("/api/services", { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "No se pudieron cargar los servicios.");
        }
        setServices(result.services);
      } catch (error) {
        if (!controller.signal.aborted) {
          setServicesError(error instanceof Error ? error.message : "No se pudieron cargar los servicios.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingServices(false);
        }
      }
    }

    void loadServices();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setTime("");
    setSlots([]);
    setAvailabilityError("");
    setSubmitError("");
    if (!date || !service) {
      return;
    }

    const controller = new AbortController();
    async function loadSlots() {
      setLoadingSlots(true);
      try {
        const params = new URLSearchParams({ date, serviceId: service!.id });
        const response = await fetch(`/api/availability?${params}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "No se pudo consultar la disponibilidad.");
        }
        setSlots(result.slots);
      } catch (error) {
        if (!controller.signal.aborted) {
          setAvailabilityError(error instanceof Error ? error.message : "No se pudo consultar la disponibilidad.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingSlots(false);
        }
      }
    }

    void loadSlots();
    return () => controller.abort();
  }, [date, service?.id, availabilityVersion]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!service) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");
    setAvailabilityMessage("");
    setSuccessMessage("");
    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serviceId: service.id, date, time, fullName, phone, channel: "web" }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.status === 409) {
        setTime("");
        setStep(2);
        setAvailabilityMessage("Ese horario acaba de ocuparse. Actualizamos los horarios disponibles; elige otro.");
        setAvailabilityVersion((version) => version + 1);
        return;
      }
      if (!response.ok) {
        throw new Error(result.error ?? "No se pudo solicitar la cita.");
      }
      setSuccessMessage("Tu solicitud de cita fue recibida. El equipo confirmará el horario.");
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "No se pudo solicitar la cita.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      {/* Indicador de pasos */}
      <ol aria-label="Pasos de la reserva" className="mb-7 grid grid-cols-3 gap-2">
        {["Servicio", "Horario", "Tus datos"].map((label, index) => {
          const currentStep = index + 1;
          const isCurrent = currentStep === step;
          const isComplete = currentStep < step;
          return (
            <li key={label} aria-current={isCurrent ? "step" : undefined}>
              <div className={`h-1.5 rounded-full ${isComplete || isCurrent ? "bg-[#174e43]" : "bg-[#d9e1da]"}`} />
              <p className={`mt-2 text-sm font-bold ${isCurrent ? "text-[#174e43]" : "text-[#52635d]"}`}>
                <span className="sr-only">Paso {currentStep}: </span>{label}
              </p>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-sm font-bold uppercase text-[#a63d2b]">Paso 1</p>
            <h2 className="mt-1 text-2xl font-bold text-[#172521]">¿Qué servicio necesitas?</h2>
          </div>
          {loadingServices && <p className="py-4 text-[#52635d]" role="status">Cargando servicios...</p>}
          {servicesError && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900" role="alert">
              <p>{servicesError}</p>
              <button className="mt-3 min-h-11 font-bold underline" onClick={() => window.location.reload()} type="button">
                Intentar de nuevo
              </button>
            </div>
          )}
          {!loadingServices && services.length === 0 && !servicesError && (
            <p className="rounded-xl bg-[#f1f5f0] p-4 text-[#43544d]">
              No hay servicios activos disponibles. Contacta al equipo para completar la agenda.
            </p>
          )}
          {services.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setService(s);
                setDate("");
                setTime("");
                setAvailabilityMessage("");
                setStep(2);
              }}
              className="flex min-h-[76px] items-center justify-between gap-4 rounded-xl border-2 border-[#d6dfd8] bg-white px-5 py-4 text-left transition hover:border-[#174e43] hover:bg-[#f4f8f4]"
            >
              <span className="text-lg font-bold text-[#172521]">{s.name}</span>
              <span className="shrink-0 rounded-full bg-[#e6efe8] px-3 py-1 text-sm font-bold text-[#174e43]">{s.duration_minutes} min</span>
            </button>
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-5">
          <div>
            <p className="text-sm font-bold uppercase text-[#a63d2b]">Paso 2 · {service?.name}</p>
            <h2 className="mt-1 text-2xl font-bold text-[#172521]">Elige fecha y hora</h2>
          </div>
          <label className="flex flex-col gap-2">
            <span className="text-base font-bold text-[#172521]">Fecha de la cita</span>
            <input
              min={new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" })}
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setTime("");
                setAvailabilityMessage("");
              }}
              className="min-h-14 rounded-xl border-2 border-[#b8c5bb] bg-white px-4 text-lg text-[#172521]"
            />
          </label>

          {date && service && (
            <fieldset>
              <legend className="mb-3 text-base font-bold text-[#172521]">Horarios disponibles</legend>
              {loadingSlots && <p className="py-3 text-[#52635d]" role="status">Consultando horarios...</p>}
              {availabilityError && <p className="mb-3 text-red-800" role="alert">{availabilityError}</p>}
              {availabilityMessage && <p className="mb-3 rounded-lg bg-amber-50 p-3 font-semibold text-amber-950" role="status">{availabilityMessage}</p>}
              {!loadingSlots && slots.length === 0 && !availabilityError && (
                <p className="rounded-lg bg-[#f1f5f0] p-4 text-[#43544d]">No hay horarios disponibles para esta fecha.</p>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {slots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setTime(slot);
                      setStep(3);
                    }}
                    className={`min-h-14 rounded-xl border-2 text-lg font-bold transition focus-visible:outline-offset-2 ${time === slot ? "border-[#174e43] bg-[#174e43] text-white" : "border-[#b8c5bb] bg-white text-[#172521] hover:border-[#174e43] hover:bg-[#eaf2eb]"}`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <button
            type="button"
            onClick={() => setStep(1)}
            className="mt-2 min-h-11 self-start rounded-lg px-2 text-base font-bold text-[#174e43] underline underline-offset-4"
          >
            ← Volver
          </button>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <p className="text-sm font-bold uppercase text-[#a63d2b]">Paso 3</p>
            <h2 className="mt-1 text-2xl font-bold text-[#172521]">Tus datos de contacto</h2>
          </div>
          <div className="rounded-xl border-l-4 border-[#d78a3e] bg-[#fff7e9] p-4 text-base text-[#172521]">
            <strong>{service?.name}</strong>
            <span className="mt-1 block">{date} · {time}</span>
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-base font-bold text-[#172521]">Nombre completo</span>
            <input
              required
              autoComplete="name"
              maxLength={120}
              type="text"
              placeholder="Escribe tu nombre"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="min-h-14 rounded-xl border-2 border-[#b8c5bb] bg-white px-4 text-lg"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-base font-bold text-[#172521]">Teléfono o WhatsApp</span>
            <input
              required
              autoComplete="tel"
              maxLength={24}
              minLength={7}
              pattern="[+0-9() -]{7,24}"
              type="tel"
              placeholder="Ej. +57 300 123 4567"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="min-h-14 rounded-xl border-2 border-[#b8c5bb] bg-white px-4 text-lg"
            />
          </label>

          {submitError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-base font-semibold text-red-900">{submitError}</p>}
          {successMessage && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-base font-semibold text-emerald-900">{successMessage}</p>}
          <button
            type="submit"
            disabled={isSubmitting || Boolean(successMessage) || !time}
            className="min-h-14 rounded-xl bg-[#174e43] px-5 text-lg font-bold text-white transition hover:bg-[#103d34] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Enviando solicitud..." : successMessage ? "Solicitud recibida" : "Confirmar cita"}
          </button>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="min-h-11 self-start rounded-lg px-2 text-base font-bold text-[#174e43] underline underline-offset-4"
          >
            ← Cambiar fecha u hora
          </button>
        </form>
      )}
    </div>
  );
}
