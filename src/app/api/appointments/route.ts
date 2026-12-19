import { NextResponse } from "next/server";
import {
	AVAILABLE_SLOT_TIMES,
	getDateBounds,
	hasTimeConflict,
	isValidDate,
	toAppointmentTimestamp,
} from "../../lib/slots";
import { getSupabaseAdminClient } from "../../lib/supabase";
import type { BookedAppointment } from "../../types/database";

type AppointmentRequest = {
	serviceId: string;
	date: string;
	time: string;
	fullName?: string;
	documentType?: string;
	documentNumber?: string;
	phone?: string;
	channel?: "web" | "walk_in";
};

function isAppointmentRequest(value: unknown): value is AppointmentRequest {
	if (!value || typeof value !== "object") {
		return false;
	}

	const body = value as Record<string, unknown>;
	return (
		typeof body.serviceId === "string" &&
		typeof body.date === "string" &&
		typeof body.time === "string" &&
		(body.fullName === undefined || typeof body.fullName === "string") &&
		(body.documentType === undefined || typeof body.documentType === "string") &&
		(body.documentNumber === undefined || typeof body.documentNumber === "string") &&
		(body.phone === undefined || typeof body.phone === "string") &&
		(body.channel === undefined || body.channel === "web" || body.channel === "walk_in")
	);
}

function normalizeDocument(value: string) {
	return value.trim().replace(/[.\s-]/g, "").toUpperCase();
}

export async function POST(request: Request) {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "El cuerpo debe ser JSON válido." }, { status: 400 });
	}

	if (!isAppointmentRequest(body)) {
		return NextResponse.json({ error: "Faltan datos para crear la cita." }, { status: 400 });
	}

	if (
		!body.serviceId ||
		!isValidDate(body.date) ||
		!AVAILABLE_SLOT_TIMES.includes(body.time)
	) {
		return NextResponse.json({ error: "Revisa el servicio, fecha, horario y datos de contacto." }, { status: 400 });
	}

	try {
		const supabase = getSupabaseAdminClient();
		const channel = body.channel ?? "web";
		const authorization = request.headers.get("authorization");
		const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
		let authenticatedUser: { id: string } | null = null;
		let profile: { full_name: string; document_type: string; document_number: string; phone: string; role: string } | null = null;

		if (accessToken) {
			const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
			if (authError || !user) {
				return NextResponse.json({ error: "Tu sesión no es válida. Inicia sesión de nuevo." }, { status: 401 });
			}
			authenticatedUser = user;
			const { data, error } = await supabase
				.from("profiles")
				.select("full_name, document_type, document_number, phone, role")
				.eq("user_id", user.id)
				.maybeSingle();
			if (error) {
				console.error("Unable to load patient profile", error);
				return NextResponse.json({ error: "No se pudo validar el perfil." }, { status: 500 });
			}
			profile = data;
		}

		let fullName: string;
		let documentType: string;
		let documentNumber: string;
		let phone: string;
		let customerUserId: string | null = null;

		if (channel === "walk_in") {
			if (!authenticatedUser) {
				return NextResponse.json({ error: "Inicia sesión como personal de recepción para registrar una cita presencial." }, { status: 401 });
			}
			if (profile?.role !== "admin") {
				return NextResponse.json({ error: "Tu cuenta no tiene permisos administrativos." }, { status: 403 });
			}
			fullName = body.fullName?.trim() ?? "";
			documentType = body.documentType ?? "CC";
			documentNumber = normalizeDocument(body.documentNumber ?? "");
			phone = body.phone?.trim().replace(/[\s()-]/g, "") ?? "";
		} else if (authenticatedUser) {
			if (!profile || profile.role !== "patient") {
				return NextResponse.json({ error: "Tu cuenta no tiene un perfil de paciente completo." }, { status: 403 });
			}
			if (normalizeDocument(body.documentNumber ?? "") !== profile.document_number) {
				return NextResponse.json({ error: "El documento no coincide con tu perfil." }, { status: 400 });
			}
			({ full_name: fullName, document_type: documentType, document_number: documentNumber, phone } = profile);
			customerUserId = authenticatedUser.id;
		} else {
			fullName = body.fullName?.trim() ?? "";
			documentType = body.documentType ?? "CC";
			documentNumber = normalizeDocument(body.documentNumber ?? "");
			phone = body.phone?.trim().replace(/[\s()-]/g, "") ?? "";
		}

		if (
			fullName.length < 2 ||
			fullName.length > 120 ||
			!/^[A-Z0-9]{4,20}$/.test(documentNumber) ||
			!/^[+]?\d{7,15}$/.test(phone) ||
			!["CC", "CE", "TI", "PA", "PPT"].includes(documentType)
		) {
			return NextResponse.json({ error: "Revisa nombre, documento y teléfono." }, { status: 400 });
		}

		const { data: service, error: serviceError } = await supabase
			.from("services")
			.select("id, duration_minutes")
			.eq("id", body.serviceId)
			.eq("is_active", true)
			.maybeSingle();

		if (serviceError) {
			console.error("Unable to load service for appointment", serviceError);
			return NextResponse.json({ error: "No se pudo validar el servicio." }, { status: 500 });
		}
		if (!service) {
			return NextResponse.json({ error: "El servicio no existe o no está activo." }, { status: 404 });
		}

		const dateBounds = getDateBounds(body.date);
		const { data: appointments, error: appointmentsError } = await supabase
			.from("appointments")
			.select("start_time, end_time")
			.gte("start_time", dateBounds.start)
			.lt("start_time", dateBounds.end)
			.in("status", ["pending", "confirmed"]);

		if (appointmentsError) {
			console.error("Unable to check appointment conflicts", appointmentsError);
			return NextResponse.json({ error: "No se pudo validar el horario." }, { status: 500 });
		}

		if (
			hasTimeConflict(
				body.time,
				service.duration_minutes,
				(appointments ?? []) as BookedAppointment[],
			)
		) {
			return NextResponse.json({ error: "Ese horario acaba de ser ocupado. Elige otro." }, { status: 409 });
		}

		const existingCustomer = await supabase
			.from("customers")
			.select("id, auth_user_id")
			.eq("document_type", documentType)
			.eq("document_number", documentNumber)
			.maybeSingle();

		if (existingCustomer.error) {
			console.error("Unable to find customer", existingCustomer.error);
			return NextResponse.json({ error: "No se pudo validar el cliente." }, { status: 500 });
		}

		if (
			customerUserId &&
			existingCustomer.data?.auth_user_id &&
			existingCustomer.data.auth_user_id !== customerUserId
		) {
			return NextResponse.json({ error: "Este documento ya está asociado a otra cuenta." }, { status: 409 });
		}

		let customerId = existingCustomer.data?.id;
		if (customerId && customerUserId && !existingCustomer.data?.auth_user_id) {
			const { error } = await supabase
				.from("customers")
				.update({ auth_user_id: customerUserId })
				.eq("id", customerId);
			if (error) {
				console.error("Unable to link customer profile", error);
				return NextResponse.json({ error: "No se pudo asociar el perfil del paciente." }, { status: 500 });
			}
		}
		if (!customerId) {
			const { data: customer, error: customerError } = await supabase
				.from("customers")
				.insert({
					full_name: fullName,
					phone,
					document_type: documentType,
					document_number: documentNumber,
					auth_user_id: customerUserId,
				})
				.select("id")
				.single();

			if (customerError || !customer) {
				console.error("Unable to create customer", customerError);
				return NextResponse.json({ error: "No se pudo registrar el cliente." }, { status: 500 });
			}
			customerId = customer.id;
		}

		const startTime = toAppointmentTimestamp(body.date, body.time);
		const endTime = new Date(Date.parse(startTime) + service.duration_minutes * 60_000).toISOString();
		const { data: appointment, error } = await supabase
			.from("appointments")
			.insert({
				service_id: service.id,
				customer_id: customerId,
				start_time: startTime,
				end_time: endTime,
				channel,
				status: "pending",
			})
			.select("id, service_id, customer_id, start_time, end_time, status, channel")
			.single();

		if (error) {
			if (error.code === "23P01") {
				return NextResponse.json({ error: "Ese horario acaba de ser ocupado. Elige otro." }, { status: 409 });
			}
			console.error("Unable to create appointment", error);
			return NextResponse.json({ error: "No se pudo crear la cita." }, { status: 500 });
		}

		return NextResponse.json({ appointment }, { status: 201 });
	} catch (error) {
		console.error("Supabase is not configured", error);
		return NextResponse.json({ error: "El servidor no está configurado con Supabase." }, { status: 503 });
	}
}
