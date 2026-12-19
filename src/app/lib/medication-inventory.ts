import "server-only";

import { getSupabaseAdminClient } from "./supabase";

export type MedicationAvailability = {
	name: string;
	generic_name: string | null;
	presentation: string | null;
	available: boolean;
};

export type MedicationInventoryQuestion = {
	query: string;
	explicitInventoryIntent: boolean;
};

function normalizeText(value: string) {
	return value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

export function extractMedicationInventoryQuestion(message: string): MedicationInventoryQuestion | null {
	const normalized = normalizeText(message);
	const explicitInventoryIntent = /\b(?:medicamentos?|medicinas?|farmacia|inventario|stock|existencias?|disponibilidad)\b/.test(normalized);
	const asksAvailability = /\b(?:hay|tienen|tiene|disponen|disponible|existencia|existencias|cuentan|encuentra|inventario|stock|disponibilidad)\b/.test(normalized);

	if (!asksAvailability) return null;

	const commonHealthQuestions = /\b(?:fiebre|dolor|tos|gripa|vomito|nausea|diarrea|mareo|sintomas?|diagnostico|tratamiento|alergia|embarazo)\b/;
	if (!explicitInventoryIntent && commonHealthQuestions.test(normalized)) return null;

	const query = normalized
		.replace(/\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|ui|unidades?|tabletas?|capsulas?)\b/g, " ")
		.replace(/\b(?:me gustaria saber|quisiera saber|puedes revisar|pueden revisar|me puedes decir|me podrias decir|por favor|dime si|me dices si)\b/g, " ")
		.replace(/\b(?:hay|tienen|tiene|disponen|dispones|disponible|disponibles|disponibilidad|existencia|existencias|cuentan|encuentra|se|esta|estan|inventario|stock|farmacia|medicamento|medicamentos|medicina|medicinas|el|la|los|las|un|una|unos|unas|de|del|en|con|para|por|favor|actualmente|que|cual|cuales|alguno|alguna|algun|me|quiero|puedes|podrias|saber|decir|consultar|revisar|buscar|encontrar|si|nombre|exacto)\b/g, " ")
		.replace(/\s+/g, " ")
		.trim();

	return { query: query.slice(0, 100), explicitInventoryIntent };
}

function isMedicationAvailability(value: unknown): value is MedicationAvailability {
	if (!value || typeof value !== "object") return false;
	const row = value as Record<string, unknown>;
	return (
		typeof row.name === "string" &&
		(row.generic_name === null || typeof row.generic_name === "string") &&
		(row.presentation === null || typeof row.presentation === "string") &&
		typeof row.available === "boolean"
	);
}

export async function searchMedicationAvailability(query: string) {
	const supabase = getSupabaseAdminClient();
	const { data, error } = await supabase.rpc("search_medication_availability", {
		p_query: normalizeText(query),
	});

	if (error) {
		throw new Error(error.message);
	}

	const rows: unknown = data;
	if (!Array.isArray(rows)) {
		throw new Error("Medication inventory returned an invalid response.");
	}

	return rows.filter(isMedicationAvailability);
}

export function formatMedicationAvailabilityReply(
	query: string,
	medications: MedicationAvailability[],
) {
	if (medications.length === 0) {
		return `No encontré “${query}” en el inventario. Verifica el nombre genérico o comercial.`;
	}

	const lines = medications.map((medication) => {
		const label = [medication.name, medication.presentation].filter(Boolean).join(" · ");
		return `${medication.available ? "Disponible" : "No disponible actualmente"}: ${label}.`;
	});

	return lines.join("\n");
}
