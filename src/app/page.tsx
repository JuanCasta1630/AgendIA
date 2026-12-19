import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 py-8 sm:py-12">
      <header className="space-y-8">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-[#174e43] text-xl font-black text-white">
            A
          </span>
          <div>
            <p className="text-2xl font-extrabold leading-none tracking-normal text-[#172521]">AgendIA</p>
            <p className="mt-1 text-xs font-semibold uppercase text-[#52635d]">Citas con claridad</p>
          </div>
        </div>
        <div className="max-w-2xl">
          <p className="mb-3 text-sm font-bold uppercase text-[#a63d2b]">Bienvenido</p>
          <h1 className="text-4xl font-black leading-tight text-[#172521] sm:text-5xl">
            Tu atención, a un paso.
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-8 text-[#52635d]">
            Elige si necesitas una cita programada o un turno para atención por llegada.
          </p>
        </div>
      </header>

      <nav aria-label="Opciones principales" className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/agendar"
          className="group flex min-h-48 flex-col justify-between rounded-2xl bg-[#174e43] p-6 text-white shadow-lg shadow-[#174e43]/10 transition hover:-translate-y-1 hover:bg-[#103d34] active:translate-y-0 sm:p-7"
        >
          <span className="flex size-11 items-center justify-center rounded-full border border-white/35 text-2xl" aria-hidden="true">+</span>
          <span>
            <span className="block text-2xl font-bold">Agendar Cita</span>
            <span className="mt-2 block text-base leading-6 text-white/85">Elige servicio, fecha y hora.</span>
          </span>
          <span className="flex items-center justify-between border-t border-white/25 pt-4 text-sm font-bold">
            Continuar <span aria-hidden="true" className="text-xl transition-transform group-hover:translate-x-1">→</span>
          </span>
        </Link>

        <Link
          href="/turnos"
          className="group flex min-h-48 flex-col justify-between rounded-2xl border-2 border-[#d78a3e] bg-[#fff7e9] p-6 text-[#172521] shadow-lg shadow-[#d78a3e]/5 transition hover:-translate-y-1 hover:bg-white active:translate-y-0 sm:p-7"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-[#8b5312] text-xl font-black text-white" aria-hidden="true">T</span>
          <span>
            <span className="block text-2xl font-bold">Solicitar Turno</span>
            <span className="mt-2 block text-base leading-6 text-[#52635d]">Recibe un número para atención por llegada.</span>
          </span>
          <span className="flex items-center justify-between border-t border-[#e7d8bd] pt-4 text-sm font-bold text-[#68400f]">
            Turno para hoy <span aria-hidden="true" className="text-xl transition-transform group-hover:translate-x-1">→</span>
          </span>
        </Link>

      </nav>

      <footer className="flex flex-col gap-3 border-t border-[#d8dfd8] pt-5 text-sm text-[#52635d] sm:flex-row sm:items-center sm:justify-between">
        <span>Atención organizada, sin complicaciones.</span>
        <Link className="min-h-11 w-fit rounded-lg px-2 py-2 font-bold text-[#174e43] underline underline-offset-4" href="/cuenta">
          Iniciar sesión o crear cuenta
        </Link>
      </footer>
    </div>
  );
}
