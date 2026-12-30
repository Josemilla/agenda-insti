import type { Asignatura } from "../types";

export const SVG_ICONS = {
	plus: `<path d="M5 12h14"/><path d="M12 5v14"/>`,
	check: `<polyline points="20 6 9 17 4 12"/>`,
	x: `<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`,
	pencil: `<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>`,
	trash: `<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>`,
	chevronLeft: `<path d="m15 18-6-6 6-6"/>`,
	chevronRight: `<path d="m9 18 6-6-6-6"/>`,
	chevronDown: `<path d="m6 9 6 6 6-6"/>`,
	back: `<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>`,
	bell: `<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>`,
	note: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>`,
	tarea: `<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>`,
	examen: `<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>`,
	cumpleanos: `<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3"/><path d="M12 8v3"/><path d="M17 8v3"/><path d="M7 4h.01"/><path d="M12 4h.01"/><path d="M17 4h.01"/>`,
} as const;

export type SvgIconName = keyof typeof SVG_ICONS;

export function addIcon(parent: HTMLElement, name: SvgIconName, extraCls = ""): HTMLElement {
	const sp = parent.createSpan({ cls: `ins-ico ${extraCls}`.trim() });
	sp.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVG_ICONS[name]}</svg>`;
	return sp;
}

export function addWatermark(parent: HTMLElement, svgInner: string, extraCls = ""): void {
	const wm = parent.createDiv({
		cls: `ins-wm ${extraCls}`.trim(),
		attr: { "aria-hidden": "true" },
	});
	wm.innerHTML = svgInner;
}

export interface ModalHandle {
	backdrop: HTMLElement;
	modal: HTMLElement;
	close: () => void;
}

export function crearModal(opts?: {
	backdropCls?: string;
	modalCls?: string;
	onClose?: () => void;
}): ModalHandle {
	const backdrop = document.body.createDiv({
		cls: opts?.backdropCls ? `ins-modal-backdrop ${opts.backdropCls}` : "ins-modal-backdrop",
	});
	const modal = backdrop.createDiv({
		cls: opts?.modalCls ? `ins-modal ${opts.modalCls}` : "ins-modal",
	});

	let closed = false;
	const onKey = (ev: KeyboardEvent) => {
		if (ev.key === "Escape") close();
	};
	const close = () => {
		if (closed) return;
		closed = true;
		document.removeEventListener("keydown", onKey);
		opts?.onClose?.();
		backdrop.remove();
	};

	document.addEventListener("keydown", onKey);
	backdrop.onclick = (e) => {
		if (e.target === backdrop) close();
	};

	return { backdrop, modal, close };
}

/**
 * Convierte un botón en confirmación de doble pulsación («¿Seguro?» durante 3 s).
 */
export function bindConfirmButton(
	btn: HTMLButtonElement,
	onConfirm: () => void | Promise<void>,
	confirmText = "¿Seguro?",
	timeoutMs = 3000,
): void {
	let armed = false;
	let timer: number | null = null;
	const originalHTML = btn.innerHTML;

	const reset = () => {
		armed = false;
		if (timer !== null) {
			window.clearTimeout(timer);
			timer = null;
		}
		btn.removeClass("is-armed");
		btn.innerHTML = originalHTML;
	};

	btn.addEventListener("click", (ev) => {
		ev.stopPropagation();
		if (!armed) {
			armed = true;
			btn.addClass("is-armed");
			btn.setText(confirmText);
			timer = window.setTimeout(reset, timeoutMs);
			return;
		}
		reset();
		void onConfirm();
	});
}

export interface AsigPickerHandle {
	getValue: () => string;
	el: HTMLElement;
}

/**
 * Selector desplegable personalizado de asignaturas con burbuja de abreviatura y color.
 * Funciona de forma uniforme en escritorio e iPhone (donde <select> nativo no admite colores).
 */
export function crearSelectorAsignatura(opts: {
	parent: HTMLElement;
	asignaturas: Asignatura[];
	value: string;
	emptyLabel: string; // ej. "Todas" o "Sin asignatura"
	showName?: boolean; // muestra el nombre junto a la burbuja
	onChange?: (value: string) => void;
}): AsigPickerHandle {
	let current = opts.value;
	let open = false;

	const wrap = opts.parent.createDiv({ cls: "ins-asig-picker" });
	const trigger = wrap.createEl("button", {
		cls: "ins-asig-picker-btn",
		attr: { type: "button", "aria-haspopup": "listbox", "aria-expanded": "false" },
	});
	const triggerContent = trigger.createSpan({ cls: "ins-asig-picker-val" });
	addIcon(trigger, "chevronDown", "ins-asig-picker-chev");

	const menu = wrap.createDiv({ cls: "ins-asig-picker-menu" });
	menu.style.display = "none";

	const renderBadge = (target: HTMLElement, asig: Asignatura | undefined) => {
		const b = target.createSpan({
			cls: "ins-asig-badge",
			text: asig ? asig.abrev || asig.nombre.slice(0, 3) : "S/A",
		});
		b.style.setProperty("--ins-asig-c", asig?.color || "#64748b");
	};

	const renderTrigger = () => {
		triggerContent.empty();
		const asig = opts.asignaturas.find((a) => a.id === current);
		if (!asig) {
			triggerContent.createSpan({ cls: "ins-asig-picker-empty", text: opts.emptyLabel });
		} else {
			renderBadge(triggerContent, asig);
			if (opts.showName) {
				triggerContent.createSpan({ cls: "ins-asig-picker-name", text: asig.nombre });
			}
		}
	};

	const closeMenu = () => {
		if (!open) return;
		open = false;
		menu.style.display = "none";
		wrap.removeClass("is-open");
		trigger.setAttribute("aria-expanded", "false");
		document.removeEventListener("click", onDocClick);
	};

	const onDocClick = (ev: MouseEvent) => {
		if (!wrap.contains(ev.target as Node)) closeMenu();
	};

	const renderMenu = () => {
		menu.empty();
		const optEmpty = menu.createEl("button", {
			cls: `ins-asig-picker-opt${current === "" ? " is-selected" : ""}`,
			attr: { type: "button", role: "option" },
		});
		optEmpty.createSpan({ cls: "ins-asig-picker-empty", text: opts.emptyLabel });
		optEmpty.addEventListener("click", (ev) => {
			ev.stopPropagation();
			current = "";
			renderTrigger();
			closeMenu();
			opts.onChange?.(current);
		});

		for (const a of opts.asignaturas) {
			const opt = menu.createEl("button", {
				cls: `ins-asig-picker-opt${current === a.id ? " is-selected" : ""}`,
				attr: { type: "button", role: "option" },
			});
			renderBadge(opt, a);
			opt.createSpan({ cls: "ins-asig-picker-name", text: a.nombre });
			opt.addEventListener("click", (ev) => {
				ev.stopPropagation();
				current = a.id;
				renderTrigger();
				closeMenu();
				opts.onChange?.(current);
			});
		}
	};

	trigger.addEventListener("click", (ev) => {
		ev.stopPropagation();
		if (open) {
			closeMenu();
			return;
		}
		open = true;
		renderMenu();
		menu.style.display = "flex";
		wrap.addClass("is-open");
		trigger.setAttribute("aria-expanded", "true");
		window.setTimeout(() => document.addEventListener("click", onDocClick), 0);
	});

	renderTrigger();

	return {
		getValue: () => current,
		el: wrap,
	};
}
