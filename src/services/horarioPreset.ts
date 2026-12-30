import type { Asignatura, BloqueHorario, FestivoRango } from "../types";

export const CURSO_PRESET_2627 = "2026-2027";
export const INICIO_CURSO_2627 = "2026-09-15";

export const ASIGNATURAS_PRESET_2627: Asignatura[] = [
	{ id: "eng", nombre: "English", abrev: "ENG", color: "#0ea5e9" },
	{ id: "gh", nombre: "Geography History", abrev: "GeH", color: "#f59e0b" },
	{ id: "tut", nombre: "Tutoría", abrev: "TUT", color: "#64748b" },
	{ id: "pe", nombre: "Physical Education", abrev: "PhE", color: "#10b981" },
	{ id: "len", nombre: "Lengua", abrev: "LEN", color: "#ef4444" },
	{ id: "mus", nombre: "Music", abrev: "MUS", color: "#ec4899" },
	{ id: "mat", nombre: "Matemáticas", abrev: "MAT", color: "#6366f1" },
	{ id: "bg", nombre: "Biology Geology", abrev: "BiG", color: "#84cc16" },
	{ id: "art", nombre: "Arts", abrev: "ART", color: "#f97316" },
	{ id: "ae", nombre: "Atención Educativa", abrev: "AtE", color: "#06b6d4" },
	{ id: "cc", nombre: "Ciencias de la Computación", abrev: "CCo", color: "#8b5cf6" },
];

export const FESTIVOS_PRESET_2627: FestivoRango[] = [
	{
		id: "f-fuenla-cristo-2026",
		inicio: "2026-09-14",
		motivo: "Santo Cristo de la Misericordia (Fuenlabrada)",
	},
	{
		id: "f-nacional-2026",
		inicio: "2026-10-12",
		motivo: "Fiesta Nacional de España",
	},
	{
		id: "f-santos-2026",
		inicio: "2026-11-02",
		motivo: "Día no lectivo (Todos los Santos)",
	},
	{
		id: "f-constitucion-2026",
		inicio: "2026-12-07",
		motivo: "Día no lectivo (Constitución)",
	},
	{
		id: "f-inmaculada-2026",
		inicio: "2026-12-08",
		motivo: "Inmaculada Concepción",
	},
	{
		id: "f-navidad-2026",
		inicio: "2026-12-23",
		fin: "2027-01-10",
		motivo: "Vacaciones de Navidad",
	},
	{
		id: "f-carnaval-1-2027",
		inicio: "2027-02-12",
		motivo: "Carnaval (no lectivo)",
	},
	{
		id: "f-carnaval-2-2027",
		inicio: "2027-02-15",
		motivo: "Carnaval (no lectivo)",
	},
	{
		id: "f-fuenla-santa-juana-2027",
		inicio: "2027-03-09",
		motivo: "Santa Juana / Día de la Tortilla (Fuenlabrada)",
	},
	{
		id: "f-semana-santa-2027",
		inicio: "2027-03-19",
		fin: "2027-03-29",
		motivo: "Semana Santa",
	},
	{
		id: "f-trabajo-2027",
		inicio: "2027-05-01",
		motivo: "Fiesta del Trabajo",
	},
];

function clase(dia: 1 | 2 | 3 | 4 | 5, inicio: string, fin: string, asignaturaId: string): BloqueHorario {
	return { dia, inicio, fin, asignaturaId };
}

function descanso(dia: 1 | 2 | 3 | 4 | 5): BloqueHorario {
	return { dia, inicio: "11:15", fin: "11:45", esDescanso: true, etiqueta: "DESCANSO" };
}

export const HORARIO_PRESET_2627: BloqueHorario[] = [
	// Lunes
	clase(1, "08:30", "09:25", "eng"),
	clase(1, "09:25", "10:20", "mus"),
	clase(1, "10:20", "11:15", "mat"),
	descanso(1),
	clase(1, "11:45", "12:40", "gh"),
	clase(1, "12:40", "13:35", "len"),
	clase(1, "13:35", "14:30", "cc"),
	clase(1, "14:30", "15:25", "pe"),

	// Martes
	clase(2, "08:30", "09:25", "gh"),
	clase(2, "09:25", "10:20", "mat"),
	clase(2, "10:20", "11:15", "bg"),
	descanso(2),
	clase(2, "11:45", "12:40", "eng"),
	clase(2, "12:40", "13:35", "ae"),
	clase(2, "13:35", "14:30", "len"),

	// Miércoles
	clase(3, "08:30", "09:25", "tut"),
	clase(3, "09:25", "10:20", "len"),
	clase(3, "10:20", "11:15", "art"),
	descanso(3),
	clase(3, "11:45", "12:40", "ae"),
	clase(3, "12:40", "13:35", "eng"),
	clase(3, "13:35", "14:30", "mat"),
	clase(3, "14:30", "15:25", "bg"),

	// Jueves
	clase(4, "08:30", "09:25", "pe"),
	clase(4, "09:25", "10:20", "len"),
	clase(4, "10:20", "11:15", "mat"),
	descanso(4),
	clase(4, "11:45", "12:40", "mus"),
	clase(4, "12:40", "13:35", "gh"),
	clase(4, "13:35", "14:30", "eng"),

	// Viernes
	clase(5, "08:30", "09:25", "len"),
	clase(5, "09:25", "10:20", "pe"),
	clase(5, "10:20", "11:15", "eng"),
	descanso(5),
	clase(5, "11:45", "12:40", "cc"),
	clase(5, "12:40", "13:35", "bg"),
	clase(5, "13:35", "14:30", "art"),
];
