"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";

type QueueTicket = {
  id: string;
  ticket_number: number;
  queue_date: string;
  status: "waiting" | "called" | "serving" | "completed" | "cancelled";
  created_at: string;
  customers: { full_name: string; document_type: string; document_number: string; phone: string } | null;
  queue_services: { name: string; code: string } | null;
};

const STATUS_LABEL: Record<QueueTicket["status"], string> = {
  waiting: "En espera",
  called: "Llamado",
  serving: "En atención",
  completed: "Atendido",
  cancelled: "Cancelado",
};

const supabase = getSupabaseBrowserClient();

function todayInColombia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

export default function ReceptionTurnosPage() {
  const [session, setSession] = useState<{ user: { id: string } } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [selectedDate, setSelectedDate] = useState(todayInColombia);
  const [tickets, setTickets] = useState<QueueTicket[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setCheckingAccess(false);
      return;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession as typeof session);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session as typeof session);
        setCheckingAccess(false);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      setIsAdmin(false);
      return;
    }

    let active = true;
    void supabase.from("profiles").select("role").eq("user_id", session.user.id).maybeSingle().then(({ data }) => {
      const profile = data as unknown as { role: string } | null;
      if (active) setIsAdmin(profile?.role === "admin");
    });
    return () => { active = false; };
  }, [session]);

  const loadTickets = useCallback(async () => {
    if (!supabase || !isAdmin) return;
    setLoading(true);
    setErrorMessage("");
    const { data, error } = await supabase
      .from("queue_tickets")
      .select("id, ticket_number, queue_date, status, created_at, customers(full_name, document_type, document_number, phone), queue_services(name, code)")
      .eq("queue_date", selectedDate)
      .order("ticket_number", { ascending: true });
    if (error) {
      setErrorMessage(`No se pudieron cargar los turnos: ${error.message}`);
    } else {
      setTickets((data ?? []) as unknown as QueueTicket[]);
    }
    setLoading(false);
  }, [isAdmin, selectedDate]);

  useEffect(() => {
    if (!isAdmin || !supabase) {
      setTickets([]);
      return;
    }
    void loadTickets();
    const channel = supabase
      .channel("reception-queue-tickets")
      .on("postgres_changes", { event: "*", schema: "public", table: "queue_tickets" }, () => void loadTickets())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [isAdmin, loadTickets]);

  async function updateTicket(id: string, status: QueueTicket["status"]) {
    if (!supabase) return;
    setUpdatingId(id);
    setErrorMessage("");
    const table = supabase.from("queue_tickets") as unknown as {
      update(values: { status: QueueTicket["status"] }): {
        eq(column: string, value: string): PromiseLike<{ error: { message: string } | null }>;
      };
    };
    const { error } = await table.update({ status }).eq("id", id);
    if (error) setErrorMessage(`No se pudo actualizar el turno: ${error.message}`);
    else await loadTickets();
    setUpdatingId(null);
  }

  if (checkingAccess) return <p className="py-10 text-center text-[#52635d]" role="status">Verificando sesión...</p>;
  if (!session) {
    return (
      <main className="mx-auto max-w-xl py-10">
        <h1 className="text-3xl font-black text-[#172521]">Acceso a la turnera</h1>
        <p className="mt-3 text-[#52635d]">Inicia sesión con una cuenta administrativa autorizada.</p>
        <Link className="mt-5 inline-flex min-h-12 items-center rounded-xl bg-[#174e43] px-5 font-bold text-white" href="/admin">Ir al acceso administrativo</Link>
      </main>
    );
  }
  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-xl py-10">
        <h1 className="text-3xl font-black text-[#172521]">Acceso restringido</h1>
        <p className="mt-3 text-[#52635d]">Esta cuenta no tiene permisos de administrador para gestionar turnos.</p>
      </main>
    );
  }

  const waitingCount = tickets.filter((ticket) => ticket.status === "waiting").length;
  const servingCount = tickets.filter((ticket) => ticket.status === "serving" || ticket.status === "called").length;

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 py-5 sm:py-9">
      <Link href="/recepcion" className="min-h-11 w-fit rounded-lg px-2 py-2 font-bold text-[#174e43]">← Volver a recepción</Link>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase text-[#a63d2b]">AgendIA · Atención por llegada</p>
          <h1 className="mt-1 text-3xl font-black text-[#172521]">Turnera</h1>
          <p className="mt-2 text-[#52635d]">Los turnos no reemplazan el triage ni la priorización clínica.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-bold text-[#172521]">
          Fecha de atención
          <input className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base" onChange={(event) => setSelectedDate(event.target.value)} type="date" value={selectedDate} />
        </label>
      </header>

      <dl className="grid grid-cols-3 gap-3 border-y border-[#d8dfd8] py-4">
        <div><dt className="text-xs font-bold uppercase text-[#52635d]">Turnos</dt><dd className="text-2xl font-black text-[#172521]">{tickets.length}</dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52635d]">En espera</dt><dd className="text-2xl font-black text-[#a63d2b]">{waitingCount}</dd></div>
        <div><dt className="text-xs font-bold uppercase text-[#52635d]">Llamados / atención</dt><dd className="text-2xl font-black text-[#174e43]">{servingCount}</dd></div>
      </dl>

      {errorMessage && <p className="rounded-lg bg-red-50 p-4 text-red-900" role="alert">{errorMessage}</p>}
      {loading ? (
        <p className="py-8 text-center text-[#52635d]" role="status">Cargando turnos...</p>
      ) : tickets.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#b8c5bb] bg-white p-8 text-center text-[#52635d]">Todavía no hay turnos para esta fecha.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tickets.map((ticket) => {
            const code = `${ticket.queue_services?.code ?? "TUR"}${String(ticket.ticket_number).padStart(3, "0")}`;
            return (
              <li key={ticket.id} className="flex flex-col gap-4 rounded-xl border border-[#d6dfd8] bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <span className="min-w-24 rounded-xl bg-[#174e43] px-3 py-3 text-center text-xl font-black text-white">{code}</span>
                  <div>
                    <p className="text-lg font-bold text-[#172521]">{ticket.customers?.full_name ?? "Paciente"}</p>
                    <p className="text-sm text-[#52635d]">{ticket.queue_services?.name} · {ticket.customers?.document_type}: {ticket.customers?.document_number}</p>
                    <p className="mt-1 text-sm font-bold text-[#7d2c20]">{STATUS_LABEL[ticket.status]}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ticket.status === "waiting" && <button className="min-h-11 rounded-lg bg-[#174e43] px-4 font-bold text-white" disabled={updatingId === ticket.id} onClick={() => void updateTicket(ticket.id, "called")} type="button">Llamar</button>}
                  {ticket.status === "called" && <button className="min-h-11 rounded-lg bg-[#174e43] px-4 font-bold text-white" disabled={updatingId === ticket.id} onClick={() => void updateTicket(ticket.id, "serving")} type="button">Iniciar atención</button>}
                  {(ticket.status === "called" || ticket.status === "serving") && <button className="min-h-11 rounded-lg border-2 border-[#174e43] px-4 font-bold text-[#174e43]" disabled={updatingId === ticket.id} onClick={() => void updateTicket(ticket.id, "completed")} type="button">Completar</button>}
                  {ticket.status === "waiting" && <button className="min-h-11 rounded-lg border-2 border-[#a63d2b] px-4 font-bold text-[#7d2c20]" disabled={updatingId === ticket.id} onClick={() => void updateTicket(ticket.id, "cancelled")} type="button">Cancelar</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
