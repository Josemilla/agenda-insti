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
