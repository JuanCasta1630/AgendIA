"use client";

import { useState } from "react";

type Service = {
  id: string;
  name: string;
  duration_minutes: number;
};

// Datos de ejemplo mientras conectas Supabase
const MOCK_SERVICES: Service[] = [
  { id: "1", name: "Consulta General", duration_minutes: 30 },
  { id: "2", name: "Atención Especializada", duration_minutes: 60 },
];

const MOCK_SLOTS = ["09:00", "09:30", "10:00", "11:00", "14:00", "15:30"];

export default function BookingFlow() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [service, setService] = useState<Service | null>(null);
  const [date, setDate] = useState<string>("");
  const [time, setTime] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Aquí irá el fetch('/api/appointments', { method: 'POST', ... })
    alert(`Cita solicitada: ${service?.name} el ${date} a las ${time} para ${fullName} (${phone})`);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      {/* Indicador de pasos */}
      <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Paso {step} de 3
      </p>

      {step === 1 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-bold">1. ¿Qué servicio necesitas?</h2>
          {MOCK_SERVICES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setService(s);
                setStep(2);
              }}
              className="flex min-h-[64px] items-center justify-between rounded-xl border-2 border-slate-200 px-5 py-4 text-left transition hover:border-slate-900 hover:bg-slate-50"
            >
              <span className="text-lg font-semibold">{s.name}</span>
              <span className="text-sm text-slate-500">{s.duration_minutes} min</span>
            </button>
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-5">
          <h2 className="text-2xl font-bold">2. Elige fecha y hora</h2>
          <label className="flex flex-col gap-2">
            <span className="text-base font-medium">Fecha</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[52px] rounded-xl border-2 border-slate-300 px-4 text-lg"
            />
          </label>

          {date && (
            <div>
              <p className="mb-2 text-base font-medium">Horarios disponibles</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {MOCK_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setTime(slot);
                      setStep(3);
                    }}
                    className="min-h-[52px] rounded-xl border-2 border-slate-200 text-lg font-semibold transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setStep(1)}
            className="mt-2 self-start text-base font-medium text-slate-600 underline"
          >
            ← Volver
          </button>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <h2 className="text-2xl font-bold">3. Tus datos</h2>
          <div className="rounded-xl bg-slate-100 p-4 text-base">
            <strong>{service?.name}</strong> — {date} a las {time}
          </div>

          <label className="flex flex-col gap-2">
            <span className="text-base font-medium">Nombre completo</span>
            <input
              required
              type="text"
              placeholder="Ej. María Gómez"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="min-h-[52px] rounded-xl border-2 border-slate-300 px-4 text-lg"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-base font-medium">Número de WhatsApp</span>
            <input
              required
              type="tel"
              placeholder="Ej. 300 123 4567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-[52px] rounded-xl border-2 border-slate-300 px-4 text-lg"
            />
          </label>

          <button
            type="submit"
            className="min-h-[60px] rounded-xl bg-slate-900 text-xl font-semibold text-white transition hover:bg-slate-800"
          >
            Confirmar cita
          </button>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="self-start text-base font-medium text-slate-600 underline"
          >
            ← Cambiar fecha u hora
          </button>
        </form>
      )}
    </div>
  );
}
