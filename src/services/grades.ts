import type { Examen, MediaResumen } from "../types";

export const NOTA_APROBADO = 5;

/**
 * Calcula la media ponderada (1 decimal) y nota entera de boletín.
 * Solo incluye elementos con `contarParaMedia === true`, `calificacion` numérica y `peso > 0`.
 */
export function calcularMedia(items: Examen[]): MediaResumen {
	let sumaPonderada = 0;
	let pesoTotal = 0;
	let contados = 0;

	for (const item of items) {
		if (!item.contarParaMedia) continue;
		if (item.calificacion === null || item.calificacion === undefined || Number.isNaN(item.calificacion)) {
			continue;
		}
		const peso = Number(item.peso);
		if (!Number.isFinite(peso) || peso <= 0) continue;

		sumaPonderada += item.calificacion * peso;
		pesoTotal += peso;
		contados += 1;
	}

	if (contados === 0 || pesoTotal <= 0) {
		return { media: null, notaEntera: null, aprobado: null, pesoTotal: 0, contados: 0 };
	}

	const raw = sumaPonderada / pesoTotal;
	const media = Math.round(raw * 10) / 10;
	const notaEntera = Math.round(media);
	return {
		media,
		notaEntera,
		aprobado: media >= NOTA_APROBADO,
		pesoTotal: Math.round(pesoTotal * 10) / 10,
		contados,
	};
}

export function sumaPesos(items: Examen[], soloContados = true): number {
	let total = 0;
	for (const item of items) {
		if (soloContados && !item.contarParaMedia) continue;
		if (Number.isFinite(item.peso) && item.peso > 0) total += item.peso;
	}
	return Math.round(total * 10) / 10;
}

export function formatearNota(valor: number | null | undefined): string {
	if (valor === null || valor === undefined || Number.isNaN(valor)) return "—";
	return valor.toFixed(1).replace(".", ",");
}

export function esAprobado(valor: number | null | undefined): boolean | null {
	if (valor === null || valor === undefined || Number.isNaN(valor)) return null;
	return valor >= NOTA_APROBADO;
}
