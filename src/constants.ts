import type { EvaluacionId, ResultadoPeriodo, TipoEvaluable } from "./types";

export const VIEW_TYPE_INSTI = "agenda-insti-view";
export const PLUGIN_VERSION = "0.6.1-beta";
export const DEFAULT_BASE_DIR = "Agenda Instituto";

export const MESES = [
	"enero",
	"febrero",
	"marzo",
	"abril",
	"mayo",
	"junio",
	"julio",
	"agosto",
	"septiembre",
	"octubre",
	"noviembre",
	"diciembre",
] as const;

export const MESES_CORTOS = [
	"ene",
	"feb",
	"mar",
	"abr",
	"may",
	"jun",
	"jul",
	"ago",
	"sep",
	"oct",
	"nov",
	"dic",
] as const;

export const DIAS_SEMANA_CORTOS = ["L", "M", "X", "J", "V", "S", "D"] as const;

export type TabId =
	| "hoy"
	| "calendario"
	| "tareas"
	| "examenes"
	| "resultados"
	| "asignaturas"
	| "ajustes";

export interface TabDefinition {
	id: TabId;
	label: string;
	shortLabel: string;
	iconSvg: string;
	colorClass: string;
}

export const EVALUACIONES: Array<{ id: EvaluacionId; label: string; shortLabel: string }> = [
	{ id: 1, label: "1ª evaluación", shortLabel: "1ª" },
	{ id: 2, label: "2ª evaluación", shortLabel: "2ª" },
	{ id: 3, label: "3ª evaluación", shortLabel: "3ª" },
	{ id: "final", label: "Final", shortLabel: "Final" },
	{ id: "recuperacion", label: "Recuperación", shortLabel: "Rec." },
	{ id: "extra", label: "Extraordinaria", shortLabel: "Extra" },
];

export const RESULTADO_PERIODOS: Array<{ id: ResultadoPeriodo; label: string; shortLabel: string }> = [
	{ id: 1, label: "1º trimestre", shortLabel: "1ª" },
	{ id: 2, label: "2º trimestre", shortLabel: "2ª" },
	{ id: 3, label: "3º trimestre", shortLabel: "3ª" },
	{ id: "final", label: "Final", shortLabel: "Final" },
];

export const TIPOS_EVALUABLE: Array<{ id: TipoEvaluable; label: string }> = [
	{ id: "examen", label: "Examen" },
	{ id: "trabajo", label: "Trabajo" },
	{ id: "practica", label: "Práctica" },
	{ id: "otro", label: "Otro" },
];

export const COLORES_ASIGNATURA = [
	"#0ea5e9",
	"#ef4444",
	"#f59e0b",
	"#10b981",
	"#8b5cf6",
	"#ec4899",
	"#06b6d4",
	"#f97316",
	"#84cc16",
	"#6366f1",
] as const;

export const ICONS = {
	hoy: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
	calendario: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg>`,
	tareas: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>`,
	examenes: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/></svg>`,
	resultados: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`,
	asignaturas: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`,
	ajustes: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`,
} as const;

export const MAIN_TABS: TabDefinition[] = [
	{ id: "hoy", label: "Hoy", shortLabel: "Hoy", iconSvg: ICONS.hoy, colorClass: "is-nav-6" },
	{ id: "calendario", label: "Calendario", shortLabel: "Cal", iconSvg: ICONS.calendario, colorClass: "is-nav-1" },
	{ id: "tareas", label: "Tareas", shortLabel: "Tareas", iconSvg: ICONS.tareas, colorClass: "is-nav-2" },
	{ id: "examenes", label: "Exámenes", shortLabel: "Exám.", iconSvg: ICONS.examenes, colorClass: "is-nav-3" },
	{ id: "resultados", label: "Resultados", shortLabel: "Res.", iconSvg: ICONS.resultados, colorClass: "is-nav-7" },
	{ id: "asignaturas", label: "Asignaturas", shortLabel: "Asig.", iconSvg: ICONS.asignaturas, colorClass: "is-nav-4" },
	{ id: "ajustes", label: "Ajustes", shortLabel: "Ajustes", iconSvg: ICONS.ajustes, colorClass: "is-nav-5" },
];

export function getEvalLabel(id: EvaluacionId, short = false): string {
	const found = EVALUACIONES.find((e) => e.id === id);
	if (!found) return String(id);
	return short ? found.shortLabel : found.label;
}

export function getTipoEvaluableLabel(tipo: TipoEvaluable): string {
	return TIPOS_EVALUABLE.find((t) => t.id === tipo)?.label ?? "Examen";
}

/**
 * Convierte "2026-2027" -> "26-27". Si no coincide el patrón, devuelve el valor limpio.
 */
export function cursoShortSlug(curso: string): string {
	const m = /^(\d{4})-(\d{4})$/.exec(curso.trim());
	if (m) return `${m[1].slice(2)}-${m[2].slice(2)}`;
	return curso.trim().replace(/[\\/:*?"<>|]/g, "-") || "actual";
}

export function getDataPaths(baseDir: string = DEFAULT_BASE_DIR, curso: string = "2026-2027") {
	const slug = cursoShortSlug(curso);
	return {
		baseDir,
		legacyConfig: `${baseDir}/Configuracion.md`,
		config: `${baseDir}/Configuracion ${slug}.md`,
		contactos: `${baseDir}/Contactos.md`,
		asignaturas: `${baseDir}/Asignaturas.md`,
		tareas: `${baseDir}/Tareas.md`,
		examenes: `${baseDir}/Examenes.md`,
		resultados: `${baseDir}/Resultados ${slug}.md`,
	};
}
