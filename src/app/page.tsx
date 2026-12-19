import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-8 pt-6">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Agenda tu cita
        </h1>
        <p className="mt-2 text-lg text-slate-600">
          Elige cómo prefieres reservar tu turno.
        </p>
      </header>

      <div className="flex flex-col gap-4">
        <Link
          href="/agendar"
          className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl bg-slate-900 px-6 py-4 text-center text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
        >
          <span className="text-xl font-semibold">Agendar aquí en la web</span>
          <span className="text-sm text-slate-300">
            Rápido, sin descargas ni contraseñas
          </span>
        </Link>

        <a
          href="https://wa.me/573000000000?text=Hola,%20quiero%20agendar%20una%20cita"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[72px] flex-col items-center justify-center rounded-2xl bg-emerald-600 px-6 py-4 text-center text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
        >
          <span className="text-xl font-semibold">Pedir cita por WhatsApp</span>
          <span className="text-sm text-emerald-100">
            Nuestro asistente te guía por mensaje
          </span>
        </a>
      </div>

      <footer className="mt-8 border-t border-slate-200 pt-6 text-center">
        <Link
          href="/recepcion"
          className="text-sm font-medium text-slate-500 underline underline-offset-4 hover:text-slate-800"
        >
          Acceso personal de recepción
        </Link>
      </footer>
    </div>
  );
}
