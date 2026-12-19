import Link from "next/link";
import BookingFlow from "../components/BookingFlow";

type AgendarPageProps = {
  searchParams: Promise<{
    serviceId?: string | string[];
    date?: string | string[];
    time?: string | string[];
  }>;
};

export default async function AgendarPage({ searchParams }: AgendarPageProps) {
  const params = await searchParams;
  const initialServiceId = typeof params.serviceId === "string" ? params.serviceId : undefined;
  const initialDate = typeof params.date === "string" ? params.date : undefined;
  const initialTime = typeof params.time === "string" ? params.time : undefined;

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-7 py-5 sm:py-8">
      <Link href="/" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg px-2 text-base font-semibold text-[#174e43] hover:bg-white/70">
        ← Volver al inicio
      </Link>
      <header className="max-w-2xl">
        <p className="mb-2 text-sm font-bold uppercase text-[#a63d2b]">AgendIA · Reserva</p>
        <h1 className="text-3xl font-black leading-tight text-[#172521] sm:text-4xl">Agenda tu cita</h1>
        <p className="mt-3 text-lg leading-7 text-[#52635d]">Sigue los pasos para elegir un servicio y reservar el horario que te convenga.</p>
      </header>
      <BookingFlow
        initialDate={initialDate}
        initialServiceId={initialServiceId}
        initialTime={initialTime}
      />
    </main>
  );
}
