import { NextResponse } from "next/server";
import { searchMedicationAvailability } from "../../../lib/medication-inventory";
import { getRateLimitRetryAfter } from "../../../lib/rate-limit";

export async function GET(request: Request) {
	const retryAfter = getRateLimitRetryAfter(request, "medication-inventory", 30, 60_000);
	if (retryAfter !== null) {
		return NextResponse.json(
			{ error: "Has realizado varias consultas. Espera un minuto e inténtalo de nuevo." },
			{ status: 429, headers: { "Retry-After": String(retryAfter) } },
		);
	}

	const query = new URL(request.url).searchParams.get("query")?.trim() ?? "";
	if (query.length < 2 || query.length > 100) {
		return NextResponse.json(
			{ error: "Escribe el nombre del medicamento (entre 2 y 100 caracteres)." },
			{ status: 400 },
		);
	}

	if (
		!process.env.SUPABASE_SERVICE_ROLE_KEY ||
		!(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)
	) {
		return NextResponse.json(
			{ error: "El inventario no está configurado en el servidor." },
			{ status: 503 },
		);
	}

	try {
		const medications = await searchMedicationAvailability(query);
		return NextResponse.json(
			{ medications },
			{ headers: { "Cache-Control": "no-store" } },
		);
	} catch (error) {
		console.error(
			"Unable to search medication inventory",
			error instanceof Error ? error.message : "Unknown error",
		);
		return NextResponse.json(
			{ error: "No se pudo consultar el inventario. Inténtalo de nuevo más tarde." },
			{ status: 500 },
		);
	}
}
