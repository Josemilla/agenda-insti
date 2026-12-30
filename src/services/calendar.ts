import { MESES, MESES_CORTOS } from "../constants";
import type { Cumpleanos, EvaluacionConfig, EvaluacionId, FestivoRango, Tarea } from "../types";

const DIAS_SEMANA_LARGOS = [
	"domingo",
	"lunes",
	"martes",
	"miércoles",
	"jueves",
	"viernes",
	"sábado",
] as const;

export function pad2(n: number): string {
	return String(n).padStart(2, "0");
}

export function toISODate(date: Date): string {
	return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function hoyISO(): string {
	return toISODate(new Date());
}

export function parseISODate(iso: string): Date | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
	if (!m) return null;
	const y = Number(m[1]);
	const mo = Number(m[2]) - 1;
	const d = Number(m[3]);
	const dt = new Date(y, mo, d);
	if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
	return dt;
}

export function formatFechaCorta(iso: string): string {
	const dt = parseISODate(iso);
	if (!dt) return iso;
	return `${dt.getDate()} ${MESES_CORTOS[dt.getMonth()]}`;
}

export function formatFechaConAnio(iso: string): string {
	const dt = parseISODate(iso);
	if (!dt) return iso;
	return `${dt.getDate()} ${MESES_CORTOS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatFechaLarga(iso: string): string {
	const dt = parseISODate(iso);
	if (!dt) return iso;
	const dia = DIAS_SEMANA_LARGOS[dt.getDay()];
	return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${dt.getDate()} de ${MESES[dt.getMonth()]}`;
}

export function horaActualHHMM(): string {
	const now = new Date();
	return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

/**
 * Busca el siguiente día lectivo (lunes–viernes no festivo) a partir de refISO (sin incluir refISO).
 */
export function proximoDiaLectivo(refISO: string, festivos: FestivoRango[], maxDias = 60): string | null {
	const base = parseISODate(refISO);
	if (!base) return null;
	for (let i = 1; i <= maxDias; i++) {
		const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
		const dow = dt.getDay();
		if (dow === 0 || dow === 6) continue;
		const iso = toISODate(dt);
		if (!getFestivoEnFecha(iso, festivos)) return iso;
	}
	return null;
}

export function diasHasta(iso: string, refISO: string = hoyISO()): number | null {
	const target = parseISODate(iso);
	const ref = parseISODate(refISO);
	if (!target || !ref) return null;
	const diffMs = target.getTime() - ref.getTime();
	return Math.round(diffMs / 86_400_000);
}

export function getFestivoEnFecha(iso: string, festivos: FestivoRango[]): FestivoRango | null {
	for (const f of festivos) {
		if (!f.inicio) continue;
		const fin = f.fin && f.fin >= f.inicio ? f.fin : f.inicio;
		if (iso >= f.inicio && iso <= fin) return f;
	}
	return null;
}

/**
 * Indica si una tarea está activa en la fecha `iso` (cubre todos los días del rango inicio–fin).
 */
export function tareaEnFecha(t: Tarea, iso: string): boolean {
	if (!t.fechaEntrega) return false;
	const ini = t.fechaInicio && t.fechaInicio <= t.fechaEntrega ? t.fechaInicio : t.fechaEntrega;
	return iso >= ini && iso <= t.fechaEntrega;
}

/**
 * Devuelve los cumpleaños que coinciden en mes y día con `iso`.
 */
export function getCumpleanosEnFecha(iso: string, cumpleanos: Cumpleanos[]): Cumpleanos[] {
	if (iso.length < 10) return [];
	const mmdd = iso.slice(5, 10);
	return cumpleanos.filter((c) => c.fecha && c.fecha.length >= 10 && c.fecha.slice(5, 10) === mmdd);
}

/**
 * Calcula cuántos años cumple en la fecha `refISO` a partir de `fechaNacISO` (YYYY-MM-DD).
 * Devuelve null si la fecha no es válida o si el año de nacimiento es >= año de referencia.
 */
export function calcularEdadEnFecha(fechaNacISO: string, refISO: string): number | null {
	const nac = parseISODate(fechaNacISO);
	const ref = parseISODate(refISO);
	if (!nac || !ref) return null;
	const edad = ref.getFullYear() - nac.getFullYear();
	return edad > 0 ? edad : null;
}

export function detectarEvaluacionPorFecha(
	iso: string,
	evaluaciones: EvaluacionConfig[],
): EvaluacionId | null {
	for (const ev of evaluaciones) {
		if (ev.inicio && ev.fin && iso >= ev.inicio && iso <= ev.fin) {
			return ev.id;
		}
	}
	return null;
}

export interface DayCell {
	iso: string;
	day: number;
	inMonth: boolean;
}

/**
 * Devuelve una cuadrícula de lunes a domingo (siempre múltiplos de 7).
 */
export function getMonthGrid(year: number, month: number): DayCell[] {
	const first = new Date(year, month, 1);
	const offset = (first.getDay() + 6) % 7; // lunes = 0
	const daysInMonth = new Date(year, month + 1, 0).getDate();
	const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;

	const cells: DayCell[] = [];
	for (let i = 0; i < totalCells; i++) {
		const dt = new Date(year, month, 1 - offset + i);
		cells.push({
			iso: toISODate(dt),
			day: dt.getDate(),
			inMonth: dt.getMonth() === month && dt.getFullYear() === year,
		});
	}
	return cells;
}

export function generarId(prefix: string): string {
	const rand = Math.random().toString(36).slice(2, 6);
	return `${prefix}-${Date.now().toString(36)}-${rand}`;
}
