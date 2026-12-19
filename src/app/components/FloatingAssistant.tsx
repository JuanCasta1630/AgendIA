"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock3, MessageCircle, Search, Send, Sparkles, Ticket, X } from "lucide-react";

type Message = {
	id: string;
	role: "assistant" | "user";
	content: string;
};

type Service = {
	id: string;
	name: string;
	duration_minutes: number;
	category: string;
};

type Medication = {
	name: string;
	generic_name: string | null;
	presentation: string | null;
	available: boolean;
};

const INITIAL_MESSAGE: Message = {
	id: "welcome",
	role: "assistant",
	content: "¡Hola! Puedo ayudarte con citas, turnos por llegada y consultas de disponibilidad de medicamentos.",
};

function getTodayInBogota() {
	return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

export default function FloatingAssistant() {
	const [isOpen, setIsOpen] = useState(false);
	const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
	const [input, setInput] = useState("");
	const [isSending, setIsSending] = useState(false);
	const [showAvailability, setShowAvailability] = useState(false);
	const [showMedicationSearch, setShowMedicationSearch] = useState(false);
	const [services, setServices] = useState<Service[]>([]);
	const [medicationQuery, setMedicationQuery] = useState("");
	const [medications, setMedications] = useState<Medication[]>([]);
	const [serviceId, setServiceId] = useState("");
	const [date, setDate] = useState("");
	const [slots, setSlots] = useState<string[]>([]);
	const [selectedTime, setSelectedTime] = useState("");
	const [didSearchAvailability, setDidSearchAvailability] = useState(false);
	const [isLoadingServices, setIsLoadingServices] = useState(false);
	const [isLoadingSlots, setIsLoadingSlots] = useState(false);
	const [isLoadingMedications, setIsLoadingMedications] = useState(false);
	const [didSearchMedications, setDidSearchMedications] = useState(false);
	const [availabilityError, setAvailabilityError] = useState("");
	const [servicesError, setServicesError] = useState("");
	const [chatError, setChatError] = useState("");
	const [medicationError, setMedicationError] = useState("");
	const toggleButtonRef = useRef<HTMLButtonElement>(null);
	const closeButtonRef = useRef<HTMLButtonElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const conversationRef = useRef<HTMLDivElement>(null);
	const availabilityRequestRef = useRef<AbortController | null>(null);
	const wasOpenRef = useRef(false);

	useEffect(() => () => availabilityRequestRef.current?.abort(), []);

	useEffect(() => {
		if (isOpen) {
			closeButtonRef.current?.focus();
		} else if (wasOpenRef.current) {
			toggleButtonRef.current?.focus();
		}
		wasOpenRef.current = isOpen;
	}, [isOpen]);

	useEffect(() => {
		conversationRef.current?.scrollTo({
			top: conversationRef.current.scrollHeight,
			behavior: "smooth",
		});
	}, [messages, isSending]);

	useEffect(() => {
		if (!isOpen) return;

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setIsOpen(false);
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [isOpen]);

	async function sendMessage(message: string) {
		const trimmedMessage = message.trim();
		if (!trimmedMessage || isSending) return;

		setMessages((current) => [
			...current,
			{ id: `${Date.now()}-user`, role: "user", content: trimmedMessage },
		]);
		setInput("");
		setChatError("");
		setIsSending(true);

		try {
			const response = await fetch("/api/assistant", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ message: trimmedMessage }),
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(result.error ?? "No se pudo enviar el mensaje.");
			}
			if (typeof result.reply !== "string" || !result.reply.trim()) {
				throw new Error("El asistente no devolvió una respuesta. Inténtalo de nuevo.");
			}

			setMessages((current) => [
				...current,
				{ id: `${Date.now()}-assistant`, role: "assistant", content: result.reply },
			]);
		} catch (error) {
			setChatError(error instanceof Error ? error.message : "No se pudo conectar con el asistente.");
		} finally {
			setIsSending(false);
		}
	}

	async function openAvailabilityHelper() {
		setShowMedicationSearch(false);
		setShowAvailability(true);
		if (services.length || isLoadingServices) return;

		setIsLoadingServices(true);
		setServicesError("");
		try {
			const response = await fetch("/api/services");
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(result.error ?? "No se pudieron cargar los servicios.");
			}
			if (!Array.isArray(result.services)) {
				throw new Error("La respuesta de servicios no es válida.");
			}
			setServices(result.services);
		} catch (error) {
			setServicesError(error instanceof Error ? error.message : "No se pudieron cargar los servicios.");
		} finally {
			setIsLoadingServices(false);
		}
	}

	function openMedicationHelper() {
		setShowAvailability(false);
		setShowMedicationSearch(true);
		setMedicationError("");
	}

	async function searchMedications(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const query = medicationQuery.trim();
		if (query.length < 2 || isLoadingMedications) return;

		setIsLoadingMedications(true);
		setMedicationError("");
		setDidSearchMedications(false);
		setMedications([]);
		try {
			const params = new URLSearchParams({ query });
			const response = await fetch(`/api/medications/availability?${params}`, { cache: "no-store" });
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(result.error ?? "No se pudo consultar el inventario.");
			}
			if (!Array.isArray(result.medications)) {
				throw new Error("La respuesta del inventario no es válida.");
			}
			setMedications(result.medications);
			setDidSearchMedications(true);
		} catch (error) {
			setMedicationError(error instanceof Error ? error.message : "No se pudo consultar el inventario.");
		} finally {
			setIsLoadingMedications(false);
		}
	}

	async function searchAvailability(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!serviceId || !date || isLoadingSlots) return;

		availabilityRequestRef.current?.abort();
		const controller = new AbortController();
		availabilityRequestRef.current = controller;
		setIsLoadingSlots(true);
		setAvailabilityError("");
		setDidSearchAvailability(false);
		setSlots([]);
		setSelectedTime("");
		try {
			const params = new URLSearchParams({ serviceId, date });
			const response = await fetch(`/api/availability?${params}`, {
				cache: "no-store",
				signal: controller.signal,
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				throw new Error(result.error ?? "No se pudo consultar la disponibilidad.");
			}
			if (!Array.isArray(result.slots)) {
				throw new Error("La respuesta de disponibilidad no es válida.");
			}
			setSlots(result.slots);
			setDidSearchAvailability(true);
		} catch (error) {
			if (!controller.signal.aborted) {
				setAvailabilityError(error instanceof Error ? error.message : "No se pudo consultar la disponibilidad.");
			}
		} finally {
			if (availabilityRequestRef.current === controller) {
				availabilityRequestRef.current = null;
				setIsLoadingSlots(false);
			}
		}
	}

	const selectedService = services.find((service) => service.id === serviceId);
	const bookingHref = selectedTime
		? `/agendar?${new URLSearchParams({ serviceId, date, time: selectedTime })}`
		: "/agendar";

	return (
		<>
			{isOpen && (
				<section
					aria-label="Asistente virtual AgendIA"
					className="fixed inset-0 z-[60] flex h-dvh flex-col overflow-hidden border border-[#d6dfd8] bg-white shadow-2xl shadow-[#172521]/20 sm:inset-x-auto sm:top-auto sm:right-6 sm:bottom-0 sm:h-[min(42rem,100dvh)] sm:w-[min(25rem,calc(100vw-3rem))] sm:rounded-2xl"
					id="assistant-panel"
				>
					<header className="flex items-center justify-between gap-3 bg-[#174e43] px-4 py-2 text-white">
						<div className="flex min-w-0 items-center gap-3">
							<span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15">
								<Sparkles aria-hidden="true" size={20} />
							</span>
							<h2 className="text-lg font-bold">Asistente AgendIA</h2>
						</div>
						<button
							aria-label="Cerrar asistente"
							className="grid size-12 shrink-0 place-items-center rounded-xl hover:bg-white/15 focus-visible:outline-white"
							onClick={() => setIsOpen(false)}
							ref={closeButtonRef}
							type="button"
						>
							<X aria-hidden="true" size={24} />
						</button>
					</header>

					<div className="border-b border-[#e2e8e2] bg-[#f7faf7] px-4 py-2">
						<p className="text-base leading-5 text-[#43544d]">
							Gemini procesa el chat; AgendIA no lo guarda. No envíes datos personales o médicos.
						</p>
					</div>

					<div
						aria-live="polite"
						className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
						ref={conversationRef}
					>
						{messages.map((message) => (
							<div
								className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
								key={message.id}
							>
								<p
									className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-base leading-6 ${
										message.role === "user"
											? "rounded-br-md bg-[#174e43] text-white"
											: "rounded-bl-md bg-[#f1f5f0] text-[#172521]"
									}`}
								>
									{message.content}
								</p>
							</div>
						))}
						{isSending && (
							<p className="rounded-2xl rounded-bl-md bg-[#f1f5f0] px-4 py-3 text-base text-[#52635d]" role="status">
								El asistente está respondiendo...
							</p>
						)}
					</div>

					<div className="max-h-[42%] shrink-0 space-y-2 overflow-y-auto border-t border-[#e2e8e2] p-3">
						{chatError && (
							<p className="rounded-lg bg-red-50 p-3 text-base leading-6 text-red-900" role="alert">
								{chatError}
							</p>
						)}

						{showAvailability && (
							<section aria-label="Consultar horarios" className="space-y-3 rounded-xl border border-[#d6dfd8] bg-[#f8faf8] p-3">
								<div className="flex items-center justify-between gap-2">
									<h3 className="text-base font-bold text-[#172521]">Consultar horarios</h3>
									<button
										className="min-h-12 rounded-lg px-3 text-base font-semibold text-[#174e43] underline"
										onClick={() => setShowAvailability(false)}
										type="button"
									>
										Cerrar
									</button>
								</div>

								{isLoadingServices && <p className="text-base text-[#52635d]" role="status">Cargando servicios...</p>}
								{servicesError && <p className="text-base leading-6 text-red-900" role="alert">{servicesError}</p>}
								{!isLoadingServices && !servicesError && services.length === 0 && (
									<p className="text-base leading-6 text-[#52635d]">No hay servicios activos disponibles.</p>
								)}

								{services.length > 0 && (
									<form className="space-y-3" onSubmit={searchAvailability}>
										<label className="flex flex-col gap-2">
											<span className="text-base font-semibold text-[#172521]">Servicio</span>
											<select
												className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base text-[#172521]"
												onChange={(event) => {
													availabilityRequestRef.current?.abort();
													availabilityRequestRef.current = null;
													setIsLoadingSlots(false);
													setServiceId(event.target.value);
													setAvailabilityError("");
													setDidSearchAvailability(false);
													setSlots([]);
													setSelectedTime("");
												}}
												required
												value={serviceId}
											>
												<option value="">Selecciona un servicio</option>
												{services.map((service) => (
													<option key={service.id} value={service.id}>
														{service.name} · {service.duration_minutes} min
													</option>
												))}
											</select>
										</label>

										<label className="flex flex-col gap-2">
											<span className="text-base font-semibold text-[#172521]">Fecha</span>
											<input
												className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base text-[#172521]"
												min={getTodayInBogota()}
												onChange={(event) => {
													availabilityRequestRef.current?.abort();
													availabilityRequestRef.current = null;
													setIsLoadingSlots(false);
													setDate(event.target.value);
													setAvailabilityError("");
													setDidSearchAvailability(false);
													setSlots([]);
													setSelectedTime("");
												}}
												required
												type="date"
												value={date}
											/>
										</label>

										<button
											className="min-h-12 w-full rounded-lg bg-[#174e43] px-4 text-base font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
											disabled={isLoadingSlots || !serviceId || !date}
											type="submit"
										>
											{isLoadingSlots ? "Consultando..." : "Ver horarios disponibles"}
										</button>
									</form>
								)}

								{availabilityError && <p className="text-base leading-6 text-red-900" role="alert">{availabilityError}</p>}
								{slots.length > 0 && (
									<fieldset className="space-y-2">
										<legend className="text-base font-semibold text-[#172521]">Elige un horario</legend>
										<div className="grid grid-cols-2 gap-2">
											{slots.map((slot) => (
												<button
													aria-pressed={selectedTime === slot}
													className={`min-h-12 rounded-lg border-2 px-2 text-base font-bold ${
														selectedTime === slot
															? "border-[#174e43] bg-[#174e43] text-white"
															: "border-[#b8c5bb] bg-white text-[#172521] hover:border-[#174e43]"
													}`}
													key={slot}
													onClick={() => setSelectedTime(slot)}
													type="button"
												>
													{slot}
												</button>
											))}
										</div>
									</fieldset>
								)}
								{!isLoadingSlots && !availabilityError && serviceId && date && slots.length === 0 && (
									<p className="text-base leading-6 text-[#52635d]">
										{didSearchAvailability
											? "No hay horarios disponibles para esta fecha."
											: "Consulta los horarios para esta fecha."}
									</p>
								)}
								{selectedTime && selectedService && (
									<div className="space-y-2 rounded-lg bg-[#eaf2eb] p-3">
										<p className="flex items-start gap-2 text-base leading-6 text-[#172521]">
											<Clock3 aria-hidden="true" className="mt-1 shrink-0" size={18} />
											<span>{selectedService.name} · {date} · {selectedTime}</span>
										</p>
										<Link
											className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#174e43] px-4 text-center text-base font-bold text-white hover:bg-[#103d34]"
											href={bookingHref}
										>
											Completar datos y confirmar
										</Link>
									</div>
								)}
							</section>
						)}

						{showMedicationSearch && (
							<section aria-label="Consultar medicamentos" className="space-y-3 rounded-xl border border-[#d6dfd8] bg-[#f8faf8] p-3">
								<div className="flex items-center justify-between gap-2">
									<h3 className="text-base font-bold text-[#172521]">Consultar medicamentos</h3>
									<button
										className="min-h-12 rounded-lg px-3 text-base font-semibold text-[#174e43] underline"
										onClick={() => setShowMedicationSearch(false)}
										type="button"
									>
										Cerrar
									</button>
								</div>

								<form className="space-y-3" onSubmit={searchMedications}>
									<label className="flex flex-col gap-2">
										<span className="text-base font-semibold text-[#172521]">Nombre genérico o comercial</span>
										<input
											autoComplete="off"
											className="min-h-12 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base text-[#172521]"
											maxLength={100}
											minLength={2}
											onChange={(event) => {
												setMedicationQuery(event.target.value);
												setMedicationError("");
												setDidSearchMedications(false);
												setMedications([]);
											}}
											placeholder="Ej. acetaminofén"
											required
											value={medicationQuery}
										/>
									</label>
									<button
										className="min-h-12 w-full rounded-lg bg-[#174e43] px-4 text-base font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
										disabled={isLoadingMedications || medicationQuery.trim().length < 2}
										type="submit"
									>
										{isLoadingMedications ? "Consultando..." : "Consultar disponibilidad"}
									</button>
								</form>

								{medicationError && (
									<p className="text-base leading-6 text-red-900" role="alert">{medicationError}</p>
								)}
								{didSearchMedications && medications.length === 0 && !medicationError && (
									<p className="text-base leading-6 text-[#52635d]" role="status">
										No encontramos coincidencias. Intenta con el nombre genérico o comercial.
									</p>
								)}
								{medications.length > 0 && (
									<ul aria-live="polite" className="space-y-2">
										{medications.map((medication, index) => (
											<li
												className="rounded-lg border border-[#d6dfd8] bg-white p-3"
												key={`${medication.name}-${medication.presentation ?? "sin-presentacion"}-${index}`}
											>
												<p className="text-base font-semibold text-[#172521]">
													{medication.name}
													{medication.presentation ? ` · ${medication.presentation}` : ""}
												</p>
												<p className={`mt-1 text-base font-bold ${medication.available ? "text-emerald-800" : "text-[#8b3a2a]"}`}>
													{medication.available ? "Disponible" : "No disponible actualmente"}
												</p>
											</li>
										))}
									</ul>
								)}
							</section>
						)}

						<div className="flex flex-wrap gap-2">
							<Link
								className="inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base font-semibold text-[#174e43] hover:bg-[#f1f5f0]"
								href="/turnos"
							>
								<Ticket aria-hidden="true" size={18} />
								Solicitar turno
							</Link>
							<button
								className="inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base font-semibold text-[#174e43] hover:bg-[#f1f5f0]"
								onClick={() => void openAvailabilityHelper()}
								type="button"
							>
								<CalendarDays aria-hidden="true" size={18} />
								Consultar horarios
							</button>
							<button
								className="inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base font-semibold text-[#174e43] hover:bg-[#f1f5f0]"
								onClick={openMedicationHelper}
								type="button"
							>
								<Search aria-hidden="true" size={18} />
								Consultar medicamentos
							</button>
							<Link
								className="inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-[#b8c5bb] bg-white px-3 text-base font-semibold text-[#174e43] hover:bg-[#f1f5f0]"
								href="/agendar"
							>
								Agendar cita
							</Link>
						</div>

						<form
							className="flex items-center gap-2"
							onSubmit={(event) => {
								event.preventDefault();
								void sendMessage(input);
							}}
						>
							<label className="sr-only" htmlFor="assistant-message">Escribe una pregunta</label>
							<input
								className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-[#b8c5bb] bg-white px-4 text-base text-[#172521] placeholder:text-[#66736d]"
								disabled={isSending}
								maxLength={1000}
								onChange={(event) => setInput(event.target.value)}
								placeholder="Escribe una pregunta..."
								ref={inputRef}
								id="assistant-message"
								value={input}
							/>
							<button
								aria-label="Enviar mensaje"
								className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#174e43] text-white hover:bg-[#103d34] disabled:cursor-not-allowed disabled:opacity-60"
								disabled={isSending || !input.trim()}
								type="submit"
							>
								<Send aria-hidden="true" size={20} />
							</button>
						</form>
					</div>
				</section>
			)}

			<button
				aria-controls={isOpen ? "assistant-panel" : undefined}
				aria-expanded={isOpen}
				aria-label={isOpen ? "Cerrar asistente virtual" : "Abrir asistente virtual"}
				className={`fixed bottom-5 right-5 z-[60] grid size-14 place-items-center rounded-full bg-[#174e43] text-white shadow-xl shadow-[#174e43]/30 transition hover:bg-[#103d34] focus-visible:outline-offset-4 sm:bottom-6 sm:right-6 ${isOpen ? "hidden" : ""}`}
				onClick={() => setIsOpen((open) => !open)}
				ref={toggleButtonRef}
				type="button"
			>
				{isOpen ? <X aria-hidden="true" size={24} /> : <MessageCircle aria-hidden="true" size={28} />}
			</button>
		</>
	);
}
