import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const isProd = process.argv[2] === "production";

function loadEnv(envPath) {
	const result = {};
	if (!fs.existsSync(envPath)) return result;
	const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;
		const eqIdx = line.indexOf("=");
		if (eqIdx === -1) continue;
		const key = line.slice(0, eqIdx).trim();
		let value = line.slice(eqIdx + 1).trim();
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		}
		result[key] = value;
	}
	return result;
}

const env = loadEnv(path.resolve(".env"));
const outDir = process.env.PLUGIN_OUT_DIR || env.PLUGIN_OUT_DIR || "";

function syncToVault() {
	if (!outDir) {
		if (!isProd) {
			console.warn(
				"[agenda-insti] PLUGIN_OUT_DIR no definido en .env; solo se ha actualizado ./main.js"
			);
		}
		return;
	}

	fs.mkdirSync(outDir, { recursive: true });

	for (const file of ["main.js", "manifest.json", "styles.css"]) {
		if (fs.existsSync(file)) {
			fs.copyFileSync(file, path.join(outDir, file));
		}
	}

	if (!isProd) {
		const hotReloadPath = path.join(outDir, ".hotreload");
		if (!fs.existsSync(hotReloadPath)) {
			fs.writeFileSync(hotReloadPath, "", "utf8");
		}
	}

	console.log(
		`[agenda-insti] Archivos sincronizados en ${outDir}${isProd ? " (producción)" : " (dev + .hotreload)"}`
	);
}

const syncPlugin = {
	name: "sync-to-vault",
	setup(build) {
		build.onEnd((result) => {
			if (result.errors.length === 0) {
				syncToVault();
			}
		});
	},
};

const banner = `/*
 * Agenda Instituto (agenda-insti) — Generado con esbuild.
 * No editar manualmente; modifica los fuentes en src/.
 */`;

const context = await esbuild.context({
	banner: { js: banner },
	entryPoints: ["src/main.ts"],
	bundle: true,
	external: [
		"obsidian",
		"electron",
		"@codemirror/autocomplete",
		"@codemirror/collab",
		"@codemirror/commands",
		"@codemirror/language",
		"@codemirror/lint",
		"@codemirror/search",
		"@codemirror/state",
		"@codemirror/view",
		"@lezer/common",
		"@lezer/highlight",
		"@lezer/lr",
	],
	format: "cjs",
	target: "es2020",
	logLevel: "info",
	sourcemap: isProd ? false : "inline",
	treeShaking: true,
	outfile: "main.js",
	minify: isProd,
	plugins: [syncPlugin],
});

if (isProd) {
	await context.rebuild();
	await context.dispose();
} else {
	await context.watch();
	console.log("[agenda-insti] Escuchando cambios en src/...");
}
