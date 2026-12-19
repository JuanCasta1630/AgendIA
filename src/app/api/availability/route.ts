import { NextResponse } from "next/server";
import { getAvailableSlotTimes, getDateBounds, isValidDate } from "../../lib/slots";
import { getSupabaseAdminClient } from "../../lib/supabase";
import type { BookedAppointment } from "../../types/database";

export async function GET(request: Request) {
	const searchParams = new URL(request.url).searchParams;
	const date = searchParams.get("date") ?? "";
	const serviceId = searchParams.get("serviceId") ?? "";

	if (!isValidDate(date) || !serviceId) {
		return NextResponse.json(
			{ error: "Indica una fecha válida y un servicio." },
			{ status: 400 },
		);
	}

	try {
		const supabase = getSupabaseAdminClient();
		const { data: service, error: serviceError } = await supabase
			.from("services")
			.select("id, duration_minutes")
			.eq("id", serviceId)
			.eq("is_active", true)
			.maybeSingle();

		if (serviceError) {
			console.error("Unable to load service for availability", serviceError);
			return NextResponse.json({ error: "No se pudo consultar la disponibilidad." }, { status: 500 });
		}
		if (!service) {
			return NextResponse.json({ error: "El servicio no existe o no está activo." }, { status: 404 });
		}

		const dateBounds = getDateBounds(date);
		const { data: appointments, error } = await supabase
			.from("appointments")
			.select("start_time, end_time")
			.gte("start_time", dateBounds.start)
			.lt("start_time", dateBounds.end)
			.in("status", ["pending", "confirmed"]);

		if (error) {
			console.error("Unable to load booked appointments", error);
			return NextResponse.json({ error: "No se pudo consultar la disponibilidad." }, { status: 500 });
		}

		return NextResponse.json({
			date,
			serviceId,
			slots: getAvailableSlotTimes(
				service.duration_minutes,
				(appointments ?? []) as BookedAppointment[],
			),
		});
	} catch (error) {
		console.error("Supabase is not configured", error);
		return NextResponse.json({ error: "El servidor no está configurado con Supabase." }, { status: 503 });
	}
}
