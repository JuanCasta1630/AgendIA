"use client";

import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";

const supabase = getSupabaseBrowserClient();

type AdminCheck = "checking" | "admin" | "denied";

export default function AdminAccessPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminCheck, setAdminCheck] = useState<AdminCheck>("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      setAdminCheck("denied");
      return;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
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
      setAdminCheck("denied");
      return;
    }

    let active = true;
    setAdminCheck("checking");
    void supabase
      .from("profiles")
      .select("role")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (active) {
          const profile = data as unknown as { role: string } | null;
          setAdminCheck(!error && profile?.role === "admin" ? "admin" : "denied");
        }
      });
    return () => { active = false; };
  }, [session]);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSubmitting(true);
    setErrorMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setErrorMessage("No se pudo iniciar sesión. Revisa tus credenciales administrativas.");
    setSubmitting(false);
  }

  async function signOut() {
    if (!supabase) return;
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    if (error) setErrorMessage("No se pudo cerrar la sesión. Intenta de nuevo.");
    setSigningOut(false);
  }

  if (!supabase) {
    return (
      <main className="mx-auto max-w-xl py-10" role="alert">
        <h1 className="text-3xl font-black text-[#172521]">Configuración pendiente</h1>
        <p className="mt-3 text-[#52635d]">Revisa las variables públicas de Supabase en .env.local.</p>
      </main>
    );
  }

  if (authLoading || (session && adminCheck === "checking")) {
    return <p className="py-10 text-center text-[#52635d]" role="status">Verificando acceso...</p>;
  }

  if (session && adminCheck === "admin") {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-6 py-8 sm:py-12">
        <header>
          <p className="text-sm font-bold uppercase text-[#a63d2b]">AgendIA · Administración</p>
          <h1 className="mt-2 text-3xl font-black text-[#172521]">Acceso autorizado</h1>
          <p className="mt-2 text-[#52635d]">{session.user.email}</p>
        </header>
        <div className="flex flex-wrap gap-3">
          <Link className="grid min-h-12 place-items-center rounded-xl bg-[#174e43] px-5 font-bold text-white" href="/recepcion">Abrir panel</Link>
          <button className="min-h-12 rounded-xl border-2 border-[#b8c5bb] px-5 font-bold text-[#172521]" disabled={signingOut} onClick={signOut} type="button">
            {signingOut ? "Cerrando..." : "Cerrar sesión"}
          </button>
        </div>
      </main>
    );
  }

  if (session && adminCheck === "denied") {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-5 py-8 sm:py-12">
        <header>
          <p className="text-sm font-bold uppercase text-[#a63d2b]">AgendIA · Administración</p>
          <h1 className="mt-2 text-3xl font-black text-[#172521]">Acceso restringido</h1>
          <p className="mt-2 text-[#52635d]">Esta cuenta no tiene el rol de administrador.</p>
        </header>
        <p className="rounded-xl bg-amber-50 p-4 text-amber-950" role="alert">Cierra esta sesión e inicia con una cuenta autorizada por el propietario del sistema.</p>
        <button className="min-h-12 w-fit rounded-xl bg-[#174e43] px-5 font-bold text-white" disabled={signingOut} onClick={signOut} type="button">
          {signingOut ? "Cerrando..." : "Cerrar sesión"}
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-7 py-8 sm:py-12">
      <Link href="/" className="min-h-11 w-fit rounded-lg px-2 py-2 font-bold text-[#174e43]">← Volver a AgendIA</Link>
      <header>
        <p className="text-sm font-bold uppercase text-[#a63d2b]">AgendIA · Personal autorizado</p>
        <h1 className="mt-2 text-3xl font-black text-[#172521]">Inicio administrativo</h1>
        <p className="mt-2 leading-6 text-[#52635d]">Acceso separado para gestionar citas, turnos y servicios.</p>
      </header>
      <form className="flex flex-col gap-4 rounded-2xl border border-[#d6dfd8] bg-white p-5 shadow-sm sm:p-7" onSubmit={signIn}>
        <label className="flex flex-col gap-2">
          <span className="font-bold text-[#172521]">Correo administrativo</span>
          <input autoComplete="username" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-bold text-[#172521]">Contraseña</span>
          <input autoComplete="current-password" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
        </label>
        {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-red-900" role="alert">{errorMessage}</p>}
        <button className="min-h-14 rounded-xl bg-[#174e43] px-5 text-lg font-bold text-white hover:bg-[#103d34] disabled:opacity-60" disabled={submitting} type="submit">
          {submitting ? "Verificando..." : "Iniciar sesión administrativa"}
        </button>
      </form>
      <p className="text-sm text-[#52635d]">¿Buscas reservar atención? <Link className="font-bold text-[#174e43] underline" href="/cuenta">Acceso de paciente</Link></p>
    </main>
  );
}
