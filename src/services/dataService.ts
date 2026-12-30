import { App, TFile, normalizePath } from "obsidian";
import { DEFAULT_BASE_DIR, EVALUACIONES, cursoShortSlug, getDataPaths } from "../constants";
import {
	ASIGNATURAS_PRESET_2627,
	CURSO_PRESET_2627,
	FESTIVOS_PRESET_2627,
	HORARIO_PRESET_2627,
	INICIO_CURSO_2627,
} from "./horarioPreset";
import type {
	Asignatura,
	BloqueHorario,
	ConfigCurso,
	Cumpleanos,
	EvaluacionConfig,
	EvaluacionId,
	Examen,
	FestivoRango,
	ResultadoAsignatura,
	ResultadoPeriodo,
	Tarea,
	TipoEvaluable,
} from "../types";

interface CacheEntry<T> {
	mtime: number;
	data: T;
}

const VALID_EVAL_IDS: EvaluacionId[] = [1, 2, 3, "final", "recuperacion", "extra"];
const VALID_TIPOS: TipoEvaluable[] = ["examen", "trabajo", "practica", "otro"];

function defaultEvaluaciones(): EvaluacionConfig[] {
	return EVALUACIONES.map((e) => ({ id: e.id, inicio: "", fin: "" }));
}

function defaultConfig(): ConfigCurso {
	const year = new Date().getFullYear();
	const month = new Date().getMonth();
	const startYear = month >= 8 ? year : year - 1;
	return {
		curso: `${startYear}-${startYear + 1}`,
		evaluacionActual: 1,
		evaluaciones: defaultEvaluaciones(),
		festivos: [],
		cumpleanos: [],
		horario: [],
	};
}

function normalizeEvaluacionId(raw: unknown): EvaluacionId {
	if (raw === 1 || raw === "1") return 1;
	if (raw === 2 || raw === "2") return 2;
	if (raw === 3 || raw === "3") return 3;
	if (typeof raw === "string" && VALID_EVAL_IDS.includes(raw as EvaluacionId)) {
		return raw as EvaluacionId;
	}
	return 1;
}

function normalizeTipo(raw: unknown): TipoEvaluable {
	if (typeof raw === "string" && VALID_TIPOS.includes(raw as TipoEvaluable)) {
		return raw as TipoEvaluable;
	}
	return "examen";
}

function asString(v: unknown, fallback = ""): string {
	return typeof v === "string" ? v : fallback;
}

function asNullableNumber(v: unknown): number | null {
	if (v === null || v === undefined || v === "") return null;
	const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
	return Number.isFinite(n) ? n : null;
}

function normalizeConfig(fm: Record<string, unknown> | undefined): ConfigCurso {
	const def = defaultConfig();
	if (!fm) return def;

	const rawEvals = Array.isArray(fm.evaluaciones) ? fm.evaluaciones : [];
	const evaluaciones: EvaluacionConfig[] = EVALUACIONES.map((meta) => {
		const found = rawEvals.find(
			(item) => item && typeof item === "object" && normalizeEvaluacionId((item as Record<string, unknown>).id) === meta.id,
		) as Record<string, unknown> | undefined;
		return {
			id: meta.id,
			inicio: asString(found?.inicio),
			fin: asString(found?.fin),
		};
	});

	const rawFestivos = Array.isArray(fm.festivos) ? fm.festivos : [];
	const festivos: FestivoRango[] = rawFestivos
		.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
		.map((item, idx) => {
			const inicio = asString(item.inicio || item.fecha);
			const fin = asString(item.fin);
			const id = asString(item.id) || `f-${inicio}-${idx}`;
			return {
				id,
				inicio,
				fin: fin && fin !== inicio ? fin : undefined,
				motivo: asString(item.motivo, "Festivo"),
			};
		})
		.filter((f) => Boolean(f.inicio))
		.sort((a, b) => a.inicio.localeCompare(b.inicio));

	const rawHorario = Array.isArray(fm.horario) ? fm.horario : [];
	const horario: BloqueHorario[] = rawHorario
		.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
		.map((item) => {
			const diaNum = Number(item.dia);
			const dia = (diaNum >= 1 && diaNum <= 5 ? diaNum : 1) as 1 | 2 | 3 | 4 | 5;
			return {
				dia,
				inicio: asString(item.inicio),
				fin: asString(item.fin),
				asignaturaId: asString(item.asignaturaId) || undefined,
				esDescanso: Boolean(item.esDescanso) || undefined,
				etiqueta: asString(item.etiqueta) || undefined,
			};
		})
		.filter((b) => Boolean(b.inicio && b.fin))
		.sort((a, b) => (a.dia !== b.dia ? a.dia - b.dia : a.inicio.localeCompare(b.inicio)));

	const rawCumples = Array.isArray(fm.cumpleanos) ? fm.cumpleanos : [];
	const cumpleanos: Cumpleanos[] = rawCumples
		.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
		.map((item, idx) => ({
			id: asString(item.id) || `c-${idx}`,
			nombre: asString(item.nombre),
			fecha: asString(item.fecha),
			nota: asString(item.nota) || undefined,
		}))
		.filter((c) => Boolean(c.nombre && c.fecha))
		.sort((a, b) => a.fecha.slice(5, 10).localeCompare(b.fecha.slice(5, 10)));

	return {
		curso: asString(fm.curso, def.curso),
		evaluacionActual: normalizeEvaluacionId(fm.evaluacionActual),
		evaluaciones,
		festivos,
		cumpleanos,
		horario,
	};
}

function normalizeAsignaturas(fm: Record<string, unknown> | undefined): Asignatura[] {
	const raw = fm && Array.isArray(fm.asignaturas) ? fm.asignaturas : [];
	return raw
		.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
		.map((item) => ({
			id: asString(item.id),
			nombre: asString(item.nombre),
			abrev: asString(item.abrev),
			color: asString(item.color, "#0ea5e9"),
			profesor: asString(item.profesor) || undefined,
			aula: asString(item.aula) || undefined,
		}))
		.filter((a) => Boolean(a.id && a.nombre));
}

function normalizeTareas(fm: Record<string, unknown> | undefined): Tarea[] {
	const raw = fm && Array.isArray(fm.tareas) ? fm.tareas : [];
	return raw
		.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
		.map((item) => ({
			id: asString(item.id),
			asignaturaId: asString(item.asignaturaId),
			titulo: asString(item.titulo),
			fechaInicio: asString(item.fechaInicio) || undefined,
			fechaEntrega: asString(item.fechaEntrega),
			completada: Boolean(item.completada),
			nota: asString(item.nota) || undefined,
		}))
		.filter((t) => Boolean(t.id && t.titulo));
}

function normalizeExamenes(fm: Record<string, unknown> | undefined): Examen[] {
	const raw = fm && Array.isArray(fm.examenes) ? fm.examenes : [];
	return raw
		.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
		.map((item) => {
			const pesoRaw = asNullableNumber(item.peso);
			return {
				id: asString(item.id),
				asignaturaId: asString(item.asignaturaId),
				titulo: asString(item.titulo),
				tipo: normalizeTipo(item.tipo),
				fecha: asString(item.fecha),
				evaluacion: normalizeEvaluacionId(item.evaluacion),
				peso: pesoRaw !== null ? Math.max(0, Math.min(100, pesoRaw)) : 0,
				contarParaMedia: item.contarParaMedia === undefined ? true : Boolean(item.contarParaMedia),
				calificacion: asNullableNumber(item.calificacion),
				nota: asString(item.nota) || undefined,
			};
		})
		.filter((e) => Boolean(e.id && e.titulo));
}

function serializeYamlScalar(v: string | number | boolean): string {
	if (typeof v === "boolean" || typeof v === "number") return String(v);
	return JSON.stringify(v);
}

function buildConfigNote(curso?: string, inicioCurso = "", finCurso = ""): string {
	const def = defaultConfig();
	const targetCurso = curso?.trim() || def.curso;
	const evalLines = def.evaluaciones
		.map((e) => {
			const ini = e.id === 1 ? inicioCurso : "";
			const fin = e.id === 3 ? finCurso : "";
			return `  - id: ${typeof e.id === "number" ? e.id : JSON.stringify(e.id)}\n    inicio: ${serializeYamlScalar(ini)}\n    fin: ${serializeYamlScalar(fin)}`;
		})
		.join("\n");
	return `---\ncurso: ${serializeYamlScalar(targetCurso)}\nevaluacionActual: 1\nevaluaciones:\n${evalLines}\nfestivos: []\nhorario: []\n---\n\nConfiguración del curso ${targetCurso} de Agenda Instituto.\n`;
}

function buildListNote(key: string, titulo: string): string {
	return `---\n${key}: []\n---\n\n${titulo}\n`;
}

function normalizeCumpleanos(fm: Record<string, unknown> | undefined): Cumpleanos[] {
	const raw = fm && Array.isArray(fm.cumpleanos) ? fm.cumpleanos : [];
	return raw
		.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
		.map((item, idx) => ({
			id: asString(item.id) || `c-${idx}`,
			nombre: asString(item.nombre),
			fecha: asString(item.fecha),
			nota: asString(item.nota) || undefined,
		}))
		.filter((c) => Boolean(c.nombre && c.fecha))
		.sort((a, b) => a.fecha.slice(5, 10).localeCompare(b.fecha.slice(5, 10)));
}

export class DataService {
	private app: App;
	private baseDir: string;
	private activeCurso: string | null = null;

	private configCache: CacheEntry<ConfigCurso> | null = null;
	private contactosCache: CacheEntry<Cumpleanos[]> | null = null;
	private asignaturasCache: CacheEntry<Asignatura[]> | null = null;
	private tareasCache: CacheEntry<Tarea[]> | null = null;
	private examenesCache: CacheEntry<Examen[]> | null = null;
	private resultadosCache: Map<string, CacheEntry<ResultadoAsignatura[]>> = new Map();

	constructor(app: App, baseDir: string = DEFAULT_BASE_DIR) {
		this.app = app;
		this.baseDir = baseDir.trim() || DEFAULT_BASE_DIR;
	}

	getBaseDir(): string {
		return this.baseDir;
	}

	setBaseDir(dir: string): void {
		const cleaned = dir.trim().replace(/^\/+|\/+$/g, "") || DEFAULT_BASE_DIR;
		if (cleaned !== this.baseDir) {
			this.baseDir = cleaned;
			this.activeCurso = null;
			this.invalidateCache();
		}
	}

	invalidateCache(): void {
		this.configCache = null;
		this.contactosCache = null;
		this.asignaturasCache = null;
		this.tareasCache = null;
		this.examenesCache = null;
		this.resultadosCache.clear();
	}

	getConfigFileName(curso: string): string {
		return `Configuracion ${cursoShortSlug(curso)}.md`;
	}

	getCursosDisponibles(): string[] {
		const prefix = normalizePath(this.baseDir) + "/Configuracion ";
		const files = this.app.vault.getMarkdownFiles();
		const cursos: string[] = [];
		for (const f of files) {
			if (!f.path.startsWith(prefix)) continue;
			const fm = this.readFrontmatter(f);
			const fromFm = asString(fm?.curso).trim();
			if (fromFm) {
				cursos.push(fromFm);
				continue;
			}
			const slug = f.basename.replace(/^Configuracion\s+/, "");
			const m = /^(\d{2})-(\d{2})$/.exec(slug);
			if (m) cursos.push(`20${m[1]}-20${m[2]}`);
			else if (slug) cursos.push(slug);
		}
		return Array.from(new Set(cursos)).sort((a, b) => a.localeCompare(b));
	}

	setActiveCurso(curso: string): void {
		const cleaned = curso.trim();
		if (!cleaned || cleaned === this.activeCurso) return;
		this.activeCurso = cleaned;
		this.configCache = null;
	}

	private resolveActiveCurso(): string {
		if (this.activeCurso) return this.activeCurso;
		const disponibles = this.getCursosDisponibles();
		if (disponibles.length > 0) {
			this.activeCurso = disponibles[disponibles.length - 1];
			return this.activeCurso;
		}
		return defaultConfig().curso;
	}

	private getPaths(curso?: string) {
		return getDataPaths(this.baseDir, curso ?? this.resolveActiveCurso());
	}

	private getFile(path: string): TFile | null {
		const f = this.app.vault.getAbstractFileByPath(normalizePath(path));
		return f instanceof TFile ? f : null;
	}

	async ensureFolder(path: string): Promise<void> {
		const norm = normalizePath(path);
		if (!this.app.vault.getAbstractFileByPath(norm)) {
			await this.app.vault.createFolder(norm);
		}
	}

	async ensureBaseFiles(): Promise<void> {
		const basePaths = this.getPaths(defaultConfig().curso);
		await this.ensureFolder(basePaths.baseDir);

		// 1. Contactos.md (común a todos los años)
		if (!this.getFile(basePaths.contactos)) {
			await this.app.vault.create(
				normalizePath(basePaths.contactos),
				buildListNote("cumpleanos", "Contactos y cumpleaños (común a todos los cursos)."),
			);
		}

		// 2. Migración desde Configuracion.md antiguo -> Configuracion XX-YY.md + Contactos.md
		const legacyFile = this.getFile(basePaths.legacyConfig);
		if (legacyFile) {
			const legacyFm = this.readFrontmatter(legacyFile);
			const legacyCurso = asString(legacyFm?.curso, defaultConfig().curso);
			const targetCfgPath = this.getPaths(legacyCurso).config;
			if (!this.getFile(targetCfgPath)) {
				const rawContent = await this.app.vault.read(legacyFile);
				await this.app.vault.create(normalizePath(targetCfgPath), rawContent);
				const newCfgFile = this.getFile(targetCfgPath);
				if (newCfgFile) {
					await this.app.fileManager.processFrontMatter(newCfgFile, (fm: Record<string, unknown>) => {
						delete fm.cumpleanos;
					});
				}
			}
			const legacyCumples = normalizeCumpleanos(legacyFm);
			if (legacyCumples.length > 0) {
				await this.mergeCumpleanosEnContactos(legacyCumples);
			}
		}

		// 3. Resolver curso activo y asegurar su Configuracion XX-YY.md
		const curso = this.resolveActiveCurso();
		const paths = this.getPaths(curso);
		if (!this.getFile(paths.config)) {
			await this.app.vault.create(normalizePath(paths.config), buildConfigNote(curso));
		} else {
			// Si el archivo de curso aún tuviera cumpleanos embebidos, moverlos a Contactos.md
			const cfgFile = this.getFile(paths.config);
			if (cfgFile) {
				const fm = this.readFrontmatter(cfgFile);
				const embedded = normalizeCumpleanos(fm);
				if (embedded.length > 0) {
					await this.mergeCumpleanosEnContactos(embedded);
					await this.app.fileManager.processFrontMatter(cfgFile, (target: Record<string, unknown>) => {
						delete target.cumpleanos;
					});
				}
			}
		}

		if (!this.getFile(paths.asignaturas)) {
			await this.app.vault.create(
				normalizePath(paths.asignaturas),
				buildListNote("asignaturas", "Asignaturas del curso."),
			);
		}
		if (!this.getFile(paths.tareas)) {
			await this.app.vault.create(
				normalizePath(paths.tareas),
				buildListNote("tareas", "Tareas y entregas."),
			);
		}
		if (!this.getFile(paths.examenes)) {
			await this.app.vault.create(
				normalizePath(paths.examenes),
				buildListNote("examenes", "Exámenes, trabajos, prácticas y calificaciones."),
			);
		}
		await this.migrarAbrevsPreset();
		await this.asegurarFestivosFuenla2627();
	}

	private async mergeCumpleanosEnContactos(items: Cumpleanos[]): Promise<void> {
		const file = this.getFile(this.getPaths().contactos);
		if (!file) return;
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const list = Array.isArray(fm.cumpleanos) ? [...(fm.cumpleanos as Record<string, unknown>[])] : [];
			for (const c of items) {
				if (!list.some((x) => x && x.id === c.id)) {
					const clean: Record<string, unknown> = {
						id: c.id,
						nombre: c.nombre,
						fecha: c.fecha,
					};
					if (c.nota) clean.nota = c.nota;
					list.push(clean);
				}
			}
			fm.cumpleanos = list;
		});
		this.contactosCache = null;
	}

	private async asegurarFestivosFuenla2627(): Promise<void> {
		const cfgFile = this.getFile(this.getPaths().config);
		if (!cfgFile) return;
		const cfg = this.getConfig();
		if (cfg.curso !== CURSO_PRESET_2627) return;
		const missing = FESTIVOS_PRESET_2627.filter((fp) => !cfg.festivos.some((f) => f.id === fp.id));
		if (missing.length === 0) return;

		await this.app.fileManager.processFrontMatter(cfgFile, (fm: Record<string, unknown>) => {
			const festivos = Array.isArray(fm.festivos) ? [...(fm.festivos as Record<string, unknown>[])] : [];
			for (const fp of FESTIVOS_PRESET_2627) {
				if (!festivos.some((x) => x && x.id === fp.id)) {
					const clean: Record<string, unknown> = {
						id: fp.id,
						inicio: fp.inicio,
						motivo: fp.motivo,
					};
					if (fp.fin) clean.fin = fp.fin;
					festivos.push(clean);
				}
			}
			fm.festivos = festivos;
		});
		this.configCache = null;
	}

	private async migrarAbrevsPreset(): Promise<void> {
		const asigFile = this.getFile(this.getPaths().asignaturas);
		if (!asigFile) return;
		const oldAbrevs: Record<string, string> = {
			gh: "GH",
			pe: "PE",
			cc: "CC",
			bg: "BG",
			ae: "AE",
		};
		const current = this.readFrontmatter(asigFile);
		const list = current && Array.isArray(current.asignaturas) ? current.asignaturas : [];
		const needsMigration = list.some(
			(x) => x && typeof x === "object" && oldAbrevs[(x as Record<string, unknown>).id as string] === (x as Record<string, unknown>).abrev,
		);
		if (!needsMigration) return;

		await this.app.fileManager.processFrontMatter(asigFile, (fm: Record<string, unknown>) => {
			if (!Array.isArray(fm.asignaturas)) return;
			for (const item of fm.asignaturas as Record<string, unknown>[]) {
				if (!item) continue;
				const preset = ASIGNATURAS_PRESET_2627.find((p) => p.id === item.id);
				if (preset && oldAbrevs[preset.id] && item.abrev === oldAbrevs[preset.id]) {
					item.abrev = preset.abrev;
				}
			}
		});
		this.asignaturasCache = null;
	}

	private readFrontmatter(file: TFile): Record<string, unknown> | undefined {
		const cache = this.app.metadataCache.getFileCache(file);
		return cache?.frontmatter as Record<string, unknown> | undefined;
	}

	getCumpleanos(): Cumpleanos[] {
		const file = this.getFile(this.getPaths().contactos);
		if (!file) return [];
		if (this.contactosCache && this.contactosCache.mtime === file.stat.mtime) {
			return this.contactosCache.data;
		}
		const data = normalizeCumpleanos(this.readFrontmatter(file));
		this.contactosCache = { mtime: file.stat.mtime, data };
		return data;
	}

	getConfig(): ConfigCurso {
		const curso = this.resolveActiveCurso();
		const file = this.getFile(this.getPaths(curso).config);
		const cumpleanos = this.getCumpleanos();
		if (!file) return { ...defaultConfig(), curso, cumpleanos };
		if (this.configCache && this.configCache.mtime === file.stat.mtime && this.configCache.data.curso === curso) {
			return { ...this.configCache.data, cumpleanos };
		}
		const data = { ...normalizeConfig(this.readFrontmatter(file)), cumpleanos };
		this.configCache = { mtime: file.stat.mtime, data };
		return data;
	}

	getAsignaturas(): Asignatura[] {
		const file = this.getFile(this.getPaths().asignaturas);
		if (!file) return [];
		if (this.asignaturasCache && this.asignaturasCache.mtime === file.stat.mtime) {
			return this.asignaturasCache.data;
		}
		const data = normalizeAsignaturas(this.readFrontmatter(file));
		this.asignaturasCache = { mtime: file.stat.mtime, data };
		return data;
	}

	getTareas(): Tarea[] {
		const file = this.getFile(this.getPaths().tareas);
		if (!file) return [];
		if (this.tareasCache && this.tareasCache.mtime === file.stat.mtime) {
			return this.tareasCache.data;
		}
		const data = normalizeTareas(this.readFrontmatter(file));
		this.tareasCache = { mtime: file.stat.mtime, data };
		return data;
	}

	getExamenes(): Examen[] {
		const file = this.getFile(this.getPaths().examenes);
		if (!file) return [];
		if (this.examenesCache && this.examenesCache.mtime === file.stat.mtime) {
			return this.examenesCache.data;
		}
		const data = normalizeExamenes(this.readFrontmatter(file));
		this.examenesCache = { mtime: file.stat.mtime, data };
		return data;
	}

	private async requireFile(path: string): Promise<TFile> {
		let file = this.getFile(path);
		if (!file) {
			await this.ensureBaseFiles();
			file = this.getFile(path);
		}
		if (!file) throw new Error(`No se pudo crear o encontrar ${path}`);
		return file;
	}

	// ================= CONFIGURACIÓN =================
	async updateConfig(patch: Partial<Pick<ConfigCurso, "curso" | "evaluacionActual" | "evaluaciones">>): Promise<void> {
		const file = await this.requireFile(this.getPaths().config);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (patch.curso !== undefined) fm.curso = patch.curso.trim();
			if (patch.evaluacionActual !== undefined) fm.evaluacionActual = patch.evaluacionActual;
			if (patch.evaluaciones !== undefined) {
				fm.evaluaciones = patch.evaluaciones.map((e) => ({
					id: e.id,
					inicio: e.inicio,
					fin: e.fin,
				}));
			}
		});
		this.configCache = null;
	}

	async upsertFestivo(item: FestivoRango): Promise<void> {
		const file = await this.requireFile(this.getPaths().config);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const list = Array.isArray(fm.festivos) ? [...(fm.festivos as Record<string, unknown>[])] : [];
			const clean: Record<string, unknown> = {
				id: item.id,
				inicio: item.inicio,
				motivo: item.motivo.trim() || "Festivo",
			};
			if (item.fin && item.fin > item.inicio) {
				clean.fin = item.fin;
			}
			const idx = list.findIndex((x) => x && x.id === item.id);
			if (idx >= 0) list[idx] = clean;
			else list.push(clean);
			fm.festivos = list;
		});
		this.configCache = null;
	}

	async deleteFestivo(id: string): Promise<void> {
		const file = await this.requireFile(this.getPaths().config);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (!Array.isArray(fm.festivos)) return;
			fm.festivos = (fm.festivos as Record<string, unknown>[]).filter((x) => !x || x.id !== id);
		});
		this.configCache = null;
	}

	async saveHorario(horario: BloqueHorario[]): Promise<void> {
		const file = await this.requireFile(this.getPaths().config);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			fm.horario = horario.map((b) => {
				const clean: Record<string, unknown> = {
					dia: b.dia,
					inicio: b.inicio,
					fin: b.fin,
				};
				if (b.asignaturaId) clean.asignaturaId = b.asignaturaId;
				if (b.esDescanso) clean.esDescanso = true;
				if (b.etiqueta) clean.etiqueta = b.etiqueta;
				return clean;
			});
		});
		this.configCache = null;
	}

	async aplicarPreset2627(): Promise<{ asigCreadas: number }> {
		const asigFile = await this.requireFile(this.getPaths().asignaturas);
		let asigCreadas = 0;

		await this.app.fileManager.processFrontMatter(asigFile, (fm: Record<string, unknown>) => {
			const list = Array.isArray(fm.asignaturas) ? [...(fm.asignaturas as Record<string, unknown>[])] : [];
			const oldAbrevs: Record<string, string> = {
				gh: "GH",
				pe: "PE",
				cc: "CC",
				bg: "BG",
				ae: "AE",
			};
			for (const preset of ASIGNATURAS_PRESET_2627) {
				const existing = list.find((x) => x && x.id === preset.id);
				if (!existing) {
					list.push({
						id: preset.id,
						nombre: preset.nombre,
						abrev: preset.abrev,
						color: preset.color,
					});
					asigCreadas += 1;
				} else if (oldAbrevs[preset.id] && existing.abrev === oldAbrevs[preset.id]) {
					existing.abrev = preset.abrev;
				}
			}
			fm.asignaturas = list;
		});
		this.asignaturasCache = null;

		const cfgFile = await this.requireFile(this.getPaths().config);
		await this.app.fileManager.processFrontMatter(cfgFile, (fm: Record<string, unknown>) => {
			fm.curso = CURSO_PRESET_2627;

			const evals = Array.isArray(fm.evaluaciones)
				? [...(fm.evaluaciones as Record<string, unknown>[])]
				: defaultEvaluaciones().map((e) => ({ id: e.id, inicio: "", fin: "" }));
			const eval1 = evals.find((e) => e && (e.id === 1 || e.id === "1"));
			if (eval1) {
				if (!eval1.inicio) eval1.inicio = INICIO_CURSO_2627;
			} else {
				evals.unshift({ id: 1, inicio: INICIO_CURSO_2627, fin: "" });
			}
			fm.evaluaciones = evals;

			const festivos = Array.isArray(fm.festivos) ? [...(fm.festivos as Record<string, unknown>[])] : [];
			for (const fp of FESTIVOS_PRESET_2627) {
				if (!festivos.some((x) => x && x.id === fp.id)) {
					const clean: Record<string, unknown> = {
						id: fp.id,
						inicio: fp.inicio,
						motivo: fp.motivo,
					};
					if (fp.fin) clean.fin = fp.fin;
					festivos.push(clean);
				}
			}
			fm.festivos = festivos;

			fm.horario = HORARIO_PRESET_2627.map((b) => {
				const clean: Record<string, unknown> = {
					dia: b.dia,
					inicio: b.inicio,
					fin: b.fin,
				};
				if (b.asignaturaId) clean.asignaturaId = b.asignaturaId;
				if (b.esDescanso) clean.esDescanso = true;
				if (b.etiqueta) clean.etiqueta = b.etiqueta;
				return clean;
			});
		});
		this.configCache = null;

		return { asigCreadas };
	}

	async iniciarNuevoCurso(nuevoCurso: string, inicioCurso = "", finCurso = ""): Promise<void> {
		const cleanCurso = nuevoCurso.trim();
		const paths = this.getPaths(cleanCurso);
		await this.ensureFolder(paths.baseDir);

		if (!this.getFile(paths.config)) {
			await this.app.vault.create(
				normalizePath(paths.config),
				buildConfigNote(cleanCurso, inicioCurso, finCurso),
			);
		} else {
			const file = this.getFile(paths.config)!;
			await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
				fm.curso = cleanCurso;
				fm.evaluacionActual = 1;
				fm.evaluaciones = defaultEvaluaciones().map((e) => ({
					id: e.id,
					inicio: e.id === 1 ? inicioCurso : "",
					fin: e.id === 3 ? finCurso : "",
				}));
				fm.festivos = [];
				fm.horario = [];
			});
		}

		if (!this.getFile(paths.resultados)) {
			await this.app.vault.create(
				normalizePath(paths.resultados),
				`---\ncurso: ${serializeYamlScalar(cleanCurso)}\nresultados: []\n---\n\nResultados finales del curso ${cleanCurso}.\n`,
			);
		}

		this.activeCurso = cleanCurso;
		this.configCache = null;
	}

	// ================= CUMPLEAÑOS (Contactos.md, común a todos los cursos) =================
	async upsertCumpleanos(item: Cumpleanos): Promise<void> {
		const file = await this.requireFile(this.getPaths().contactos);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const list = Array.isArray(fm.cumpleanos) ? [...(fm.cumpleanos as Record<string, unknown>[])] : [];
			const clean: Record<string, unknown> = {
				id: item.id,
				nombre: item.nombre.trim(),
				fecha: item.fecha,
			};
			if (item.nota?.trim()) clean.nota = item.nota.trim();

			const idx = list.findIndex((x) => x && x.id === item.id);
			if (idx >= 0) list[idx] = clean;
			else list.push(clean);
			fm.cumpleanos = list;
		});
		this.contactosCache = null;
	}

	async deleteCumpleanos(id: string): Promise<void> {
		const file = await this.requireFile(this.getPaths().contactos);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (!Array.isArray(fm.cumpleanos)) return;
			fm.cumpleanos = (fm.cumpleanos as Record<string, unknown>[]).filter((x) => !x || x.id !== id);
		});
		this.contactosCache = null;
	}

	// ================= RESULTADOS POR CURSO =================
	private normalizeResultadoPeriodo(raw: unknown): ResultadoPeriodo {
		if (raw === 1 || raw === "1") return 1;
		if (raw === 2 || raw === "2") return 2;
		if (raw === 3 || raw === "3") return 3;
		return "final";
	}

	getResultadosFileName(curso: string): string {
		return `Resultados ${cursoShortSlug(curso)}.md`;
	}

	getResultados(curso: string): ResultadoAsignatura[] {
		const path = this.getPaths(curso).resultados;
		const file = this.getFile(path);
		if (!file) return [];
		const cached = this.resultadosCache.get(curso);
		if (cached && cached.mtime === file.stat.mtime) {
			return cached.data;
		}
		const fm = this.readFrontmatter(file);
		const raw = fm && Array.isArray(fm.resultados) ? fm.resultados : [];
		const data: ResultadoAsignatura[] = raw
			.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
			.map((item) => ({
				asignaturaId: asString(item.asignaturaId),
				periodo: this.normalizeResultadoPeriodo(item.periodo),
				nota: asNullableNumber(item.nota),
			}))
			.filter((r) => Boolean(r.asignaturaId));
		this.resultadosCache.set(curso, { mtime: file.stat.mtime, data });
		return data;
	}

	async setResultado(
		curso: string,
		asignaturaId: string,
		periodo: ResultadoPeriodo,
		nota: number | null,
	): Promise<void> {
		const paths = this.getPaths(curso);
		await this.ensureFolder(paths.baseDir);
		let file = this.getFile(paths.resultados);
		if (!file) {
			await this.app.vault.create(
				normalizePath(paths.resultados),
				`---\ncurso: ${serializeYamlScalar(curso)}\nresultados: []\n---\n\nResultados finales del curso ${curso}.\n`,
			);
			file = this.getFile(paths.resultados);
		}
		if (!file) throw new Error(`No se pudo crear ${paths.resultados}`);

		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			fm.curso = curso;
			const list = Array.isArray(fm.resultados) ? [...(fm.resultados as Record<string, unknown>[])] : [];
			const cleanNota =
				nota === null || Number.isNaN(nota)
					? null
					: Math.max(0, Math.min(10, Math.round(nota * 10) / 10));
			const idx = list.findIndex(
				(x) =>
					x &&
					x.asignaturaId === asignaturaId &&
					this.normalizeResultadoPeriodo(x.periodo) === periodo,
			);
			if (cleanNota === null) {
				if (idx >= 0) list.splice(idx, 1);
			} else if (idx >= 0) {
				list[idx] = { asignaturaId, periodo, nota: cleanNota };
			} else {
				list.push({ asignaturaId, periodo, nota: cleanNota });
			}
			fm.resultados = list;
		});
		this.resultadosCache.delete(curso);
	}

	// ================= ASIGNATURAS =================
	async upsertAsignatura(item: Asignatura): Promise<void> {
		const file = await this.requireFile(this.getPaths().asignaturas);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const list = Array.isArray(fm.asignaturas) ? [...(fm.asignaturas as Record<string, unknown>[])] : [];
			const clean: Record<string, unknown> = {
				id: item.id,
				nombre: item.nombre.trim(),
				abrev: item.abrev.trim(),
				color: item.color,
			};
			if (item.profesor?.trim()) clean.profesor = item.profesor.trim();
			if (item.aula?.trim()) clean.aula = item.aula.trim();

			const idx = list.findIndex((x) => x && x.id === item.id);
			if (idx >= 0) list[idx] = clean;
			else list.push(clean);
			fm.asignaturas = list;
		});
		this.asignaturasCache = null;
	}

	async deleteAsignatura(id: string): Promise<void> {
		const file = await this.requireFile(this.getPaths().asignaturas);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (!Array.isArray(fm.asignaturas)) return;
			fm.asignaturas = (fm.asignaturas as Record<string, unknown>[]).filter((x) => !x || x.id !== id);
		});
		this.asignaturasCache = null;
	}

	// ================= TAREAS =================
	async upsertTarea(item: Tarea): Promise<void> {
		const file = await this.requireFile(this.getPaths().tareas);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const list = Array.isArray(fm.tareas) ? [...(fm.tareas as Record<string, unknown>[])] : [];
			const clean: Record<string, unknown> = {
				id: item.id,
				asignaturaId: item.asignaturaId,
				titulo: item.titulo.trim(),
				fechaEntrega: item.fechaEntrega,
				completada: Boolean(item.completada),
			};
			if (item.fechaInicio && item.fechaInicio <= item.fechaEntrega) {
				clean.fechaInicio = item.fechaInicio;
			}
			if (item.nota?.trim()) clean.nota = item.nota.trim();

			const idx = list.findIndex((x) => x && x.id === item.id);
			if (idx >= 0) list[idx] = clean;
			else list.push(clean);
			fm.tareas = list;
		});
		this.tareasCache = null;
	}

	async toggleTarea(id: string): Promise<void> {
		const file = await this.requireFile(this.getPaths().tareas);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (!Array.isArray(fm.tareas)) return;
			const list = fm.tareas as Record<string, unknown>[];
			const target = list.find((x) => x && x.id === id);
			if (target) {
				target.completada = !Boolean(target.completada);
			}
		});
		this.tareasCache = null;
	}

	async deleteTarea(id: string): Promise<void> {
		const file = await this.requireFile(this.getPaths().tareas);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (!Array.isArray(fm.tareas)) return;
			fm.tareas = (fm.tareas as Record<string, unknown>[]).filter((x) => !x || x.id !== id);
		});
		this.tareasCache = null;
	}

	// ================= EXÁMENES / EVALUABLES =================
	async upsertExamen(item: Examen): Promise<void> {
		const file = await this.requireFile(this.getPaths().examenes);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const list = Array.isArray(fm.examenes) ? [...(fm.examenes as Record<string, unknown>[])] : [];
			const clean: Record<string, unknown> = {
				id: item.id,
				asignaturaId: item.asignaturaId,
				titulo: item.titulo.trim(),
				tipo: item.tipo,
				fecha: item.fecha,
				evaluacion: item.evaluacion,
				peso: Math.max(0, Math.min(100, Number(item.peso) || 0)),
				contarParaMedia: Boolean(item.contarParaMedia),
				calificacion:
					item.calificacion === null || item.calificacion === undefined || Number.isNaN(item.calificacion)
						? null
						: Math.max(0, Math.min(10, Math.round(item.calificacion * 10) / 10)),
			};
			if (item.nota?.trim()) clean.nota = item.nota.trim();

			const idx = list.findIndex((x) => x && x.id === item.id);
			if (idx >= 0) list[idx] = clean;
			else list.push(clean);
			fm.examenes = list;
		});
		this.examenesCache = null;
	}

	async deleteExamen(id: string): Promise<void> {
		const file = await this.requireFile(this.getPaths().examenes);
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			if (!Array.isArray(fm.examenes)) return;
			fm.examenes = (fm.examenes as Record<string, unknown>[]).filter((x) => !x || x.id !== id);
		});
		this.examenesCache = null;
	}
}
