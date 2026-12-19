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
            Elige cómo continuar. Puedes reservar una cita o gestionar la agenda del día.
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
          href="/recepcion"
          className="group flex min-h-48 flex-col justify-between rounded-2xl border-2 border-[#a63d2b] bg-[#fffaf4] p-6 text-[#172521] shadow-lg shadow-[#a63d2b]/5 transition hover:-translate-y-1 hover:bg-white active:translate-y-0 sm:p-7"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-[#a63d2b] text-xl text-white" aria-hidden="true">↗</span>
          <span>
            <span className="block text-2xl font-bold">Panel de Recepción</span>
            <span className="mt-2 block text-base leading-6 text-[#52635d]">Consulta y administra las citas.</span>
          </span>
          <span className="flex items-center justify-between border-t border-[#e6dcd1] pt-4 text-sm font-bold text-[#7d2c20]">
            Acceso de personal <span aria-hidden="true" className="text-xl transition-transform group-hover:translate-x-1">→</span>
          </span>
        </Link>
      </nav>

      <footer className="border-t border-[#d8dfd8] pt-5 text-sm text-[#52635d]">
        Atención organizada, sin complicaciones.
      </footer>
    </div>
  );
}
