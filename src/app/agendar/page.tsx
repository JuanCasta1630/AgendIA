import Link from "next/link";
import BookingFlow from "@/components/BookingFlow";

export default function AgendarPage() {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/" className="text-base font-medium text-slate-600 hover:text-slate-900">
        ← Volver al inicio
      </Link>
      <BookingFlow />
    </div>
  );
}
