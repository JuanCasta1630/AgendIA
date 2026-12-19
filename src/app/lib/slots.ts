import type { BookedAppointment } from "../types/database";

export const AVAILABLE_SLOT_TIMES = [
	"09:00",
	"09:30",
	"10:00",
	"11:00",
	"14:00",
	"15:30",
];

const APPOINTMENT_TIME_ZONE = "America/Bogota";

export function isValidDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return false;
	}

	const date = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function toMinutes(value: string): number | null {
	const match = /^(\d{2}):(\d{2})/.exec(value);
	let hours: number;
	let minutes: number;
	if (match) {
		hours = Number(match[1]);
		minutes = Number(match[2]);
	} else {
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) {
			return null;
		}
		const parts = new Intl.DateTimeFormat("en-US", {
			timeZone: APPOINTMENT_TIME_ZONE,
			hour: "2-digit",
			minute: "2-digit",
			hourCycle: "h23",
		}).formatToParts(date);
		hours = Number(parts.find((part) => part.type === "hour")?.value);
		minutes = Number(parts.find((part) => part.type === "minute")?.value);
	}

	if (hours > 23 || minutes > 59) {
		return null;
	}

	return hours * 60 + minutes;
}

export function hasTimeConflict(
	startTime: string,
	durationMinutes: number,
	appointments: BookedAppointment[],
): boolean {
	const start = toMinutes(startTime);
	if (start === null) {
		return true;
	}

	const end = start + durationMinutes;
	return appointments.some((appointment) => {
		const bookedStart = toMinutes(appointment.start_time);
		const bookedEnd = toMinutes(appointment.end_time);
		if (bookedStart === null || bookedEnd === null) {
			return true;
		}

		return start < bookedEnd && bookedStart < end;
	});
}

export function getDateBounds(date: string) {
	const nextDay = new Date(`${date}T00:00:00.000Z`);
	nextDay.setUTCDate(nextDay.getUTCDate() + 1);
	const nextDate = nextDay.toISOString().slice(0, 10);

	return {
		start: new Date(`${date}T00:00:00-05:00`).toISOString(),
		end: new Date(`${nextDate}T00:00:00-05:00`).toISOString(),
	};
}

export function toAppointmentTimestamp(date: string, time: string): string {
	return new Date(`${date}T${time}:00-05:00`).toISOString();
}

export function getAvailableSlotTimes(
	durationMinutes: number,
	appointments: BookedAppointment[],
): string[] {
	return AVAILABLE_SLOT_TIMES.filter(
		(time) => !hasTimeConflict(time, durationMinutes, appointments),
	);
}
