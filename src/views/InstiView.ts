import { ItemView, Notice, ViewStateResult, WorkspaceLeaf } from "obsidian";
import {
	addIcon,
	addWatermark,
	bindConfirmButton,
	crearModal,
	crearSelectorAsignatura,
} from "../components/ui";
import {
	COLORES_ASIGNATURA,
	DIAS_SEMANA_CORTOS,
	EVALUACIONES,
	getEvalLabel,
	getTipoEvaluableLabel,
	MAIN_TABS,
	MESES,
	PLUGIN_VERSION,
	RESULTADO_PERIODOS,
	TabId,
	TIPOS_EVALUABLE,
	VIEW_TYPE_INSTI,
} from "../constants";
import {
	calcularEdadEnFecha,
	detectarEvaluacionPorFecha,
	diasHasta,
	formatFechaConAnio,
	formatFechaCorta,
	formatFechaLarga,
	generarId,
	getCumpleanosEnFecha,
	getFestivoEnFecha,
	getMonthGrid,
	horaActualHHMM,
	hoyISO,
	parseISODate,
	proximoDiaLectivo,
	tareaEnFecha,
} from "../services/calendar";
import { DataService } from "../services/dataService";
import { calcularMedia, esAprobado, formatearNota, sumaPesos } from "../services/grades";
import type {
	Asignatura,
	Cumpleanos,
	EvaluacionId,
	Examen,
	FestivoRango,
	ResultadoPeriodo,
	Tarea,
	TipoEvaluable,
} from "../types";

interface InstiViewState {
	activeTab?: TabId;
}

export class InstiView extends ItemView {
	private data: DataService;
	private activeTab: TabId = "hoy";
	private contentElArea: HTMLElement | null = null;
	private ready = false;

	// Estado temporal de pruebas en Hoy (no se persiste en bóveda)
	private debugOpen = false;
	private debugFechaISO = "";
	private debugHoraHHMM = "";

	// Estado persistente de Calendario
	private calYear: number;
	private calMonth: number;
	private selectedDateISO: string;

	// Estado persistente de Tareas
	private filtroTareaEstado: "pendientes" | "todas" | "completadas" = "pendientes";
	private filtroTareaAsig = "";

	// Estado persistente de Exámenes / Evaluables
	private filtroExamenEval: EvaluacionId | "todas" = 1;
	private filtroExamenAsig = "";
	private filtroExamenEstado: "todos" | "pendientes" | "calificados" = "todos";
	private evalFiltroInicializado = false;

	// Estado persistente de Resultados
	private resultadoPeriodo: ResultadoPeriodo = 1;

	// Historial de navegación para el botón Volver
	private tabHistory: TabId[] = [];

	constructor(leaf: WorkspaceLeaf) {
		super(leaf);
		this.data = new DataService(this.app);
		const now = new Date();
		this.calYear = now.getFullYear();
		this.calMonth = now.getMonth();
		this.selectedDateISO = hoyISO();
	}

	getViewType(): string {
		return VIEW_TYPE_INSTI;
	}

	getDisplayText(): string {
		return "Agenda Instituto";
	}

	getIcon(): string {
		return "graduation-cap";
	}

	getState(): Record<string, unknown> {
		return { activeTab: this.activeTab };
	}

	async setState(state: unknown, result: ViewStateResult): Promise<void> {
		const candidate = (state as InstiViewState | null)?.activeTab;
		if (candidate && MAIN_TABS.some((t) => t.id === candidate)) {
			this.activeTab = candidate;
			if (this.ready) this.renderCurrentTab();
		}
		await super.setState(state, result);
	}

	async onOpen(): Promise<void> {
		const container = this.containerEl.children[1] as HTMLElement;
		container.empty();
		container.addClass("ins-view-container");

		const root = container.createDiv({ cls: "ins-root" });
		this.contentElArea = root.createDiv({ cls: "ins-content" });

		await this.data.ensureBaseFiles();
		const cfg = this.data.getConfig();
		if (!this.evalFiltroInicializado) {
			const auto = detectarEvaluacionPorFecha(hoyISO(), cfg.evaluaciones);
			this.filtroExamenEval = auto ?? cfg.evaluacionActual;
			this.evalFiltroInicializado = true;
		}

		this.registerEvent(
			this.app.metadataCache.on("changed", (file) => {
				const base = this.data.getBaseDir() + "/";
				if (file.path.startsWith(base)) {
					this.data.invalidateCache();
					this.renderCurrentTab();
				}
			}),
		);

		this.ready = true;
		this.renderCurrentTab();
	}

	private setActiveTab(tab: TabId, recordHistory = true): void {
		if (this.activeTab === tab) return;
		if (recordHistory) {
			this.tabHistory.push(this.activeTab);
			if (this.tabHistory.length > 20) this.tabHistory.shift();
		}
		this.activeTab = tab;
		this.renderCurrentTab();
		if (this.contentElArea) this.contentElArea.scrollTop = 0;
		this.app.workspace.requestSaveLayout();
	}

	private goBackTab(): void {
		const prev = this.tabHistory.pop();
		if (!prev) return;
		this.setActiveTab(prev, false);
	}

	private getAsignaturaMap(asignaturas: Asignatura[]): Map<string, Asignatura> {
		const map = new Map<string, Asignatura>();
		for (const a of asignaturas) map.set(a.id, a);
		return map;
	}

	private crearBadgeAsig(parent: HTMLElement, asig: Asignatura | undefined): HTMLElement {
		const badge = parent.createSpan({
			cls: "ins-asig-badge",
			text: asig ? asig.abrev || asig.nombre.slice(0, 3).toUpperCase() : "S/A",
		});
		const color = asig?.color || "#64748b";
		badge.style.setProperty("--ins-asig-c", color);
		if (asig) badge.title = asig.nombre;
		else badge.title = "Sin asignatura";
		return badge;
	}

	private renderCurrentTab(): void {
		if (!this.contentElArea) return;
		this.contentElArea.empty();

		const def = MAIN_TABS.find((t) => t.id === this.activeTab) ?? MAIN_TABS[0];
		const card = this.contentElArea.createDiv({ cls: "ins-wrapper" });
		addWatermark(card, def.iconSvg, "ins-wm-header");

		const header = card.createDiv({ cls: "ins-header" });
		const prevTab = this.tabHistory.length > 0 ? this.tabHistory[this.tabHistory.length - 1] : null;
		const prevDef = prevTab ? MAIN_TABS.find((t) => t.id === prevTab) : null;
		const backBtn = header.createEl("button", {
			cls: "ins-btn ins-btn-ghost ins-btn-sm ins-back-btn",
			attr: {
				type: "button",
				title: prevDef ? `Volver a ${prevDef.label}` : "Sin página anterior",
				"aria-label": prevDef ? `Volver a ${prevDef.label}` : "Volver",
			},
		});
		addIcon(backBtn, "back");
		if (prevDef) {
			backBtn.createSpan({ text: prevDef.label });
			backBtn.addEventListener("click", () => this.goBackTab());
		} else {
			backBtn.disabled = true;
			backBtn.addClass("is-disabled");
		}

		const title = header.createDiv({ cls: "ins-title ins-title-right" });
		title.createSpan({ cls: "ins-title-muted", text: "agenda" });
		title.createSpan({ cls: "ins-title-strong", text: def.label });

		const body = card.createDiv({ cls: "ins-body" });
		const headerActions = body.createDiv({ cls: "ins-page-actions" });

		switch (this.activeTab) {
			case "hoy":
				this.renderHoy(body, headerActions);
				break;
			case "calendario":
				this.renderCalendario(body, headerActions);
				break;
			case "tareas":
				this.renderTareas(body, headerActions);
				break;
			case "examenes":
				this.renderExamenes(body, headerActions);
				break;
			case "resultados":
				this.renderResultados(body, headerActions);
				break;
			case "asignaturas":
				this.renderAsignaturas(body, headerActions);
				break;
			case "ajustes":
				this.renderAjustes(body, headerActions);
				break;
		}
		if (headerActions.childElementCount === 0) headerActions.remove();

		const bar = card.createDiv({ cls: "ins-bottom-bar" });
		const nav = bar.createEl("nav", {
			cls: "ins-quick-nav",
			attr: { "aria-label": "Navegación Agenda Instituto" },
		});

		for (const tab of MAIN_TABS) {
			const active = tab.id === this.activeTab;
			const btn = nav.createEl("button", {
				cls: `ins-quick-nav-btn ${tab.colorClass}${active ? " is-active" : ""}`,
				attr: {
					type: "button",
					title: tab.label,
					"aria-label": tab.label,
					"aria-current": active ? "page" : "false",
				},
			});
			if (active) btn.disabled = true;
			const ico = btn.createSpan({ cls: "ins-ico" });
			ico.innerHTML = tab.iconSvg;
			btn.addEventListener("click", () => this.setActiveTab(tab.id));
		}

		const footer = bar.createDiv({ cls: "ins-credit-row" });
		footer.createSpan({ cls: "ins-credit", text: `v${PLUGIN_VERSION} · agenda-insti` });
	}

	// =========================================================================
	// 0. HOY
	// =========================================================================
	private renderHoy(body: HTMLElement, headerActions: HTMLElement): void {
		const cfg = this.data.getConfig();
		const asignaturas = this.data.getAsignaturas();
		const asigMap = this.getAsignaturaMap(asignaturas);
		const tareas = this.data.getTareas();
		const examenes = this.data.getExamenes();
		const usingDebug = Boolean(this.debugFechaISO || this.debugHoraHHMM);
		const today = this.debugFechaISO || hoyISO();
		const nowHHMM = this.debugHoraHHMM || horaActualHHMM();
		const evalActiva = detectarEvaluacionPorFecha(today, cfg.evaluaciones) ?? cfg.evaluacionActual;
		const festivoHoy = getFestivoEnFecha(today, cfg.festivos);

		const btnDebug = headerActions.createEl("button", {
			cls: `ins-btn ins-btn-sm ${usingDebug ? "ins-btn-primary" : "ins-btn-ghost"}`,
			text: usingDebug ? "Prueba ON" : "Probar",
			attr: { type: "button", title: "Probar otra fecha u hora" },
		});
		btnDebug.addEventListener("click", () => {
			this.debugOpen = !this.debugOpen;
			this.renderCurrentTab();
		});

		const btnAddT = headerActions.createEl("button", {
			cls: "ins-btn ins-btn-sm ins-btn-tinted-c2",
			text: "+ Tarea",
			attr: { type: "button" },
		});
		btnAddT.addEventListener("click", () => this.openTareaModal(null, today));

		const btnAddE = headerActions.createEl("button", {
			cls: "ins-btn ins-btn-sm ins-btn-tinted-c3",
			text: "+ Evaluable",
			attr: { type: "button" },
		});
		btnAddE.addEventListener("click", () => this.openExamenModal(null, today));

		if (this.debugOpen) {
			const dbg = body.createDiv({ cls: "ins-hoy-debug" });
			const row = dbg.createDiv({ cls: "ins-hoy-debug-row" });
			const inpFecha = row.createEl("input", {
				cls: "ins-input ins-input-sm",
				attr: { type: "date", value: this.debugFechaISO || today, "aria-label": "Fecha de prueba" },
			});
			const inpHora = row.createEl("input", {
				cls: "ins-input ins-input-sm",
				attr: { type: "time", value: this.debugHoraHHMM || nowHHMM, "aria-label": "Hora de prueba" },
			});
			const btnApply = row.createEl("button", {
				cls: "ins-btn ins-btn-sm ins-btn-primary",
				text: "Aplicar",
				attr: { type: "button" },
			});
			btnApply.addEventListener("click", () => {
				this.debugFechaISO = inpFecha.value;
				this.debugHoraHHMM = inpHora.value;
				this.renderCurrentTab();
			});
			const btnReset = row.createEl("button", {
				cls: "ins-btn ins-btn-sm ins-btn-ghost",
				text: "Ahora",
				attr: { type: "button" },
			});
			btnReset.addEventListener("click", () => {
				this.debugFechaISO = "";
				this.debugHoraHHMM = "";
				this.debugOpen = false;
				this.renderCurrentTab();
			});
		}

		// Cabecera del día
		const hero = body.createDiv({ cls: "ins-hoy-hero" });
		const heroLeft = hero.createDiv({ cls: "ins-hoy-hero-left" });
		heroLeft.createDiv({ cls: "ins-hoy-date", text: formatFechaLarga(today) });
		const metaLine = heroLeft.createDiv({ cls: "ins-hoy-meta" });
		metaLine.createSpan({ cls: "ins-pill ins-pill-soft", text: getEvalLabel(evalActiva) });
		metaLine.createSpan({ text: ` · Curso ${cfg.curso} · ${nowHHMM}` });
		if (usingDebug) {
			metaLine.createSpan({ cls: "ins-pill ins-pill-warn", text: "Modo prueba" });
		}

		if (festivoHoy) {
			const nextISO = proximoDiaLectivo(today, cfg.festivos);
			const extra = nextISO ? ` · vuelta el ${formatFechaCorta(nextISO)}` : "";
			body.createDiv({
				cls: "ins-banner-festivo",
				text: `No lectivo: ${festivoHoy.motivo}${extra}`,
			});
		}

		const cumplesHoy = getCumpleanosEnFecha(today, cfg.cumpleanos);
		for (const c of cumplesHoy) {
			const ban = body.createDiv({ cls: "ins-banner-cumple" });
			addIcon(ban, "cumpleanos");
			const edad = calcularEdadEnFecha(c.fecha, today);
			const edadTxt = edad !== null ? ` (${edad} años)` : "";
			ban.createSpan({ text: `Cumpleaños: ${c.nombre}${edadTxt}${c.nota ? ` · ${c.nota}` : ""}` });
		}

		// Clases de hoy (o próximo día lectivo)
		const cardClases = body.createDiv({ cls: "ins-hoy-card" });
		const dtHoy = parseISODate(today);
		const dowHoy = dtHoy ? dtHoy.getDay() : 0;
		const esNoLectivo = Boolean(festivoHoy) || dowHoy === 0 || dowHoy === 6;

		if (esNoLectivo) {
			const nextISO = proximoDiaLectivo(today, cfg.festivos);
			const head = cardClases.createDiv({ cls: "ins-section-head" });
			head.createDiv({ cls: "ins-section-title", text: "Clases" });
			if (nextISO) {
				head.createSpan({ cls: "ins-row-meta", text: `Próximo lectivo: ${formatFechaCorta(nextISO)}` });
			}
			cardClases.createDiv({
				cls: "ins-empty-inline",
				text: festivoHoy
					? `Hoy es día no lectivo (${festivoHoy.motivo}).`
					: "Hoy es fin de semana, no hay clases.",
			});
			if (nextISO && cfg.horario.length > 0) {
				this.renderHorarioDia(cardClases, nextISO, cfg.horario, asigMap, false, false, `Próximo día · ${formatFechaLarga(nextISO)}`);
			}
		} else {
			this.renderHorarioDia(cardClases, today, cfg.horario, asigMap, false, true, "Clases de hoy", nowHHMM);
		}

		// Tareas de hoy y atrasadas
		const cardTareas = body.createDiv({ cls: "ins-hoy-card" });
		const tHead = cardTareas.createDiv({ cls: "ins-section-head" });
		tHead.createDiv({ cls: "ins-section-title", text: "Tareas para hoy y atrasadas" });
		const linkTareas = tHead.createEl("button", {
			cls: "ins-link-btn",
			text: "Ver todas",
			attr: { type: "button" },
		});
		linkTareas.addEventListener("click", () => this.setActiveTab("tareas"));

		const tareasHoy = tareas
			.filter((t) => {
				if (t.completada) return false;
				if (tareaEnFecha(t, today)) return true;
				const d = diasHasta(t.fechaEntrega, today);
				return d !== null && d < 0;
			})
			.sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));

		if (tareasHoy.length === 0) {
			cardTareas.createDiv({ cls: "ins-empty-inline", text: "No tienes tareas pendientes para hoy ni atrasadas." });
		} else {
			const list = cardTareas.createDiv({ cls: "ins-list" });
			for (const t of tareasHoy) {
				this.renderTareaRow(list, t, asigMap);
			}
		}

		// Próximos exámenes / evaluables (hoy + 7 días)
		const cardEx = body.createDiv({ cls: "ins-hoy-card" });
		const eHead = cardEx.createDiv({ cls: "ins-section-head" });
		eHead.createDiv({ cls: "ins-section-title", text: "Próximos evaluables (7 días)" });
		const linkEx = eHead.createEl("button", {
			cls: "ins-link-btn",
			text: "Ver todos",
			attr: { type: "button" },
		});
		linkEx.addEventListener("click", () => this.setActiveTab("examenes"));

		const exProx = examenes
			.filter((e) => {
				const d = diasHasta(e.fecha, today);
				return d !== null && d >= 0 && d <= 7;
			})
			.sort((a, b) => a.fecha.localeCompare(b.fecha));

		if (exProx.length === 0) {
			cardEx.createDiv({ cls: "ins-empty-inline", text: "Sin exámenes ni entregas evaluables en los próximos 7 días." });
		} else {
			const list = cardEx.createDiv({ cls: "ins-list" });
			for (const ex of exProx) {
				this.renderExamenRow(list, ex, asigMap);
			}
		}
	}

	// =========================================================================
	// 1. CALENDARIO
	// =========================================================================
	private renderCalendario(body: HTMLElement, headerActions: HTMLElement): void {
		const cfg = this.data.getConfig();
		const asignaturas = this.data.getAsignaturas();
		const asigMap = this.getAsignaturaMap(asignaturas);
		const tareas = this.data.getTareas();
		const examenes = this.data.getExamenes();
		const today = hoyISO();

		// Fila de mes: nombre a la izquierda y control <- Hoy -> a la derecha
		const calNav = body.createDiv({ cls: "ins-cal-nav" });
		const label = calNav.createDiv({ cls: "ins-cal-month-label" });
		const nombreMes = MESES[this.calMonth];
		label.createSpan({ cls: "ins-cal-month-name", text: nombreMes });
		label.createSpan({ cls: "ins-cal-month-year", text: ` de ${this.calYear}` });

		const navGroup = calNav.createDiv({ cls: "ins-cal-ctrl" });
		const prevBtn = navGroup.createEl("button", {
			cls: "ins-icon-btn",
			attr: { type: "button", "aria-label": "Mes anterior", title: "Mes anterior" },
		});
		addIcon(prevBtn, "chevronLeft");
		prevBtn.addEventListener("click", () => {
			this.calMonth -= 1;
			if (this.calMonth < 0) {
				this.calMonth = 11;
				this.calYear -= 1;
			}
			this.renderCurrentTab();
		});

		const btnHoy = navGroup.createEl("button", {
			cls: "ins-btn ins-btn-ghost ins-btn-sm",
			text: "Hoy",
			attr: { type: "button" },
		});
		btnHoy.addEventListener("click", () => {
			const now = new Date();
			this.calYear = now.getFullYear();
			this.calMonth = now.getMonth();
			this.selectedDateISO = hoyISO();
			this.renderCurrentTab();
		});

		const nextBtn = navGroup.createEl("button", {
			cls: "ins-icon-btn",
			attr: { type: "button", "aria-label": "Mes siguiente", title: "Mes siguiente" },
		});
		addIcon(nextBtn, "chevronRight");
		nextBtn.addEventListener("click", () => {
			this.calMonth += 1;
			if (this.calMonth > 11) {
				this.calMonth = 0;
				this.calYear += 1;
			}
			this.renderCurrentTab();
		});

		// Cabecera días de la semana
		const grid = body.createDiv({ cls: "ins-cal-grid" });
		for (const d of DIAS_SEMANA_CORTOS) {
			grid.createDiv({ cls: "ins-cal-dow", text: d });
		}

		// Celdas del mes
		const cells = getMonthGrid(this.calYear, this.calMonth);
		for (const cell of cells) {
			const dayTareas = tareas.filter((t) => !t.completada && tareaEnFecha(t, cell.iso));
			const dayExamenes = examenes.filter((e) => e.fecha === cell.iso);
			const dayCumples = getCumpleanosEnFecha(cell.iso, cfg.cumpleanos);
			const festivo = getFestivoEnFecha(cell.iso, cfg.festivos);

			const cls = ["ins-cal-day"];
			if (!cell.inMonth) cls.push("is-outside");
			if (cell.iso === today) cls.push("is-today");
			if (cell.iso === this.selectedDateISO) cls.push("is-selected");
			if (festivo) cls.push("is-festivo");

			const el = grid.createEl("button", {
				cls: cls.join(" "),
				attr: { type: "button", "aria-label": cell.iso },
			});
			el.createSpan({ cls: "ins-cal-day-num", text: String(cell.day) });

			const marks = el.createDiv({ cls: "ins-cal-marks" });
			if (dayExamenes.length > 0) {
				const m = marks.createSpan({ cls: "ins-cal-mark is-examen" });
				m.title = `${dayExamenes.length} evaluable${dayExamenes.length === 1 ? "" : "s"}`;
				addIcon(m, "examen");
				if (dayExamenes.length > 1) m.createSpan({ text: String(dayExamenes.length) });
			}
			if (dayTareas.length > 0) {
				const m = marks.createSpan({ cls: "ins-cal-mark is-tarea" });
				m.title = `${dayTareas.length} tarea${dayTareas.length === 1 ? "" : "s"}`;
				addIcon(m, "tarea");
				if (dayTareas.length > 1) m.createSpan({ text: String(dayTareas.length) });
			}
			if (dayCumples.length > 0) {
				const m = marks.createSpan({ cls: "ins-cal-mark is-cumple" });
				m.title = dayCumples
					.map((c) => {
						const edad = calcularEdadEnFecha(c.fecha, cell.iso);
						return `Cumpleaños: ${c.nombre}${edad !== null ? ` (${edad} años)` : ""}`;
					})
					.join(", ");
				addIcon(m, "cumpleanos");
			}

			el.addEventListener("click", () => {
				this.selectedDateISO = cell.iso;
				const dt = parseISODate(cell.iso);
				if (dt && !cell.inMonth) {
					this.calYear = dt.getFullYear();
					this.calMonth = dt.getMonth();
				}
				this.renderCurrentTab();
			});
		}

		// Detalle del día seleccionado
		const detail = body.createDiv({ cls: "ins-day-detail" });
		const detailHead = detail.createDiv({ cls: "ins-day-detail-head" });
		const evalDia = detectarEvaluacionPorFecha(this.selectedDateISO, cfg.evaluaciones);
		const titleBox = detailHead.createDiv({ cls: "ins-day-title-box" });
		titleBox.createDiv({ cls: "ins-day-title", text: formatFechaConAnio(this.selectedDateISO) });
		if (evalDia) {
			titleBox.createSpan({ cls: "ins-pill ins-pill-soft", text: getEvalLabel(evalDia) });
		}

		const quickActs = detailHead.createDiv({ cls: "ins-day-actions" });
		const btnAddT = quickActs.createEl("button", {
			cls: "ins-btn ins-btn-sm ins-btn-tinted-c2",
			text: "+ Tarea",
			attr: { type: "button" },
		});
		btnAddT.addEventListener("click", () => this.openTareaModal(null, this.selectedDateISO));

		const btnAddE = quickActs.createEl("button", {
			cls: "ins-btn ins-btn-sm ins-btn-tinted-c3",
			text: "+ Evaluable",
			attr: { type: "button" },
		});
		btnAddE.addEventListener("click", () => this.openExamenModal(null, this.selectedDateISO));

		const festivoSel = getFestivoEnFecha(this.selectedDateISO, cfg.festivos);
		if (festivoSel) {
			detail.createDiv({
				cls: "ins-banner-festivo",
				text: `No lectivo: ${festivoSel.motivo}`,
			});
		}

		const selCumples = getCumpleanosEnFecha(this.selectedDateISO, cfg.cumpleanos);
		for (const c of selCumples) {
			const ban = detail.createDiv({ cls: "ins-banner-cumple" });
			addIcon(ban, "cumpleanos");
			const edad = calcularEdadEnFecha(c.fecha, this.selectedDateISO);
			const edadTxt = edad !== null ? ` (${edad} años)` : "";
			ban.createSpan({ text: `Cumpleaños: ${c.nombre}${edadTxt}${c.nota ? ` · ${c.nota}` : ""}` });
		}

		const selExamenes = examenes.filter((e) => e.fecha === this.selectedDateISO);
		const selTareas = tareas.filter((t) => tareaEnFecha(t, this.selectedDateISO));

		if (selExamenes.length === 0 && selTareas.length === 0) {
			detail.createDiv({ cls: "ins-empty-inline", text: "Sin tareas ni evaluables para este día." });
		} else {
			const list = detail.createDiv({ cls: "ins-list" });
			for (const ex of selExamenes) {
				this.renderExamenRow(list, ex, asigMap, true);
			}
			for (const t of selTareas) {
				this.renderTareaRow(list, t, asigMap, true);
			}
		}

		// Horario del día seleccionado
		this.renderHorarioDia(detail, this.selectedDateISO, cfg.horario, asigMap, Boolean(festivoSel));
	}

	private renderHorarioDia(
		parent: HTMLElement,
		iso: string,
		horario: import("../types").BloqueHorario[],
		asigMap: Map<string, Asignatura>,
		esFestivo: boolean,
		highlightNow = false,
		titulo = "Horario del día",
		horaRefHHMM?: string,
	): void {
		const box = parent.createDiv({ cls: "ins-horario-box" });
		box.createDiv({ cls: "ins-horario-head", text: titulo });

		if (esFestivo) {
			box.createDiv({ cls: "ins-empty-inline", text: "Sin clases (día no lectivo / vacaciones)." });
			return;
		}

		const dt = parseISODate(iso);
		const dow = dt ? dt.getDay() : 0; // 0=dom, 6=sab
		if (dow === 0 || dow === 6) {
			box.createDiv({ cls: "ins-empty-inline", text: "Sin clases (fin de semana)." });
			return;
		}

		if (horario.length === 0) {
			box.createDiv({
				cls: "ins-empty-inline",
				text: "Horario no cargado. Puedes cargarlo desde Ajustes.",
			});
			return;
		}

		const bloques = horario.filter((b) => b.dia === dow);
		if (bloques.length === 0) {
			box.createDiv({ cls: "ins-empty-inline", text: "Sin clases programadas." });
			return;
		}

		const nowHHMM = highlightNow ? (horaRefHHMM || horaActualHHMM()) : "";
		let nextMarked = false;

		const list = box.createDiv({ cls: "ins-horario-list" });
		for (const b of bloques) {
			const isNow = highlightNow && nowHHMM >= b.inicio && nowHHMM < b.fin;
			const isNext = highlightNow && !isNow && !nextMarked && nowHHMM < b.inicio && !b.esDescanso;
			if (isNext) nextMarked = true;

			const cls = ["ins-horario-row"];
			if (b.esDescanso) cls.push("is-descanso");
			if (isNow) cls.push("is-now");
			if (isNext) cls.push("is-next");

			const row = list.createDiv({ cls: cls.join(" ") });
			if (!b.esDescanso) {
				const asigColor = (b.asignaturaId ? asigMap.get(b.asignaturaId)?.color : undefined) || "#64748b";
				row.style.setProperty("--ins-asig-c", asigColor);
			}
			row.createSpan({ cls: "ins-horario-time", text: `${b.inicio}–${b.fin}` });
			if (b.esDescanso) {
				row.createSpan({ cls: "ins-horario-label", text: b.etiqueta || "DESCANSO" });
			} else {
				const asig = b.asignaturaId ? asigMap.get(b.asignaturaId) : undefined;
				this.crearBadgeAsig(row, asig);
				row.createSpan({
					cls: "ins-horario-label",
					text: asig?.nombre ?? b.etiqueta ?? "Sin asignatura",
				});
			}
			if (isNow) {
				row.createSpan({ cls: "ins-horario-tag is-now", text: "Ahora" });
			} else if (isNext) {
				row.createSpan({ cls: "ins-horario-tag", text: "Siguiente" });
			}
		}
	}

	// =========================================================================
	// 2. TAREAS
	// =========================================================================
	private renderTareas(body: HTMLElement, headerActions: HTMLElement): void {
		const asignaturas = this.data.getAsignaturas();
		const asigMap = this.getAsignaturaMap(asignaturas);
		const todas = this.data.getTareas();

		const addBtn = headerActions.createEl("button", {
			cls: "ins-btn ins-btn-primary ins-btn-sm",
			attr: { type: "button" },
		});
		addIcon(addBtn, "plus");
		addBtn.createSpan({ text: "Nueva" });
		addBtn.addEventListener("click", () => this.openTareaModal(null, hoyISO()));

		// Filtros
		const filters = body.createDiv({ cls: "ins-filters" });
		const seg = filters.createDiv({ cls: "ins-segmented" });
		const estados: Array<{ id: "pendientes" | "todas" | "completadas"; label: string }> = [
			{ id: "pendientes", label: "Pendientes" },
			{ id: "todas", label: "Todas" },
			{ id: "completadas", label: "Hechas" },
		];
		for (const est of estados) {
			const b = seg.createEl("button", {
				cls: `ins-seg-btn${this.filtroTareaEstado === est.id ? " is-active" : ""}`,
				text: est.label,
				attr: { type: "button" },
			});
			b.addEventListener("click", () => {
				this.filtroTareaEstado = est.id;
				this.renderCurrentTab();
			});
		}

		crearSelectorAsignatura({
			parent: filters,
			asignaturas,
			value: this.filtroTareaAsig,
			emptyLabel: "Todas",
			showName: false,
			onChange: (val) => {
				this.filtroTareaAsig = val;
				this.renderCurrentTab();
			},
		});

		const filtradas = todas
			.filter((t) => {
				if (this.filtroTareaEstado === "pendientes" && t.completada) return false;
				if (this.filtroTareaEstado === "completadas" && !t.completada) return false;
				if (this.filtroTareaAsig && t.asignaturaId !== this.filtroTareaAsig) return false;
				return true;
			})
			.sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));

		if (filtradas.length === 0) {
			body.createDiv({ cls: "ins-placeholder", text: "No hay tareas con estos filtros." });
			return;
		}

		const today = hoyISO();
		const grupos: Array<{ titulo: string; cls?: string; items: Tarea[] }> = [
			{ titulo: "Atrasadas", cls: "is-danger", items: [] },
			{ titulo: "Hoy", cls: "is-accent", items: [] },
			{ titulo: "Próximos 7 días", items: [] },
			{ titulo: "Más adelante", items: [] },
			{ titulo: "Completadas", cls: "is-muted", items: [] },
		];

		for (const t of filtradas) {
			if (t.completada) {
				grupos[4].items.push(t);
				continue;
			}
			const d = diasHasta(t.fechaEntrega, today);
			if (d !== null && d < 0) grupos[0].items.push(t);
			else if (d === 0) grupos[1].items.push(t);
			else if (d !== null && d <= 7) grupos[2].items.push(t);
			else grupos[3].items.push(t);
		}

		for (const g of grupos) {
			if (g.items.length === 0) continue;
			const sec = body.createDiv({ cls: "ins-group" });
			const gHead = sec.createDiv({ cls: `ins-group-head ${g.cls ?? ""}`.trim() });
			gHead.createSpan({ text: g.titulo });
			gHead.createSpan({ cls: "ins-group-count", text: String(g.items.length) });
			const list = sec.createDiv({ cls: "ins-list" });
			for (const t of g.items) {
				this.renderTareaRow(list, t, asigMap);
			}
		}
	}

	private renderTareaRow(
		parent: HTMLElement,
		t: Tarea,
		asigMap: Map<string, Asignatura>,
		showTypeIcon = false,
	): void {
		const row = parent.createDiv({ cls: `ins-row${t.completada ? " is-done" : ""}` });

		const checkBtn = row.createEl("button", {
			cls: `ins-check-btn${t.completada ? " is-checked" : ""}`,
			attr: {
				type: "button",
				"aria-label": t.completada ? "Marcar como pendiente" : "Completar tarea",
			},
		});
		if (t.completada) addIcon(checkBtn, "check");
		checkBtn.addEventListener("click", async () => {
			await this.data.toggleTarea(t.id);
			this.renderCurrentTab();
		});

		const main = row.createDiv({ cls: "ins-row-main" });
		const top = main.createDiv({ cls: "ins-row-top" });
		if (showTypeIcon) {
			addIcon(top, "tarea", "ins-row-type-ico is-tarea");
		}
		this.crearBadgeAsig(top, asigMap.get(t.asignaturaId));
		top.createSpan({ cls: "ins-row-title", text: t.titulo });

		const meta = main.createDiv({ cls: "ins-row-meta" });
		const d = diasHasta(t.fechaEntrega);
		const fechaTxt =
			t.fechaInicio && t.fechaInicio < t.fechaEntrega
				? `${formatFechaCorta(t.fechaInicio)} – ${formatFechaCorta(t.fechaEntrega)}`
				: t.fechaEntrega
					? formatFechaCorta(t.fechaEntrega)
					: "Sin fecha";
		let rel = "";
		if (!t.completada && d !== null) {
			if (d < 0) rel = ` · hace ${Math.abs(d)}d`;
			else if (d === 0) rel = " · hoy";
			else if (d === 1) rel = " · mañana";
		}
		meta.createSpan({ text: `${fechaTxt}${rel}` });
		if (t.nota) meta.createSpan({ text: ` · ${t.nota}` });

		const actions = row.createDiv({ cls: "ins-row-actions" });
		const editBtn = actions.createEl("button", {
			cls: "ins-icon-btn",
			attr: { type: "button", title: "Editar", "aria-label": "Editar" },
		});
		addIcon(editBtn, "pencil");
		editBtn.addEventListener("click", () => this.openTareaModal(t));

		const delBtn = actions.createEl("button", {
			cls: "ins-icon-btn is-danger",
			attr: { type: "button", title: "Borrar", "aria-label": "Borrar" },
		});
		addIcon(delBtn, "trash");
		bindConfirmButton(delBtn, async () => {
			await this.data.deleteTarea(t.id);
			this.renderCurrentTab();
		});
	}

	// =========================================================================
	// 3. EXÁMENES / EVALUABLES Y NOTAS
	// =========================================================================
	private renderExamenes(body: HTMLElement, headerActions: HTMLElement): void {
		const asignaturas = this.data.getAsignaturas();
		const asigMap = this.getAsignaturaMap(asignaturas);
		const todos = this.data.getExamenes();

		const addBtn = headerActions.createEl("button", {
			cls: "ins-btn ins-btn-primary ins-btn-sm",
			attr: { type: "button" },
		});
		addIcon(addBtn, "plus");
		addBtn.createSpan({ text: "Nuevo" });
		addBtn.addEventListener("click", () => this.openExamenModal(null, hoyISO()));

		// Selector de evaluaciones (1, 2, 3, Final, Rec., Extra, Todas)
		const evalBar = body.createDiv({ cls: "ins-chip-row" });
		for (const ev of EVALUACIONES) {
			const chip = evalBar.createEl("button", {
				cls: `ins-chip${this.filtroExamenEval === ev.id ? " is-active" : ""}`,
				text: ev.shortLabel,
				attr: { type: "button", title: ev.label },
			});
			chip.addEventListener("click", () => {
				this.filtroExamenEval = ev.id;
				this.renderCurrentTab();
			});
		}
		const allChip = evalBar.createEl("button", {
			cls: `ins-chip${this.filtroExamenEval === "todas" ? " is-active" : ""}`,
			text: "Todas",
			attr: { type: "button" },
		});
		allChip.addEventListener("click", () => {
			this.filtroExamenEval = "todas";
			this.renderCurrentTab();
		});

		// Filtros secundarios
		const filters = body.createDiv({ cls: "ins-filters" });
		crearSelectorAsignatura({
			parent: filters,
			asignaturas,
			value: this.filtroExamenAsig,
			emptyLabel: "Todas",
			showName: false,
			onChange: (val) => {
				this.filtroExamenAsig = val;
				this.renderCurrentTab();
			},
		});

		const selectEst = filters.createEl("select", { cls: "ins-select" });
		for (const [val, txt] of [
			["todos", "Todos"],
			["pendientes", "Sin nota"],
			["calificados", "Calificados"],
		] as const) {
			const opt = selectEst.createEl("option", { value: val, text: txt });
			if (this.filtroExamenEstado === val) opt.selected = true;
		}
		selectEst.addEventListener("change", () => {
			this.filtroExamenEstado = selectEst.value as "todos" | "pendientes" | "calificados";
			this.renderCurrentTab();
		});

		// Base para resumen de media (ignora el filtro "Sin nota / Calificados" para reflejar el cálculo real)
		const baseMedia = todos.filter((e) => {
			if (this.filtroExamenEval !== "todas" && e.evaluacion !== this.filtroExamenEval) return false;
			if (this.filtroExamenAsig && e.asignaturaId !== this.filtroExamenAsig) return false;
			return true;
		});

		const resumen = calcularMedia(baseMedia);
		const totalPeso = sumaPesos(baseMedia, true);

		const summary = body.createDiv({ cls: "ins-summary-card" });
		const sumLeft = summary.createDiv({ cls: "ins-summary-left" });
		const scopeLabel =
			this.filtroExamenEval === "todas" ? "Media global" : `Media · ${getEvalLabel(this.filtroExamenEval)}`;
		sumLeft.createDiv({ cls: "ins-summary-label", text: scopeLabel });
		sumLeft.createDiv({
			cls: "ins-summary-sub",
			text: `${resumen.contados} calificados · Peso asignado: ${totalPeso}%`,
		});

		const sumRight = summary.createDiv({ cls: "ins-summary-right" });
		const mediaVal = sumRight.createDiv({
			cls: `ins-summary-value${resumen.aprobado === true ? " is-pass" : resumen.aprobado === false ? " is-fail" : ""}`,
			text: formatearNota(resumen.media),
		});
		mediaVal.title = "Media ponderada con 1 decimal";
		if (resumen.notaEntera !== null) {
			sumRight.createSpan({
				cls: `ins-boletin-pill${resumen.aprobado ? " is-pass" : " is-fail"}`,
				text: `Boletín: ${resumen.notaEntera}`,
			});
		}

		// Aviso si en una asignatura y evaluación concreta los pesos no suman 100
		if (this.filtroExamenAsig && this.filtroExamenEval !== "todas" && totalPeso > 0 && totalPeso !== 100) {
			body.createDiv({
				cls: "ins-hint-warn",
				text: `Los pesos que cuentan para media suman ${totalPeso}% (la media se normaliza sobre el peso calificado).`,
			});
		}

		const filtrados = baseMedia
			.filter((e) => {
				const tieneNota = e.calificacion !== null && e.calificacion !== undefined;
				if (this.filtroExamenEstado === "pendientes" && tieneNota) return false;
				if (this.filtroExamenEstado === "calificados" && !tieneNota) return false;
				return true;
			})
			.sort((a, b) => a.fecha.localeCompare(b.fecha));

		if (filtrados.length === 0) {
			body.createDiv({ cls: "ins-placeholder", text: "No hay exámenes ni evaluables en esta vista." });
			return;
		}

		const list = body.createDiv({ cls: "ins-list" });
		for (const ex of filtrados) {
			this.renderExamenRow(list, ex, asigMap);
		}
	}

	private renderExamenRow(
		parent: HTMLElement,
		ex: Examen,
		asigMap: Map<string, Asignatura>,
		showTypeIcon = false,
	): void {
		const row = parent.createDiv({ cls: "ins-row" });

		const main = row.createDiv({ cls: "ins-row-main" });
		const top = main.createDiv({ cls: "ins-row-top" });
		if (showTypeIcon) {
			addIcon(top, "examen", "ins-row-type-ico is-examen");
		}
		this.crearBadgeAsig(top, asigMap.get(ex.asignaturaId));
		top.createSpan({ cls: "ins-row-title", text: ex.titulo });

		const meta = main.createDiv({ cls: "ins-row-meta" });
		meta.createSpan({ text: `${getTipoEvaluableLabel(ex.tipo)} · ${formatFechaCorta(ex.fecha)}` });
		meta.createSpan({ text: ` · ${getEvalLabel(ex.evaluacion, true)}` });
		meta.createSpan({ text: ` · ${ex.peso}%` });
		if (!ex.contarParaMedia) {
			meta.createSpan({ cls: "ins-pill ins-pill-muted", text: "No media" });
		}

		const gradeBox = row.createDiv({ cls: "ins-grade-box" });
		const aprobado = esAprobado(ex.calificacion);
		const gradeText = formatearNota(ex.calificacion);
		const gradeBadge = gradeBox.createSpan({
			cls: `ins-grade-pill${aprobado === true ? " is-pass" : aprobado === false ? " is-fail" : ""}`,
			text: gradeText,
		});
		gradeBadge.title = "Pulsa para editar nota";
		gradeBadge.addEventListener("click", () => this.openExamenModal(ex));

		const actions = row.createDiv({ cls: "ins-row-actions" });
		const editBtn = actions.createEl("button", {
			cls: "ins-icon-btn",
			attr: { type: "button", title: "Editar", "aria-label": "Editar" },
		});
		addIcon(editBtn, "pencil");
		editBtn.addEventListener("click", () => this.openExamenModal(ex));

		const delBtn = actions.createEl("button", {
			cls: "ins-icon-btn is-danger",
			attr: { type: "button", title: "Borrar", "aria-label": "Borrar" },
		});
		addIcon(delBtn, "trash");
		bindConfirmButton(delBtn, async () => {
			await this.data.deleteExamen(ex.id);
			this.renderCurrentTab();
		});
	}

	// =========================================================================
	// 3.5 RESULTADOS (NOTAS MEDIAS POR ASIGNATURA Y CURSO)
	// =========================================================================
	private renderResultados(body: HTMLElement, _headerActions: HTMLElement): void {
		const cfg = this.data.getConfig();
		const asignaturas = this.data.getAsignaturas();
		const resultados = this.data.getResultados(cfg.curso);
		const fileName = this.data.getResultadosFileName(cfg.curso);

		// Botones de periodo: 1ª / 2ª / 3ª / Final
		const seg = body.createDiv({ cls: "ins-segmented ins-resultados-tabs" });
		for (const p of RESULTADO_PERIODOS) {
			const b = seg.createEl("button", {
				cls: `ins-seg-btn${this.resultadoPeriodo === p.id ? " is-active" : ""}`,
				text: p.shortLabel,
				attr: { type: "button", title: p.label },
			});
			b.addEventListener("click", () => {
				this.resultadoPeriodo = p.id;
				this.renderCurrentTab();
			});
		}

		// Cálculo de media general de las notas introducidas en este periodo
		const notasPeriodo = resultados
			.filter((r) => r.periodo === this.resultadoPeriodo && r.nota !== null)
			.map((r) => r.nota as number);
		const mediaGen =
			notasPeriodo.length > 0
				? Math.round((notasPeriodo.reduce((acc, v) => acc + v, 0) / notasPeriodo.length) * 10) / 10
				: null;
		const aprobadoGen = esAprobado(mediaGen);

		const summary = body.createDiv({ cls: "ins-summary-card" });
		const sLeft = summary.createDiv({ cls: "ins-summary-left" });
		const pLabel = RESULTADO_PERIODOS.find((p) => p.id === this.resultadoPeriodo)?.label ?? "";
		sLeft.createDiv({ cls: "ins-summary-label", text: `Media general · ${pLabel}` });
		sLeft.createDiv({
			cls: "ins-summary-sub",
			text: `Curso ${cfg.curso} · ${fileName} · ${notasPeriodo.length}/${asignaturas.length} notas`,
		});

		const sRight = summary.createDiv({ cls: "ins-summary-right" });
		sRight.createDiv({
			cls: `ins-summary-value${aprobadoGen === true ? " is-pass" : aprobadoGen === false ? " is-fail" : ""}`,
			text: formatearNota(mediaGen),
		});
		if (mediaGen !== null) {
			sRight.createSpan({
				cls: `ins-boletin-pill${aprobadoGen ? " is-pass" : " is-fail"}`,
				text: `Boletín: ${Math.round(mediaGen)}`,
			});
		}

		if (asignaturas.length === 0) {
			body.createDiv({
				cls: "ins-placeholder",
				text: "Añade asignaturas para poder apuntar tus resultados.",
			});
			return;
		}

		const list = body.createDiv({ cls: "ins-resultados-list" });
		for (const a of asignaturas) {
			const existing = resultados.find(
				(r) => r.asignaturaId === a.id && r.periodo === this.resultadoPeriodo,
			);
			const card = list.createDiv({ cls: "ins-resultado-card" });
			card.style.setProperty("--ins-asig-c", a.color);

			this.crearBadgeAsig(card, a);
			const name = card.createDiv({ cls: "ins-resultado-name", text: a.nombre });
			name.title = a.nombre;

			const inp = card.createEl("input", {
				cls: "ins-input ins-resultado-input",
				attr: {
					type: "number",
					min: "0",
					max: "10",
					step: "0.1",
					placeholder: "—",
					value:
						existing && existing.nota !== null && existing.nota !== undefined
							? String(existing.nota)
							: "",
					"aria-label": `Nota de ${a.nombre}`,
				},
			});

			const bol = card.createSpan({ cls: "ins-resultado-bol" });
			const updateBol = (val: number | null) => {
				bol.className = "ins-resultado-bol";
				if (val === null) {
					bol.setText("—");
					return;
				}
				bol.setText(String(Math.round(val)));
				bol.addClass(val >= 5 ? "is-pass" : "is-fail");
			};
			updateBol(existing?.nota ?? null);

			inp.addEventListener("change", async () => {
				const raw = inp.value.trim().replace(",", ".");
				if (raw === "") {
					await this.data.setResultado(cfg.curso, a.id, this.resultadoPeriodo, null);
					updateBol(null);
					this.renderCurrentTab();
					return;
				}
				const n = Number(raw);
				if (!Number.isFinite(n) || n < 0 || n > 10) {
					new Notice("La nota debe estar entre 0 y 10.");
					return;
				}
				const rounded = Math.round(n * 10) / 10;
				await this.data.setResultado(cfg.curso, a.id, this.resultadoPeriodo, rounded);
				updateBol(rounded);
				this.renderCurrentTab();
			});
		}
	}

	// =========================================================================
	// 4. ASIGNATURAS
	// =========================================================================
	private renderAsignaturas(body: HTMLElement, headerActions: HTMLElement): void {
		const cfg = this.data.getConfig();
		const asignaturas = this.data.getAsignaturas();
		const tareas = this.data.getTareas();
		const examenes = this.data.getExamenes();
		const today = hoyISO();
		const evalActiva = detectarEvaluacionPorFecha(today, cfg.evaluaciones) ?? cfg.evaluacionActual;

		const addBtn = headerActions.createEl("button", {
			cls: "ins-btn ins-btn-primary ins-btn-sm",
			attr: { type: "button" },
		});
		addIcon(addBtn, "plus");
		addBtn.createSpan({ text: "Nueva" });
		addBtn.addEventListener("click", () => this.openAsignaturaModal(null));

		if (asignaturas.length === 0) {
			body.createDiv({
				cls: "ins-placeholder",
				text: "Añade tus asignaturas para organizar tareas, exámenes y medias.",
			});
			return;
		}

		const grid = body.createDiv({ cls: "ins-asig-grid" });
		for (const a of asignaturas) {
			const card = grid.createDiv({ cls: "ins-asig-card" });
			card.style.setProperty("--ins-asig-c", a.color);

			const top = card.createDiv({ cls: "ins-asig-card-top" });
			this.crearBadgeAsig(top, a);
			const titleBox = top.createDiv({ cls: "ins-asig-card-title" });
			titleBox.createDiv({ cls: "ins-asig-name", text: a.nombre });
			const subParts = [a.profesor, a.aula].filter(Boolean);
			if (subParts.length > 0) {
				titleBox.createDiv({ cls: "ins-asig-sub", text: subParts.join(" · ") });
			}

			const actions = top.createDiv({ cls: "ins-row-actions" });
			const editBtn = actions.createEl("button", {
				cls: "ins-icon-btn",
				attr: { type: "button", title: "Editar", "aria-label": "Editar" },
			});
			addIcon(editBtn, "pencil");
			editBtn.addEventListener("click", () => this.openAsignaturaModal(a));

			const delBtn = actions.createEl("button", {
				cls: "ins-icon-btn is-danger",
				attr: { type: "button", title: "Borrar", "aria-label": "Borrar" },
			});
			addIcon(delBtn, "trash");
			bindConfirmButton(delBtn, async () => {
				const usadas =
					tareas.filter((t) => t.asignaturaId === a.id).length +
					examenes.filter((e) => e.asignaturaId === a.id).length;
				await this.data.deleteAsignatura(a.id);
				if (usadas > 0) {
					new Notice(`Asignatura eliminada. ${usadas} elemento(s) quedan como «S/A».`);
				}
				this.renderCurrentTab();
			});

			const pend = tareas.filter((t) => t.asignaturaId === a.id && !t.completada).length;
			const proxEx = examenes
				.filter((e) => e.asignaturaId === a.id && e.fecha >= today)
				.sort((x, y) => x.fecha.localeCompare(y.fecha))[0];
			const mediaEv = calcularMedia(
				examenes.filter((e) => e.asignaturaId === a.id && e.evaluacion === evalActiva),
			);

			const stats = card.createDiv({ cls: "ins-asig-stats" });
			stats.createSpan({ text: `${pend} tarea${pend === 1 ? "" : "s"} pend.` });
			stats.createSpan({
				text: proxEx ? `Próx.: ${formatFechaCorta(proxEx.fecha)}` : "Sin próx. examen",
			});

			const mediaBox = stats.createSpan({
				cls: `ins-asig-media${mediaEv.aprobado === true ? " is-pass" : mediaEv.aprobado === false ? " is-fail" : ""}`,
			});
			if (mediaEv.media !== null) {
				mediaBox.setText(`${getEvalLabel(evalActiva, true)}: ${formatearNota(mediaEv.media)} (${mediaEv.notaEntera})`);
			} else {
				mediaBox.setText(`${getEvalLabel(evalActiva, true)}: —`);
			}
		}
	}

	// =========================================================================
	// 5. AJUSTES
	// =========================================================================
	private renderAjustes(body: HTMLElement, _headerActions: HTMLElement): void {
		const cfg = this.data.getConfig();

		// Curso y evaluación activa
		const secCurso = body.createDiv({ cls: "ins-settings-card" });
		const cursoHead = secCurso.createDiv({ cls: "ins-section-head" });
		cursoHead.createDiv({ cls: "ins-section-title", text: "Curso escolar" });
		const cursosDisp = this.data.getCursosDisponibles();
		if (cursosDisp.length > 1) {
			const selCursoActivo = cursoHead.createEl("select", { cls: "ins-select ins-input-sm" });
			selCursoActivo.style.width = "auto";
			for (const c of cursosDisp) {
				const opt = selCursoActivo.createEl("option", { value: c, text: c });
				if (c === cfg.curso) opt.selected = true;
			}
			selCursoActivo.addEventListener("change", () => {
				this.data.setActiveCurso(selCursoActivo.value);
				this.renderCurrentTab();
			});
		}

		const rowCurso = secCurso.createDiv({ cls: "ins-form-row-2" });
		const fgCurso = rowCurso.createDiv({ cls: "ins-field" });
		fgCurso.createEl("label", { text: "Curso" });
		const inpCurso = fgCurso.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "2026-2027", value: cfg.curso },
		});

		const fgEval = rowCurso.createDiv({ cls: "ins-field" });
		fgEval.createEl("label", { text: "Evaluación activa" });
		const selEval = fgEval.createEl("select", { cls: "ins-select" });
		for (const ev of EVALUACIONES) {
			const opt = selEval.createEl("option", { value: String(ev.id), text: ev.label });
			if (ev.id === cfg.evaluacionActual) opt.selected = true;
		}

		// Fechas por evaluación
		const secEvals = body.createDiv({ cls: "ins-settings-card" });
		secEvals.createDiv({ cls: "ins-section-title", text: "Fechas de evaluaciones" });
		const evalInputs: Array<{ id: EvaluacionId; inicio: HTMLInputElement; fin: HTMLInputElement }> = [];

		for (const evMeta of EVALUACIONES) {
			const evCfg = cfg.evaluaciones.find((e) => e.id === evMeta.id) ?? {
				id: evMeta.id,
				inicio: "",
				fin: "",
			};
			const row = secEvals.createDiv({ cls: "ins-eval-date-row" });
			row.createSpan({ cls: "ins-eval-date-label", text: evMeta.shortLabel });
			const inpIni = row.createEl("input", {
				cls: "ins-input ins-input-sm",
				attr: { type: "date", value: evCfg.inicio, "aria-label": `${evMeta.label} inicio` },
			});
			row.createSpan({ cls: "ins-eval-date-sep", text: "–" });
			const inpFin = row.createEl("input", {
				cls: "ins-input ins-input-sm",
				attr: { type: "date", value: evCfg.fin, "aria-label": `${evMeta.label} fin` },
			});
			evalInputs.push({ id: evMeta.id, inicio: inpIni, fin: inpFin });
		}

		const saveRow = secEvals.createDiv({ cls: "ins-settings-save-row" });
		const saveBtn = saveRow.createEl("button", {
			cls: "ins-btn ins-btn-primary ins-btn-sm",
			text: "Guardar curso y fechas",
			attr: { type: "button" },
		});
		saveBtn.addEventListener("click", async () => {
			const rawEval = selEval.value;
			const parsedEval: EvaluacionId =
				rawEval === "1" || rawEval === "2" || rawEval === "3"
					? (Number(rawEval) as 1 | 2 | 3)
					: (rawEval as EvaluacionId);

			await this.data.updateConfig({
				curso: inpCurso.value.trim() || cfg.curso,
				evaluacionActual: parsedEval,
				evaluaciones: evalInputs.map((x) => ({
					id: x.id,
					inicio: x.inicio.value,
					fin: x.fin.value,
				})),
			});
			new Notice("Configuración guardada.");
			this.renderCurrentTab();
		});

		// Festivos y vacaciones
		const secFest = body.createDiv({ cls: "ins-settings-card" });
		const festHead = secFest.createDiv({ cls: "ins-section-head" });
		festHead.createDiv({ cls: "ins-section-title", text: "Festivos y vacaciones" });
		const addFestBtn = festHead.createEl("button", {
			cls: "ins-btn ins-btn-sm ins-btn-ghost",
			attr: { type: "button" },
		});
		addIcon(addFestBtn, "plus");
		addFestBtn.createSpan({ text: "Añadir" });
		addFestBtn.addEventListener("click", () => this.openFestivoModal(null));

		if (cfg.festivos.length === 0) {
			secFest.createDiv({ cls: "ins-empty-inline", text: "No hay festivos ni rangos configurados." });
		} else {
			const list = secFest.createDiv({ cls: "ins-list" });
			for (const f of cfg.festivos) {
				const row = list.createDiv({ cls: "ins-row is-compact" });
				const main = row.createDiv({ cls: "ins-row-main" });
				main.createDiv({ cls: "ins-row-title", text: f.motivo });
				const rango =
					f.fin && f.fin > f.inicio
						? `${formatFechaCorta(f.inicio)} – ${formatFechaCorta(f.fin)}`
						: formatFechaConAnio(f.inicio);
				main.createDiv({ cls: "ins-row-meta", text: rango });

				const actions = row.createDiv({ cls: "ins-row-actions" });
				const editBtn = actions.createEl("button", {
					cls: "ins-icon-btn",
					attr: { type: "button", title: "Editar" },
				});
				addIcon(editBtn, "pencil");
				editBtn.addEventListener("click", () => this.openFestivoModal(f));

				const delBtn = actions.createEl("button", {
					cls: "ins-icon-btn is-danger",
					attr: { type: "button", title: "Borrar" },
				});
				addIcon(delBtn, "trash");
				bindConfirmButton(delBtn, async () => {
					await this.data.deleteFestivo(f.id);
					this.renderCurrentTab();
				});
			}
		}

		// Cumpleaños
		const secCumples = body.createDiv({ cls: "ins-settings-card" });
		const cumplesHead = secCumples.createDiv({ cls: "ins-section-head" });
		cumplesHead.createDiv({ cls: "ins-section-title", text: "Cumpleaños" });
		const addCumpleBtn = cumplesHead.createEl("button", {
			cls: "ins-btn ins-btn-sm ins-btn-ghost",
			attr: { type: "button" },
		});
		addIcon(addCumpleBtn, "plus");
		addCumpleBtn.createSpan({ text: "Añadir" });
		addCumpleBtn.addEventListener("click", () => this.openCumpleanosModal(null));

		if (cfg.cumpleanos.length === 0) {
			secCumples.createDiv({ cls: "ins-empty-inline", text: "No hay cumpleaños guardados." });
		} else {
			const list = secCumples.createDiv({ cls: "ins-list" });
			for (const c of cfg.cumpleanos) {
				const row = list.createDiv({ cls: "ins-row is-compact" });
				addIcon(row, "cumpleanos", "ins-row-type-ico is-cumple");
				const main = row.createDiv({ cls: "ins-row-main" });
				main.createDiv({ cls: "ins-row-title", text: c.nombre });
				const edadRef = calcularEdadEnFecha(c.fecha, hoyISO());
				const edadTxt = edadRef !== null ? ` · cumple ${edadRef} años` : "";
				main.createDiv({
					cls: "ins-row-meta",
					text: `${formatFechaConAnio(c.fecha)}${edadTxt}${c.nota ? ` · ${c.nota}` : ""}`,
				});

				const actions = row.createDiv({ cls: "ins-row-actions" });
				const editBtn = actions.createEl("button", {
					cls: "ins-icon-btn",
					attr: { type: "button", title: "Editar" },
				});
				addIcon(editBtn, "pencil");
				editBtn.addEventListener("click", () => this.openCumpleanosModal(c));

				const delBtn = actions.createEl("button", {
					cls: "ins-icon-btn is-danger",
					attr: { type: "button", title: "Borrar" },
				});
				addIcon(delBtn, "trash");
				bindConfirmButton(delBtn, async () => {
					await this.data.deleteCumpleanos(c.id);
					this.renderCurrentTab();
				});
			}
		}

		// Horario semanal
		const secHor = body.createDiv({ cls: "ins-settings-card" });
		secHor.createDiv({ cls: "ins-section-title", text: "Horario semanal" });
		secHor.createDiv({
			cls: "ins-row-meta",
			text:
				cfg.horario.length > 0
					? `${cfg.horario.filter((b) => !b.esDescanso).length} horas lectivas cargadas para ${cfg.curso}.`
					: "Aún no hay horario cargado para este curso.",
		});
		const horActions = secHor.createDiv({ cls: "ins-settings-actions-row" });
		const presetBtn = horActions.createEl("button", {
			cls: "ins-btn ins-btn-primary ins-btn-sm",
			text: cfg.horario.length > 0 ? "Recargar horario 2026-2027" : "Cargar horario 2026-2027",
			attr: { type: "button" },
		});
		presetBtn.addEventListener("click", async () => {
			const res = await this.data.aplicarPreset2627();
			new Notice(
				`Horario 2026-2027 aplicado (${res.asigCreadas} asignaturas nuevas, festivos de Fuenlabrada).`,
			);
			this.renderCurrentTab();
		});

		if (cfg.horario.length > 0) {
			const clearHorBtn = horActions.createEl("button", {
				cls: "ins-btn ins-btn-ghost ins-btn-sm",
				text: "Vaciar horario",
				attr: { type: "button" },
			});
			bindConfirmButton(clearHorBtn, async () => {
				await this.data.saveHorario([]);
				new Notice("Horario vaciado.");
				this.renderCurrentTab();
			});
		}

		// Nuevo curso (ej. 2027-2028)
		const secNuevoCurso = body.createDiv({ cls: "ins-settings-card" });
		secNuevoCurso.createDiv({ cls: "ins-section-title", text: "Crear nuevo curso escolar" });
		const nextYearMatch = /^(\d{4})-(\d{4})$/.exec(cfg.curso);
		const suggestedNext = nextYearMatch
			? `${Number(nextYearMatch[1]) + 1}-${Number(nextYearMatch[2]) + 1}`
			: "2027-2028";
		secNuevoCurso.createDiv({
			cls: "ins-row-meta",
			text: `Crea ${this.data.getConfigFileName(suggestedNext)} y ${this.data.getResultadosFileName(suggestedNext)} con sus nuevas fechas sin tocar ${cfg.curso} ni Contactos.md.`,
		});
		const nuevoActions = secNuevoCurso.createDiv({ cls: "ins-settings-actions-row" });
		const btnNuevoCurso = nuevoActions.createEl("button", {
			cls: "ins-btn ins-btn-primary ins-btn-sm",
			text: `Crear curso ${suggestedNext}`,
			attr: { type: "button" },
		});
		btnNuevoCurso.addEventListener("click", () => this.openNuevoCursoModal(suggestedNext));

		// Datos en bóveda
		const secData = body.createDiv({ cls: "ins-settings-card" });
		secData.createDiv({ cls: "ins-section-title", text: "Datos en la bóveda" });
		secData.createDiv({
			cls: "ins-row-meta",
			text: `Carpeta: ${this.data.getBaseDir()}/ (${this.data.getConfigFileName(cfg.curso)}, Contactos.md, Asignaturas.md, Tareas.md, Examenes.md, ${this.data.getResultadosFileName(cfg.curso)})`,
		});
		const reloadBtn = secData.createEl("button", {
			cls: "ins-btn ins-btn-ghost ins-btn-sm",
			text: "Verificar archivos y recargar",
			attr: { type: "button" },
		});
		reloadBtn.addEventListener("click", async () => {
			await this.data.ensureBaseFiles();
			this.data.invalidateCache();
			this.renderCurrentTab();
			new Notice("Archivos verificados y datos recargados.");
		});
	}

	// =========================================================================
	// MODALES
	// =========================================================================
	private openAsignaturaModal(existing: Asignatura | null): void {
		const { modal, close } = crearModal();
		modal.createDiv({ cls: "ins-modal-title", text: existing ? "Editar asignatura" : "Nueva asignatura" });

		const fgNombre = modal.createDiv({ cls: "ins-field" });
		fgNombre.createEl("label", { text: "Nombre" });
		const inpNombre = fgNombre.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Ej. Matemáticas", value: existing?.nombre ?? "" },
		});

		const row2 = modal.createDiv({ cls: "ins-form-row-2" });
		const fgAbrev = row2.createDiv({ cls: "ins-field" });
		fgAbrev.createEl("label", { text: "Abreviatura" });
		const inpAbrev = fgAbrev.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "MAT", maxlength: "6", value: existing?.abrev ?? "" },
		});

		const fgAula = row2.createDiv({ cls: "ins-field" });
		fgAula.createEl("label", { text: "Aula (opcional)" });
		const inpAula = fgAula.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Ej. 204", value: existing?.aula ?? "" },
		});

		const fgProf = modal.createDiv({ cls: "ins-field" });
		fgProf.createEl("label", { text: "Profesor (opcional)" });
		const inpProf = fgProf.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Nombre del profesor", value: existing?.profesor ?? "" },
		});

		let color = existing?.color ?? COLORES_ASIGNATURA[0];
		const fgColor = modal.createDiv({ cls: "ins-field" });
		fgColor.createEl("label", { text: "Color" });
		const palette = fgColor.createDiv({ cls: "ins-color-palette" });
		const swatches: HTMLButtonElement[] = [];
		for (const c of COLORES_ASIGNATURA) {
			const sw = palette.createEl("button", {
				cls: `ins-swatch${c === color ? " is-active" : ""}`,
				attr: { type: "button", "aria-label": c },
			});
			sw.style.backgroundColor = c;
			sw.addEventListener("click", () => {
				color = c;
				for (const s of swatches) s.removeClass("is-active");
				sw.addClass("is-active");
			});
			swatches.push(sw);
		}

		const actions = modal.createDiv({ cls: "ins-modal-actions" });
		const cancelBtn = actions.createEl("button", { cls: "ins-btn ins-btn-ghost", text: "Cancelar", attr: { type: "button" } });
		cancelBtn.addEventListener("click", close);

		const saveBtn = actions.createEl("button", { cls: "ins-btn ins-btn-primary", text: "Guardar", attr: { type: "button" } });
		saveBtn.addEventListener("click", async () => {
			const nombre = inpNombre.value.trim();
			if (!nombre) {
				new Notice("Escribe el nombre de la asignatura.");
				return;
			}
			const abrev = inpAbrev.value.trim() || nombre.slice(0, 3);
			await this.data.upsertAsignatura({
				id: existing?.id ?? generarId("asig"),
				nombre,
				abrev,
				color,
				profesor: inpProf.value.trim() || undefined,
				aula: inpAula.value.trim() || undefined,
			});
			close();
			this.renderCurrentTab();
		});

		inpNombre.focus();
	}

	private openTareaModal(existing: Tarea | null, defaultFecha?: string): void {
		const asignaturas = this.data.getAsignaturas();
		const { modal, close } = crearModal();
		modal.createDiv({ cls: "ins-modal-title", text: existing ? "Editar tarea" : "Nueva tarea" });

		const fgTitulo = modal.createDiv({ cls: "ins-field" });
		fgTitulo.createEl("label", { text: "Título" });
		const inpTitulo = fgTitulo.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Ej. Ejercicios pág. 42", value: existing?.titulo ?? "" },
		});

		const fgAsig = modal.createDiv({ cls: "ins-field" });
		fgAsig.createEl("label", { text: "Asignatura" });
		const asigPicker = crearSelectorAsignatura({
			parent: fgAsig,
			asignaturas,
			value: existing?.asignaturaId ?? this.filtroTareaAsig,
			emptyLabel: "Sin asignatura",
			showName: true,
		});

		const rowFechas = modal.createDiv({ cls: "ins-form-row-2" });
		const fgInicio = rowFechas.createDiv({ cls: "ins-field" });
		fgInicio.createEl("label", { text: "Fecha de inicio (opcional)" });
		const inpInicio = fgInicio.createEl("input", {
			cls: "ins-input",
			attr: { type: "date", value: existing?.fechaInicio ?? "" },
		});

		const fgFecha = rowFechas.createDiv({ cls: "ins-field" });
		fgFecha.createEl("label", { text: "Fecha de fin / entrega" });
		const inpFecha = fgFecha.createEl("input", {
			cls: "ins-input",
			attr: { type: "date", value: existing?.fechaEntrega ?? defaultFecha ?? hoyISO() },
		});

		const fgNota = modal.createDiv({ cls: "ins-field" });
		fgNota.createEl("label", { text: "Nota (opcional)" });
		const inpNota = fgNota.createEl("textarea", {
			cls: "ins-textarea",
			attr: { rows: "2", placeholder: "Detalles o páginas..." },
		});
		inpNota.value = existing?.nota ?? "";

		const actions = modal.createDiv({ cls: "ins-modal-actions" });
		const cancelBtn = actions.createEl("button", { cls: "ins-btn ins-btn-ghost", text: "Cancelar", attr: { type: "button" } });
		cancelBtn.addEventListener("click", close);

		const saveBtn = actions.createEl("button", { cls: "ins-btn ins-btn-primary", text: "Guardar", attr: { type: "button" } });
		saveBtn.addEventListener("click", async () => {
			const titulo = inpTitulo.value.trim();
			if (!titulo) {
				new Notice("Escribe el título de la tarea.");
				return;
			}
			const fechaEntrega = inpFecha.value || hoyISO();
			const fechaInicio = inpInicio.value;
			if (fechaInicio && fechaInicio > fechaEntrega) {
				new Notice("La fecha de inicio no puede ser posterior a la de fin.");
				return;
			}
			await this.data.upsertTarea({
				id: existing?.id ?? generarId("t"),
				asignaturaId: asigPicker.getValue(),
				titulo,
				fechaInicio: fechaInicio || undefined,
				fechaEntrega,
				completada: existing?.completada ?? false,
				nota: inpNota.value.trim() || undefined,
			});
			close();
			this.renderCurrentTab();
		});

		inpTitulo.focus();
	}

	private openExamenModal(existing: Examen | null, defaultFecha?: string): void {
		const cfg = this.data.getConfig();
		const asignaturas = this.data.getAsignaturas();
		const { modal, close } = crearModal();
		modal.createDiv({ cls: "ins-modal-title", text: existing ? "Editar evaluable" : "Nuevo examen / evaluable" });

		const fgTitulo = modal.createDiv({ cls: "ins-field" });
		fgTitulo.createEl("label", { text: "Título" });
		const inpTitulo = fgTitulo.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Ej. Tema 3: Ecuaciones", value: existing?.titulo ?? "" },
		});

		const row1 = modal.createDiv({ cls: "ins-form-row-2" });
		const fgAsig = row1.createDiv({ cls: "ins-field" });
		fgAsig.createEl("label", { text: "Asignatura" });
		const asigPicker = crearSelectorAsignatura({
			parent: fgAsig,
			asignaturas,
			value: existing?.asignaturaId ?? this.filtroExamenAsig,
			emptyLabel: "Sin asignatura",
			showName: true,
		});

		const fgTipo = row1.createDiv({ cls: "ins-field" });
		fgTipo.createEl("label", { text: "Tipo" });
		const selTipo = fgTipo.createEl("select", { cls: "ins-select" });
		for (const tp of TIPOS_EVALUABLE) {
			const opt = selTipo.createEl("option", { value: tp.id, text: tp.label });
			if (tp.id === (existing?.tipo ?? "examen")) opt.selected = true;
		}

		const fechaInicial = existing?.fecha ?? defaultFecha ?? hoyISO();
		const evalInicial: EvaluacionId =
			existing?.evaluacion ??
			detectarEvaluacionPorFecha(fechaInicial, cfg.evaluaciones) ??
			(this.filtroExamenEval !== "todas" ? this.filtroExamenEval : cfg.evaluacionActual);

		const row2 = modal.createDiv({ cls: "ins-form-row-2" });
		const fgFecha = row2.createDiv({ cls: "ins-field" });
		fgFecha.createEl("label", { text: "Fecha" });
		const inpFecha = fgFecha.createEl("input", {
			cls: "ins-input",
			attr: { type: "date", value: fechaInicial },
		});

		const fgEval = row2.createDiv({ cls: "ins-field" });
		fgEval.createEl("label", { text: "Evaluación" });
		const selEval = fgEval.createEl("select", { cls: "ins-select" });
		for (const ev of EVALUACIONES) {
			const opt = selEval.createEl("option", { value: String(ev.id), text: ev.label });
			if (ev.id === evalInicial) opt.selected = true;
		}

		// Al cambiar la fecha en un alta nueva, autodetecta evaluación si cae dentro de un rango
		if (!existing) {
			inpFecha.addEventListener("change", () => {
				const auto = detectarEvaluacionPorFecha(inpFecha.value, cfg.evaluaciones);
				if (auto !== null) selEval.value = String(auto);
			});
		}

		const row3 = modal.createDiv({ cls: "ins-form-row-2" });
		const fgPeso = row3.createDiv({ cls: "ins-field" });
		fgPeso.createEl("label", { text: "Peso % (obligatorio)" });
		const inpPeso = fgPeso.createEl("input", {
			cls: "ins-input",
			attr: {
				type: "number",
				min: "0",
				max: "100",
				step: "1",
				value: String(existing?.peso ?? 20),
			},
		});

		const fgCal = row3.createDiv({ cls: "ins-field" });
		fgCal.createEl("label", { text: "Calificación (0–10)" });
		const inpCal = fgCal.createEl("input", {
			cls: "ins-input",
			attr: {
				type: "number",
				min: "0",
				max: "10",
				step: "0.1",
				placeholder: "Sin nota",
				value:
					existing?.calificacion !== null && existing?.calificacion !== undefined
						? String(existing.calificacion)
						: "",
			},
		});

		const checkWrap = modal.createEl("label", { cls: "ins-checkbox-row" });
		const chkMedia = checkWrap.createEl("input", { attr: { type: "checkbox" } });
		chkMedia.checked = existing?.contarParaMedia ?? true;
		checkWrap.createSpan({ text: "Contar para media" });

		const fgNota = modal.createDiv({ cls: "ins-field" });
		fgNota.createEl("label", { text: "Nota (opcional)" });
		const inpNota = fgNota.createEl("textarea", {
			cls: "ins-textarea",
			attr: { rows: "2", placeholder: "Temario o comentarios..." },
		});
		inpNota.value = existing?.nota ?? "";

		const actions = modal.createDiv({ cls: "ins-modal-actions" });
		const cancelBtn = actions.createEl("button", { cls: "ins-btn ins-btn-ghost", text: "Cancelar", attr: { type: "button" } });
		cancelBtn.addEventListener("click", close);

		const saveBtn = actions.createEl("button", { cls: "ins-btn ins-btn-primary", text: "Guardar", attr: { type: "button" } });
		saveBtn.addEventListener("click", async () => {
			const titulo = inpTitulo.value.trim();
			if (!titulo) {
				new Notice("Escribe el título.");
				return;
			}
			const pesoVal = Number(inpPeso.value.replace(",", "."));
			if (inpPeso.value.trim() === "" || !Number.isFinite(pesoVal) || pesoVal < 0 || pesoVal > 100) {
				new Notice("Indica un peso válido entre 0 y 100.");
				return;
			}
			let cal: number | null = null;
			if (inpCal.value.trim() !== "") {
				const parsed = Number(inpCal.value.replace(",", "."));
				if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
					new Notice("La calificación debe estar entre 0 y 10.");
					return;
				}
				cal = Math.round(parsed * 10) / 10;
			}
			const rawEval = selEval.value;
			const evalId: EvaluacionId =
				rawEval === "1" || rawEval === "2" || rawEval === "3"
					? (Number(rawEval) as 1 | 2 | 3)
					: (rawEval as EvaluacionId);

			await this.data.upsertExamen({
				id: existing?.id ?? generarId("e"),
				asignaturaId: asigPicker.getValue(),
				titulo,
				tipo: selTipo.value as TipoEvaluable,
				fecha: inpFecha.value || hoyISO(),
				evaluacion: evalId,
				peso: pesoVal,
				contarParaMedia: chkMedia.checked,
				calificacion: cal,
				nota: inpNota.value.trim() || undefined,
			});
			close();
			this.renderCurrentTab();
		});

		inpTitulo.focus();
	}

	private openFestivoModal(existing: FestivoRango | null): void {
		const { modal, close } = crearModal();
		modal.createDiv({ cls: "ins-modal-title", text: existing ? "Editar festivo / rango" : "Nuevo festivo / vacaciones" });

		const fgMotivo = modal.createDiv({ cls: "ins-field" });
		fgMotivo.createEl("label", { text: "Motivo" });
		const inpMotivo = fgMotivo.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Ej. Navidad, Semana Santa, Puente...", value: existing?.motivo ?? "" },
		});

		const row2 = modal.createDiv({ cls: "ins-form-row-2" });
		const fgIni = row2.createDiv({ cls: "ins-field" });
		fgIni.createEl("label", { text: "Inicio" });
		const inpIni = fgIni.createEl("input", {
			cls: "ins-input",
			attr: { type: "date", value: existing?.inicio ?? this.selectedDateISO },
		});

		const fgFin = row2.createDiv({ cls: "ins-field" });
		fgFin.createEl("label", { text: "Fin (opcional)" });
		const inpFin = fgFin.createEl("input", {
			cls: "ins-input",
			attr: { type: "date", value: existing?.fin ?? "" },
		});

		const actions = modal.createDiv({ cls: "ins-modal-actions" });
		const cancelBtn = actions.createEl("button", { cls: "ins-btn ins-btn-ghost", text: "Cancelar", attr: { type: "button" } });
		cancelBtn.addEventListener("click", close);

		const saveBtn = actions.createEl("button", { cls: "ins-btn ins-btn-primary", text: "Guardar", attr: { type: "button" } });
		saveBtn.addEventListener("click", async () => {
			const inicio = inpIni.value;
			if (!inicio) {
				new Notice("Elige una fecha de inicio.");
				return;
			}
			const fin = inpFin.value;
			if (fin && fin < inicio) {
				new Notice("La fecha de fin no puede ser anterior al inicio.");
				return;
			}
			await this.data.upsertFestivo({
				id: existing?.id ?? generarId("f"),
				inicio,
				fin: fin && fin > inicio ? fin : undefined,
				motivo: inpMotivo.value.trim() || "Festivo",
			});
			close();
			this.renderCurrentTab();
		});

		inpMotivo.focus();
	}

	private openCumpleanosModal(existing: Cumpleanos | null): void {
		const { modal, close } = crearModal();
		modal.createDiv({ cls: "ins-modal-title", text: existing ? "Editar cumpleaños" : "Nuevo cumpleaños" });

		const fgNombre = modal.createDiv({ cls: "ins-field" });
		fgNombre.createEl("label", { text: "Nombre" });
		const inpNombre = fgNombre.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Ej. Marta, Lucía...", value: existing?.nombre ?? "" },
		});

		const fgFecha = modal.createDiv({ cls: "ins-field" });
		fgFecha.createEl("label", { text: "Fecha de nacimiento (se repite cada año)" });
		const inpFecha = fgFecha.createEl("input", {
			cls: "ins-input",
			attr: { type: "date", value: existing?.fecha ?? this.selectedDateISO },
		});
		fgFecha.createDiv({
			cls: "ins-row-meta",
			text: "Pon el año de nacimiento para mostrar cuántos años cumple.",
		});

		const fgNota = modal.createDiv({ cls: "ins-field" });
		fgNota.createEl("label", { text: "Nota (opcional)" });
		const inpNota = fgNota.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "Ej. Compañera de clase", value: existing?.nota ?? "" },
		});

		const actions = modal.createDiv({ cls: "ins-modal-actions" });
		const cancelBtn = actions.createEl("button", { cls: "ins-btn ins-btn-ghost", text: "Cancelar", attr: { type: "button" } });
		cancelBtn.addEventListener("click", close);

		const saveBtn = actions.createEl("button", { cls: "ins-btn ins-btn-primary", text: "Guardar", attr: { type: "button" } });
		saveBtn.addEventListener("click", async () => {
			const nombre = inpNombre.value.trim();
			if (!nombre) {
				new Notice("Escribe el nombre.");
				return;
			}
			const fecha = inpFecha.value;
			if (!fecha) {
				new Notice("Elige una fecha.");
				return;
			}
			await this.data.upsertCumpleanos({
				id: existing?.id ?? generarId("c"),
				nombre,
				fecha,
				nota: inpNota.value.trim() || undefined,
			});
			close();
			this.renderCurrentTab();
		});

		inpNombre.focus();
	}

	private openNuevoCursoModal(suggestedCurso: string): void {
		const { modal, close } = crearModal();
		modal.createDiv({ cls: "ins-modal-title", text: "Crear nuevo curso escolar" });

		const fgCurso = modal.createDiv({ cls: "ins-field" });
		fgCurso.createEl("label", { text: "Nombre del curso" });
		const inpCurso = fgCurso.createEl("input", {
			cls: "ins-input",
			attr: { type: "text", placeholder: "2027-2028", value: suggestedCurso },
		});

		const row2 = modal.createDiv({ cls: "ins-form-row-2" });
		const fgIni = row2.createDiv({ cls: "ins-field" });
		fgIni.createEl("label", { text: "Inicio de curso (1ª ev.)" });
		const inpIni = fgIni.createEl("input", {
			cls: "ins-input",
			attr: { type: "date" },
		});

		const fgFin = row2.createDiv({ cls: "ins-field" });
		fgFin.createEl("label", { text: "Fin de curso (opcional)" });
		const inpFin = fgFin.createEl("input", {
			cls: "ins-input",
			attr: { type: "date" },
		});

		modal.createDiv({
			cls: "ins-row-meta",
			text: "Se crearán los archivos Configuracion y Resultados para el nuevo curso. Tus cursos anteriores y Contactos.md se conservan.",
		});

		const actions = modal.createDiv({ cls: "ins-modal-actions" });
		const cancelBtn = actions.createEl("button", { cls: "ins-btn ins-btn-ghost", text: "Cancelar", attr: { type: "button" } });
		cancelBtn.addEventListener("click", close);

		const saveBtn = actions.createEl("button", { cls: "ins-btn ins-btn-primary", text: "Crear curso", attr: { type: "button" } });
		saveBtn.addEventListener("click", async () => {
			const curso = inpCurso.value.trim();
			if (!curso) {
				new Notice("Escribe el nombre del curso (ej. 2027-2028).");
				return;
			}
			const ini = inpIni.value;
			const fin = inpFin.value;
			if (ini && fin && fin < ini) {
				new Notice("La fecha de fin no puede ser anterior al inicio.");
				return;
			}
			await this.data.iniciarNuevoCurso(curso, ini, fin);
			close();
			new Notice(
				`Curso ${curso} creado (${this.data.getConfigFileName(curso)} y ${this.data.getResultadosFileName(curso)}).`,
			);
			this.renderCurrentTab();
		});

		inpCurso.focus();
	}
}
