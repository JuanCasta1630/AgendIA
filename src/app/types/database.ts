export type Service = {
	id: string;
	name: string;
	duration_minutes: number;
	is_active: boolean;
};

export type AppointmentStatus = "pending" | "confirmed" | "cancelled" | "completed" | "no_show";

export type AppointmentChannel = "web" | "whatsapp" | "walk_in";

export type BookedAppointment = {
	start_time: string;
	end_time: string;
};
