export type EvaluacionId = 1 | 2 | 3 | "final" | "recuperacion" | "extra";

export type ResultadoPeriodo = 1 | 2 | 3 | "final";

export type TipoEvaluable = "examen" | "trabajo" | "practica" | "otro";

export interface EvaluacionConfig {
	id: EvaluacionId;
	inicio: string; // YYYY-MM-DD (vacío si no aplica)
	fin: string; // YYYY-MM-DD (vacío si no aplica)
}

export interface FestivoRango {
	id: string;
	inicio: string; // YYYY-MM-DD
	fin?: string; // YYYY-MM-DD (opcional; si falta o es igual a inicio, día suelto)
	motivo: string;
}

export interface Cumpleanos {
	id: string;
	nombre: string;
	fecha: string; // YYYY-MM-DD (se compara mes y día cada año)
	nota?: string;
}

export interface BloqueHorario {
	dia: 1 | 2 | 3 | 4 | 5; // 1=lunes ... 5=viernes
	inicio: string; // HH:MM
	fin: string; // HH:MM
	asignaturaId?: string;
	esDescanso?: boolean;
	etiqueta?: string;
}

export interface Asignatura {
	id: string;
	nombre: string;
	abrev: string;
	color: string;
	profesor?: string;
	aula?: string;
}

export interface Tarea {
	id: string;
	asignaturaId: string;
	titulo: string;
	fechaInicio?: string; // YYYY-MM-DD (opcional)
	fechaEntrega: string; // YYYY-MM-DD (fin / entrega)
	completada: boolean;
	nota?: string;
}

export interface Examen {
	id: string;
	asignaturaId: string;
	titulo: string;
	tipo: TipoEvaluable;
	fecha: string; // YYYY-MM-DD
	evaluacion: EvaluacionId;
	peso: number; // obligatorio 0..100
	contarParaMedia: boolean;
	calificacion?: number | null; // 0..10
	nota?: string;
}

export interface ResultadoAsignatura {
	asignaturaId: string;
	periodo: ResultadoPeriodo;
	nota: number | null; // 0..10
}

export interface ConfigCurso {
	curso: string; // ej. "2026-2027"
	evaluacionActual: EvaluacionId;
	evaluaciones: EvaluacionConfig[];
	festivos: FestivoRango[];
	cumpleanos: Cumpleanos[]; // poblado desde Contactos.md (común a todos los cursos)
	horario: BloqueHorario[];
}

export interface MediaResumen {
	media: number | null; // 1 decimal (sin redondear a entero)
	notaEntera: number | null; // Math.round(media)
	aprobado: boolean | null; // media >= 5
	pesoTotal: number;
	contados: number;
}
