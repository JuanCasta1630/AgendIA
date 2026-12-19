"use client";

import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";

type Appointment = {
  id: string;
  start_time: string;
  end_time: string;
  status: "pending" | "confirmed" | "cancelled" | "completed" | "no_show";
  channel: "web" | "whatsapp" | "walk_in";
  customers: { full_name: string; phone: string } | null;
  services: { name: string } | null;
};

type WalkInService = {
  id: string;
  name: string;
  duration_minutes: number;
};

type AppointmentFilter = "all" | "pending" | "completed" | "cancelled";

const CHANNEL_BADGE = {
  web: { label: "WEB", className: "bg-blue-100 text-blue-800" },
  whatsapp: { label: "WPP", className: "bg-emerald-100 text-emerald-800" },
  walk_in: { label: "PRESENCIAL", className: "bg-amber-100 text-amber-800" },
} as const;

const STATUS_LABEL: Record<Appointment["status"], string> = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  completed: "Completada",
  no_show: "No asistió",
};

const supabase = getSupabaseBrowserClient();

function localDateValue() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

function readableAuthError(message: string) {
  if (message.toLowerCase().includes("invalid login credentials")) {
    return "El correo o la contraseña no son correctos.";
  }
  if (message.toLowerCase().includes("email not confirmed")) {
    return "Confirma el correo de esta cuenta antes de iniciar sesión.";
  }
  if (message.toLowerCase().includes("too many requests")) {
    return "Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.";
  }
  return `No se pudo completar la autenticación: ${message}`;
}

export default function RecepcionPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [checkingRole, setCheckingRole] = useState(true);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [authError, setAuthError] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedDate, setSelectedDate] = useState(localDateValue);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState("");
  const [updatingAppointmentId, setUpdatingAppointmentId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<AppointmentFilter>("all");
  const [isWalkInOpen, setIsWalkInOpen] = useState(false);
  const [walkInServices, setWalkInServices] = useState<WalkInService[]>([]);
  const [walkInServiceId, setWalkInServiceId] = useState("");
  const [walkInDate, setWalkInDate] = useState(selectedDate);
  const [walkInTime, setWalkInTime] = useState("");
  const [walkInSlots, setWalkInSlots] = useState<string[]>([]);
  const [walkInName, setWalkInName] = useState("");
  const [walkInDocumentType, setWalkInDocumentType] = useState("CC");
  const [walkInDocumentNumber, setWalkInDocumentNumber] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInError, setWalkInError] = useState("");
  const [walkInLoading, setWalkInLoading] = useState(false);
  const [walkInSaving, setWalkInSaving] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      setCheckingRole(false);
      return;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession);
        setAuthError("");
      }
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) {
        return;
      }
      if (error) {
        setAuthError(readableAuthError(error.message));
      }
      setSession(data.session);
      setAuthLoading(false);
    }).catch(() => {
      if (active) {
        setAuthError("No se pudo verificar la sesión. Recarga la página e inténtalo de nuevo.");
        setAuthLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      setIsAdminUser(false);
      setCheckingRole(false);
      return;
    }

    let active = true;
    setCheckingRole(true);
    void supabase
      .from("profiles")
      .select("role")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        const profile = data as unknown as { role: string } | null;
        setIsAdminUser(!error && profile?.role === "admin");
        setCheckingRole(false);
      });

    return () => { active = false; };
  }, [session]);

  const loadAppointments = useCallback(async () => {
    if (!supabase) {
      return;
    }

    setLoadingAppointments(true);
    setAppointmentsError("");
    const nextDate = new Date(`${selectedDate}T00:00:00.000Z`);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    const startOfDay = `${selectedDate}T05:00:00.000Z`;
    const endOfDay = `${nextDate.toISOString().slice(0, 10)}T05:00:00.000Z`;
    const { data, error } = await supabase
      .from("appointments")
      .select("id, start_time, end_time, status, channel, notes, customers(full_name, phone), services(name)")
      .gte("start_time", startOfDay)
      .lt("start_time", endOfDay)
      .order("start_time", { ascending: true });

    if (error) {
      setAppointmentsError(`No se pudieron cargar las citas: ${error.message}`);
    } else {
      setAppointments((data ?? []) as unknown as Appointment[]);
    }
    setLoadingAppointments(false);
  }, [selectedDate]);

  useEffect(() => {
    if (!session || !isAdminUser || !supabase) {
      setAppointments([]);
      return;
    }

    void loadAppointments();
    const realtimeChannel = supabase
      .channel("recepcion-appointments")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "appointments" },
        () => void loadAppointments(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(realtimeChannel);
    };
  }, [session, isAdminUser, loadAppointments]);

  useEffect(() => {
    if (!isWalkInOpen) {
      return;
    }

    const controller = new AbortController();
    async function loadServices() {
      setWalkInError("");
      try {
        const response = await fetch("/api/services", { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "No se pudieron cargar los servicios.");
        }
        setWalkInServices(result.services ?? []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setWalkInError(error instanceof Error ? error.message : "No se pudieron cargar los servicios.");
        }
      }
    }

    void loadServices();
    return () => controller.abort();
  }, [isWalkInOpen]);

  useEffect(() => {
    setWalkInTime("");
    setWalkInSlots([]);
    if (!isWalkInOpen || !walkInDate || !walkInServiceId) {
      return;
    }

    const controller = new AbortController();
    async function loadWalkInSlots() {
      setWalkInLoading(true);
      setWalkInError("");
      try {
        const params = new URLSearchParams({ date: walkInDate, serviceId: walkInServiceId });
        const response = await fetch(`/api/availability?${params}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "No se pudieron consultar los horarios.");
        }
        setWalkInSlots(result.slots ?? []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setWalkInError(error instanceof Error ? error.message : "No se pudieron consultar los horarios.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setWalkInLoading(false);
        }
      }
    }

    void loadWalkInSlots();
    return () => controller.abort();
  }, [isWalkInOpen, walkInDate, walkInServiceId]);

  async function handleSignOut() {
    if (!supabase) {
      return;
    }

    setIsSigningOut(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(readableAuthError(error.message));
    }
    setIsSigningOut(false);
  }

  async function updateStatus(id: string, status: "completed" | "cancelled") {
    if (!supabase) {
      return;
    }

    setUpdatingAppointmentId(id);
    setAppointmentsError("");
    const appointmentsTable = supabase.from("appointments") as unknown as {
      update(values: { status: "completed" | "cancelled" }): {
        eq(column: string, value: string): PromiseLike<{ error: { message: string } | null }>;
      };
    };
    const { error } = await appointmentsTable.update({ status }).eq("id", id);
    if (error) {
      setAppointmentsError(`No se pudo actualizar la cita: ${error.message}`);
    } else {
      await loadAppointments();
    }
    setUpdatingAppointmentId(null);
  }

  async function createWalkIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !isAdminUser || !walkInServiceId || !walkInTime) {
      return;
    }

    setWalkInSaving(true);
    setWalkInError("");
    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          serviceId: walkInServiceId,
          date: walkInDate,
          time: walkInTime,
          fullName: walkInName,
          documentType: walkInDocumentType,
          documentNumber: walkInDocumentNumber,
          phone: walkInPhone,
          channel: "walk_in",
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error ?? "No se pudo crear la cita presencial.");
      }

      const createdDate = walkInDate;
      setIsWalkInOpen(false);
      setWalkInName("");
      setWalkInPhone("");
      setWalkInServiceId("");
      setWalkInTime("");
      setStatusFilter("all");
      if (createdDate !== selectedDate) {
        setSelectedDate(createdDate);
      } else {
        await loadAppointments();
      }
    } catch (error) {
      setWalkInError(error instanceof Error ? error.message : "No se pudo crear la cita presencial.");
      if (error instanceof Error && error.message.includes("ocupado")) {
        setWalkInTime("");
      }
    } finally {
      setWalkInSaving(false);
    }
  }

  const pendingCount = appointments.filter((appointment) => appointment.status === "pending").length;
  const completedCount = appointments.filter((appointment) => appointment.status === "completed").length;
  const filteredAppointments = appointments.filter((appointment) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "pending") return appointment.status === "pending";
    if (statusFilter === "completed") return appointment.status === "completed";
    return appointment.status === "cancelled";
  });

  if (!supabase) {
    return (
      <section className="mx-auto flex max-w-lg flex-col gap-3 py-8" role="alert">
        <h1 className="text-2xl font-bold text-slate-900">Configuración de Supabase pendiente</h1>
        <p className="text-slate-600">
          Revisa que NEXT_PUBLIC_SUPABASE_URL sea la URL del proyecto y que NEXT_PUBLIC_SUPABASE_ANON_KEY
          sea su clave publishable. Reinicia el servidor después de cambiar .env.local.
        </p>
      </section>
    );
  }

  if (authLoading) {
    return <p className="py-8 text-center text-slate-500" role="status">Verificando sesión...</p>;
  }

  if (session && checkingRole) {
    return <p className="py-8 text-center text-slate-500" role="status">Verificando permisos...</p>;
  }

  if (!session) {
    return (
      <section className="mx-auto flex max-w-md flex-col gap-6 py-8">
        <header>
          <p className="text-sm font-bold uppercase text-[#a63d2b]">AgendIA · Administración</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Panel protegido</h1>
          <p className="mt-1 text-slate-600">El panel solo está disponible para cuentas administradoras.</p>
        </header>
        <Link className="grid min-h-12 w-fit place-items-center rounded-xl bg-[#174e43] px-5 font-bold text-white" href="/admin">
          Ir al acceso administrativo
        </Link>
      </section>
    );
  }

  if (!isAdminUser) {
    return (
      <section className="mx-auto flex max-w-lg flex-col gap-3 py-8" role="alert">
        <h1 className="text-2xl font-bold text-slate-900">Acceso restringido</h1>
        <p className="text-slate-600">Tu cuenta no tiene permisos de administrador.</p>
        <button className="min-h-11 w-fit font-bold text-[#174e43] underline" onClick={handleSignOut} type="button">Cerrar sesión</button>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase text-[#a63d2b]">AgendIA · Recepción</p>
          <h1 className="mt-1 text-3xl font-black text-[#172521]">Agenda del día</h1>
          <p className="mt-1 text-sm text-[#52635d]">Sesión: {session.user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="min-h-12 rounded-xl bg-[#174e43] px-5 text-base font-bold text-white hover:bg-[#103d34]"
            onClick={() => {
              setWalkInDate(selectedDate);
              setWalkInError("");
              setIsWalkInOpen(true);
            }}
            type="button"
          >
            <span aria-hidden="true" className="mr-2 text-xl">+</span>Nueva cita presencial
          </button>
          <Link
            className="grid min-h-12 place-items-center rounded-xl border-2 border-[#174e43] bg-white px-4 text-sm font-bold text-[#174e43] hover:bg-[#edf5ee]"
            href="/recepcion/turnos"
          >
            Gestionar turnos
          </Link>
          <button
            className="min-h-12 rounded-xl border-2 border-[#b8c5bb] bg-white px-4 text-sm font-bold text-[#172521] hover:bg-[#f1f5f0] disabled:opacity-60"
            disabled={isSigningOut}
            onClick={handleSignOut}
            type="button"
          >
            {isSigningOut ? "Cerrando..." : "Cerrar sesión"}
          </button>
        </div>
      </header>

      {authError && <p className="text-sm text-red-700" role="alert">{authError}</p>}
      {appointmentsError && <p className="text-sm text-red-700" role="alert">{appointmentsError}</p>}
      <div className="flex flex-col gap-4 border-y border-[#d8dfd8] py-5 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-3 text-sm font-bold text-[#172521]" htmlFor="appointment-date">
          Fecha de las citas
          <input
            id="appointment-date"
            type="date"
            value={selectedDate}
            onChange={(event) => setSelectedDate(event.target.value)}
            className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base"
          />
        </label>
        <dl aria-label="Resumen del día" className="grid grid-cols-3 gap-5">
          <div>
            <dt className="text-xs font-bold uppercase text-[#52635d]">Total</dt>
            <dd className="text-2xl font-black text-[#172521]">{appointments.length}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-[#52635d]">Pendientes</dt>
            <dd className="text-2xl font-black text-[#a63d2b]">{pendingCount}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-[#52635d]">Completadas</dt>
            <dd className="text-2xl font-black text-[#174e43]">{completedCount}</dd>
          </div>
        </dl>
      </div>
      <div aria-label="Filtrar citas por estado" className="flex flex-wrap gap-2" role="group">
        {([
          ["all", "Todas"],
          ["pending", "Pendientes"],
          ["completed", "Completadas"],
          ["cancelled", "Canceladas"],
        ] as const).map(([filter, label]) => (
          <button
            key={filter}
            aria-pressed={statusFilter === filter}
            className={`min-h-11 rounded-full border-2 px-4 text-sm font-bold transition ${statusFilter === filter ? "border-[#174e43] bg-[#174e43] text-white" : "border-[#b8c5bb] bg-white text-[#172521] hover:bg-[#eaf2eb]"}`}
            onClick={() => setStatusFilter(filter)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {loadingAppointments ? (
        <p className="py-8 text-center text-[#52635d]" role="status">Cargando citas...</p>
      ) : filteredAppointments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#b8c5bb] bg-white p-8 text-center text-[#52635d]">
          {appointments.length === 0 ? "No hay citas agendadas para este día." : "No hay citas con este estado."}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredAppointments.map((appointment) => {
            const badge = CHANNEL_BADGE[appointment.channel] ?? CHANNEL_BADGE.web;
            return (
              <article key={appointment.id} className="flex flex-col gap-4 rounded-xl border border-[#d6dfd8] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <span className="text-2xl font-black text-[#172521]">
                      {new Date(appointment.start_time).toLocaleTimeString("es-CO", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className={`ml-3 rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}>
                      {badge.label}
                    </span>
                    <p className="mt-2 text-xl font-bold text-[#172521]">
                      {appointment.customers?.full_name ?? "Sin nombre"}
                    </p>
                    <p className="mt-1 text-base text-[#52635d]">
                      {appointment.services?.name ?? "Servicio"} · {appointment.customers?.phone ?? "Sin teléfono"}
                    </p>
                  </div>
                  <span className="w-fit rounded-md bg-[#f1f5f0] px-3 py-2 text-sm font-bold text-[#33463e]">
                    {STATUS_LABEL[appointment.status]}
                  </span>
                </div>
                {appointment.status !== "cancelled" && appointment.status !== "completed" && (
                  <div className="flex flex-wrap gap-3 border-t border-[#e4e9e4] pt-4">
                    <button
                      className="min-h-12 rounded-lg bg-[#174e43] px-5 text-base font-bold text-white hover:bg-[#103d34] disabled:opacity-60"
                      disabled={updatingAppointmentId === appointment.id}
                      onClick={() => void updateStatus(appointment.id, "completed")}
                      type="button"
                    >
                      Completar
                    </button>
                    <button
                      className="min-h-12 rounded-lg border-2 border-[#a63d2b] bg-white px-5 text-base font-bold text-[#7d2c20] hover:bg-[#fff3ec] disabled:opacity-60"
                      disabled={updatingAppointmentId === appointment.id}
                      onClick={() => void updateStatus(appointment.id, "cancelled")}
                      type="button"
                    >
                      Cancelar (libera turno)
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {isWalkInOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#10231f]/65 p-0 sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !walkInSaving) setIsWalkInOpen(false);
          }}
        >
          <section
            aria-labelledby="walk-in-title"
            aria-modal="true"
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[#fbfcf9] p-5 shadow-2xl sm:rounded-2xl sm:p-7"
            role="dialog"
          >
            <header className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase text-[#a63d2b]">Recepción</p>
                <h2 className="mt-1 text-2xl font-black text-[#172521]" id="walk-in-title">Nueva cita presencial</h2>
              </div>
              <button
                aria-label="Cerrar ventana"
                className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-[#b8c5bb] bg-white text-xl font-bold text-[#172521] hover:bg-[#f1f5f0]"
                disabled={walkInSaving}
                onClick={() => setIsWalkInOpen(false)}
                type="button"
              >
                ×
              </button>
            </header>
            <form className="flex flex-col gap-4" onSubmit={createWalkIn}>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Servicio</span>
                <select
                  className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base"
                  onChange={(event) => setWalkInServiceId(event.target.value)}
                  required
                  value={walkInServiceId}
                >
                  <option value="">Selecciona un servicio</option>
                  {walkInServices.map((service) => (
                    <option key={service.id} value={service.id}>{service.name} · {service.duration_minutes} min</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Fecha</span>
                <input
                  className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base"
                  min={localDateValue()}
                  onChange={(event) => setWalkInDate(event.target.value)}
                  required
                  type="date"
                  value={walkInDate}
                />
              </label>
              {walkInServiceId && walkInDate && (
                <fieldset>
                  <legend className="mb-2 font-bold text-[#172521]">Horario disponible</legend>
                  {walkInLoading ? (
                    <p className="py-2 text-[#52635d]" role="status">Consultando horarios...</p>
                  ) : walkInSlots.length ? (
                    <div className="grid grid-cols-3 gap-2">
                      {walkInSlots.map((slot) => (
                        <button
                          key={slot}
                          aria-pressed={walkInTime === slot}
                          className={`min-h-12 rounded-lg border-2 text-base font-bold ${walkInTime === slot ? "border-[#174e43] bg-[#174e43] text-white" : "border-[#b8c5bb] bg-white text-[#172521] hover:bg-[#eaf2eb]"}`}
                          onClick={() => setWalkInTime(slot)}
                          type="button"
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-[#f1f5f0] p-3 text-sm text-[#43544d]">No hay horarios disponibles.</p>
                  )}
                </fieldset>
              )}
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Nombre completo</span>
                <input
                  autoComplete="name"
                  className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base"
                  maxLength={120}
                  onChange={(event) => setWalkInName(event.target.value)}
                  required
                  value={walkInName}
                />
              </label>
              <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3">
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-bold text-[#172521]">Tipo de documento</span>
                  <select
                    className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-2 text-base"
                    onChange={(event) => setWalkInDocumentType(event.target.value)}
                    value={walkInDocumentType}
                  >
                    <option value="CC">Cédula</option>
                    <option value="CE">Cédula extranjería</option>
                    <option value="TI">Tarjeta identidad</option>
                    <option value="PA">Pasaporte</option>
                    <option value="PPT">PPT</option>
                  </select>
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-sm font-bold text-[#172521]">Número de documento</span>
                  <input
                    autoComplete="off"
                    className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base"
                    maxLength={20}
                    minLength={4}
                    onChange={(event) => setWalkInDocumentNumber(event.target.value)}
                    required
                    value={walkInDocumentNumber}
                  />
                </label>
              </div>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Teléfono</span>
                <input
                  autoComplete="tel"
                  className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base"
                  maxLength={24}
                  minLength={7}
                  onChange={(event) => setWalkInPhone(event.target.value)}
                  pattern="[+0-9() -]{7,24}"
                  required
                  type="tel"
                  value={walkInPhone}
                />
              </label>
              {walkInError && <p className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-900" role="alert">{walkInError}</p>}
              <button
                className="min-h-12 rounded-xl bg-[#174e43] px-5 text-base font-bold text-white hover:bg-[#103d34] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={walkInSaving || walkInLoading || !walkInTime || !walkInServices.length}
                type="submit"
              >
                {walkInSaving ? "Guardando cita..." : "Guardar cita presencial"}
              </button>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
