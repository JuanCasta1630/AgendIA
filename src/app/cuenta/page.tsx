"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";

type AccountMode = "login" | "register";

type PatientProfile = {
  full_name: string;
  document_type: string;
  document_number: string;
  phone: string;
  role?: "patient" | "admin";
};

const supabase = getSupabaseBrowserClient();

function normalizeDocument(value: string) {
  return value.trim().replace(/[.\s-]/g, "").toUpperCase();
}

export default function CuentaPage() {
  const [mode, setMode] = useState<AccountMode>("login");
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [documentType, setDocumentType] = useState("CC");
  const [documentNumber, setDocumentNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoadingSession(false);
      return;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setErrorMessage(error.message);
      setSession(data.session);
      setLoadingSession(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !supabase) {
      setProfile(null);
      return;
    }

    let active = true;
    void supabase
      .from("profiles")
      .select("full_name, document_type, document_number, phone, role")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const nextProfile = data as PatientProfile | null;
        setProfile(nextProfile);
        if (nextProfile) {
          setFullName(nextProfile.full_name);
          setDocumentType(nextProfile.document_type);
          setDocumentNumber(nextProfile.document_number);
          setPhone(nextProfile.phone);
        }
      });

    return () => { active = false; };
  }, [session]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;

    setSubmitting(true);
    setErrorMessage("");
    setNotice("");

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setErrorMessage("No se pudo iniciar sesión. Revisa el correo y la contraseña.");
      setSubmitting(false);
      return;
    }

    const normalizedDocument = normalizeDocument(documentNumber);
    if (normalizedDocument.length < 4 || normalizedDocument.length > 20) {
      setErrorMessage("Revisa el número de documento e inténtalo de nuevo.");
      setSubmitting(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          document_type: documentType,
          document_number: normalizedDocument,
          phone: phone.trim(),
        },
      },
    });

    if (error) {
      setErrorMessage(error.message.toLowerCase().includes("already registered")
        ? "Ya existe una cuenta con ese correo. Inicia sesión o usa otro correo."
        : "No se pudo crear la cuenta. Revisa los datos e inténtalo de nuevo.");
    } else if (data.session) {
      setNotice("Cuenta creada. Tu perfil está listo para reservar.");
      setPassword("");
    } else {
      setNotice("Cuenta creada. Revisa tu correo para confirmar la dirección e iniciar sesión.");
      setMode("login");
      setPassword("");
    }

    setSubmitting(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setErrorMessage("No se pudo cerrar la sesión. Intenta de nuevo.");
  }

  async function completeProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !session) return;
    setSubmitting(true);
    setErrorMessage("");
    const profileData: PatientProfile = {
      full_name: fullName.trim(),
      document_type: documentType,
      document_number: normalizeDocument(documentNumber),
      phone: phone.trim(),
    };
    const profilesTable = supabase.from("profiles") as unknown as {
      insert(values: PatientProfile & { user_id: string; role: "patient" }): PromiseLike<{
        error: { code?: string } | null;
      }>;
    };
    const { error } = await profilesTable.insert({
      user_id: session.user.id,
      ...profileData,
      role: "patient",
    });
    if (error) {
      setErrorMessage(error.code === "23505"
        ? "Ese documento ya está asociado a otro perfil. Verifica los datos con recepción."
        : "No se pudo guardar el perfil. Intenta de nuevo.");
    } else {
      setProfile(profileData);
      setNotice("Perfil completado. Ya puedes usar tu documento para solicitar atención.");
    }
    setSubmitting(false);
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setErrorMessage("");
    setNotice("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ fullName, documentType, documentNumber, phone }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "No se pudo actualizar el perfil.");
      setProfile({ ...result.profile, role: "patient" });
      setIsEditingProfile(false);
      setNotice("Perfil actualizado. Tus próximas reservas usarán estos datos.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo actualizar el perfil.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!supabase) {
    return (
      <main className="mx-auto max-w-xl py-10" role="alert">
        <h1 className="text-3xl font-black text-[#172521]">Configuración pendiente</h1>
        <p className="mt-3 text-[#52635d]">Revisa las variables públicas de Supabase en .env.local y reinicia el servidor.</p>
      </main>
    );
  }

  if (loadingSession) {
    return <p className="py-10 text-center text-[#52635d]" role="status">Verificando cuenta...</p>;
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-7 py-6 sm:py-10">
      <Link href="/" className="min-h-11 w-fit rounded-lg px-2 py-2 font-bold text-[#174e43]">← Volver a AgendIA</Link>
      <header>
        <p className="text-sm font-bold uppercase text-[#a63d2b]">AgendIA · Pacientes</p>
        <h1 className="mt-2 text-3xl font-black text-[#172521]">{session ? "Tu cuenta" : "Tu perfil de atención"}</h1>
      </header>

      {session ? (
        <section className="flex flex-col gap-5 rounded-2xl border border-[#d6dfd8] bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-xl font-bold text-[#172521]">Sesión iniciada</h2>
            <p className="mt-1 text-[#52635d]">{session.user.email}</p>
          </div>
          {profile?.role === "admin" ? (
            <div className="rounded-2xl border border-[#d6dfd8] bg-[#f7f9f5] p-5">
              <p className="text-sm font-bold uppercase text-[#a63d2b]">Cuenta administrativa</p>
              <p className="mt-2 text-[#52635d]">Esta cuenta gestiona el panel y no requiere un perfil de paciente.</p>
              <Link className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-[#174e43] px-5 font-bold text-white" href="/admin">Ir al panel administrativo</Link>
            </div>
          ) : profile ? (
            isEditingProfile ? (
              <form className="flex flex-col gap-4 rounded-xl bg-[#f7f9f5] p-4" onSubmit={saveProfile}>
                <p className="font-bold text-[#174e43]">Editar datos de tu perfil</p>
                <label className="flex flex-col gap-2">
                  <span className="font-bold text-[#172521]">Nombre completo</span>
                  <input autoComplete="name" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base" maxLength={120} minLength={2} onChange={(event) => setFullName(event.target.value)} required value={fullName} />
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
                    <input autoComplete="off" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base" maxLength={20} minLength={4} onChange={(event) => setDocumentNumber(event.target.value)} required value={documentNumber} />
                  </label>
                </div>
                <label className="flex flex-col gap-2">
                  <span className="font-bold text-[#172521]">Teléfono</span>
                  <input autoComplete="tel" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base" maxLength={24} minLength={7} onChange={(event) => setPhone(event.target.value)} pattern="[+0-9() -]{7,24}" required type="tel" value={phone} />
                </label>
                {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-red-900" role="alert">{errorMessage}</p>}
                <div className="flex flex-wrap gap-3">
                  <button className="min-h-12 rounded-xl bg-[#174e43] px-5 font-bold text-white disabled:opacity-60" disabled={submitting} type="submit">{submitting ? "Guardando..." : "Guardar cambios"}</button>
                  <button className="min-h-12 rounded-xl border-2 border-[#b8c5bb] px-5 font-bold text-[#172521]" disabled={submitting} onClick={() => {
                    setFullName(profile.full_name);
                    setDocumentType(profile.document_type);
                    setDocumentNumber(profile.document_number);
                    setPhone(profile.phone);
                    setErrorMessage("");
                    setIsEditingProfile(false);
                  }} type="button">Cancelar</button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-[#d6dfd8] bg-[#f7f9f5] p-5">
                <dl className="grid gap-4 text-base sm:grid-cols-2">
                  <div><dt className="text-sm font-bold text-[#52635d]">Nombre</dt><dd className="mt-1 font-semibold text-[#172521]">{profile.full_name}</dd></div>
                  <div><dt className="text-sm font-bold text-[#52635d]">Documento</dt><dd className="mt-1 font-semibold text-[#172521]">{profile.document_type} · {profile.document_number}</dd></div>
                  <div><dt className="text-sm font-bold text-[#52635d]">Teléfono</dt><dd className="mt-1 font-semibold text-[#172521]">{profile.phone}</dd></div>
                </dl>
                <button className="mt-5 min-h-11 rounded-lg border-2 border-[#174e43] px-4 font-bold text-[#174e43] hover:bg-white" onClick={() => {
                  setNotice("");
                  setIsEditingProfile(true);
                }} type="button">Editar perfil</button>
              </div>
            )
          ) : (
            <form className="flex flex-col gap-4 rounded-xl bg-[#f7f9f5] p-4" onSubmit={completeProfile}>
              <p className="text-[#43544d]">Completa estos datos para asociar tus reservas a tu cuenta.</p>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Nombre completo</span>
                <input autoComplete="name" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base" maxLength={120} minLength={2} onChange={(event) => setFullName(event.target.value)} required value={fullName} />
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
                  <input autoComplete="off" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base" maxLength={20} minLength={4} onChange={(event) => setDocumentNumber(event.target.value)} required value={documentNumber} />
                </label>
              </div>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Teléfono</span>
                <input autoComplete="tel" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base" maxLength={24} minLength={7} onChange={(event) => setPhone(event.target.value)} pattern="[+0-9() -]{7,24}" required type="tel" value={phone} />
              </label>
              {errorMessage && <p className="text-red-800" role="alert">{errorMessage}</p>}
              {notice && <p className="text-emerald-900" role="status">{notice}</p>}
              <button className="min-h-12 rounded-xl bg-[#174e43] px-4 font-bold text-white disabled:opacity-60" disabled={submitting} type="submit">
                {submitting ? "Guardando perfil..." : "Guardar perfil"}
              </button>
            </form>
          )}
          {errorMessage && <p className="text-red-800" role="alert">{errorMessage}</p>}
          <div className="flex flex-wrap gap-3">
            <Link href="/agendar" className="grid min-h-12 place-items-center rounded-xl bg-[#174e43] px-5 font-bold text-white">Agendar cita</Link>
            <Link href="/turnos" className="grid min-h-12 place-items-center rounded-xl border-2 border-[#174e43] px-5 font-bold text-[#174e43]">Pedir turno</Link>
            <button onClick={signOut} type="button" className="min-h-12 rounded-xl px-4 font-bold text-[#52635d] underline">Cerrar sesión</button>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-[#d6dfd8] bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-[#edf2ed] p-1" role="group" aria-label="Tipo de acceso">
            <button
              aria-pressed={mode === "login"}
              className={`min-h-12 rounded-lg px-3 font-bold ${mode === "login" ? "bg-white text-[#174e43] shadow-sm" : "text-[#52635d]"}`}
              onClick={() => { setMode("login"); setErrorMessage(""); setNotice(""); }}
              type="button"
            >Iniciar sesión</button>
            <button
              aria-pressed={mode === "register"}
              className={`min-h-12 rounded-lg px-3 font-bold ${mode === "register" ? "bg-white text-[#174e43] shadow-sm" : "text-[#52635d]"}`}
              onClick={() => { setMode("register"); setErrorMessage(""); setNotice(""); }}
              type="button"
            >Crear cuenta</button>
          </div>

          <form className="flex flex-col gap-4" onSubmit={submit}>
            {mode === "register" && <>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Nombre completo</span>
                <input autoComplete="name" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" maxLength={120} minLength={2} onChange={(event) => setFullName(event.target.value)} required value={fullName} />
              </label>
              <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3">
                <label className="flex flex-col gap-2">
                  <span className="font-bold text-[#172521]">Tipo de documento</span>
                  <select className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-2 text-base" onChange={(event) => setDocumentType(event.target.value)} value={documentType}>
                    <option value="CC">Cédula</option>
                    <option value="CE">Cédula extranjería</option>
                    <option value="TI">Tarjeta identidad</option>
                    <option value="PA">Pasaporte</option>
                    <option value="PPT">PPT</option>
                  </select>
                </label>
                <label className="flex flex-col gap-2">
                  <span className="font-bold text-[#172521]">Número de documento</span>
                  <input autoComplete="off" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" maxLength={20} minLength={4} onChange={(event) => setDocumentNumber(event.target.value)} required value={documentNumber} />
                </label>
              </div>
              <label className="flex flex-col gap-2">
                <span className="font-bold text-[#172521]">Teléfono</span>
                <input autoComplete="tel" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" maxLength={24} minLength={7} onChange={(event) => setPhone(event.target.value)} pattern="[+0-9() -]{7,24}" required type="tel" value={phone} />
              </label>
            </>}
            <label className="flex flex-col gap-2">
              <span className="font-bold text-[#172521]">Correo electrónico</span>
              <input autoComplete="email" className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
            </label>
            <label className="flex flex-col gap-2">
              <span className="font-bold text-[#172521]">Contraseña</span>
              <input autoComplete={mode === "login" ? "current-password" : "new-password"} className="min-h-12 rounded-lg border-2 border-[#b8c5bb] px-3 text-base" minLength={8} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
              {mode === "register" && <span className="text-sm text-[#52635d]">Usa al menos 8 caracteres.</span>}
            </label>
            {errorMessage && <p className="rounded-lg bg-red-50 p-3 font-medium text-red-900" role="alert">{errorMessage}</p>}
            {notice && <p className="rounded-lg bg-emerald-50 p-3 font-medium text-emerald-900" role="status">{notice}</p>}
            <button className="min-h-14 rounded-xl bg-[#174e43] px-5 text-lg font-bold text-white hover:bg-[#103d34] disabled:opacity-60" disabled={submitting} type="submit">
              {submitting ? "Procesando..." : mode === "login" ? "Iniciar sesión" : "Crear cuenta"}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
