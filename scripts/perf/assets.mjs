/**
 * Build-Helfer für statische Dateien aus public/.
 *  - assetVersion(): kurzer Hash über CSS/JS → wird als ?v=… an die Links gehängt (Middleware),
 *    damit die Dateien mit "immutable" gecacht werden können und Änderungen trotzdem sofort ankommen.
 *  - minifyStaticAssets(): minifiziert nach dem Build die CSS/JS-Kopien in dist/client.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const DIRS = ["public/css", "public/js", "public/vendor"];

function files(base) {
	return DIRS.flatMap((d) => {
		const dir = join(base, d);
		if (!existsSync(dir)) return [];
		return readdirSync(dir)
			.filter((f) => /\.(css|js)$/.test(f))
			.sort()
			.map((f) => join(dir, f));
	});
}

export function assetVersion() {
	const h = createHash("sha256");
	for (const f of files(ROOT)) h.update(f.slice(ROOT.length)).update(readFileSync(f));
	return h.digest("hex").slice(0, 10);
}

export function minifyStaticAssets() {
	return {
		name: "tpl-minify-static-assets",
		hooks: {
			"astro:build:done": async ({ logger }) => {
				const { transform } = await import("esbuild");
				const client = join(ROOT, "dist/client");
				let before = 0;
				let after = 0;
				for (const dir of ["css", "js"]) {
					const abs = join(client, dir);
					if (!existsSync(abs)) continue;
					for (const name of readdirSync(abs)) {
						const loader = name.endsWith(".css") ? "css" : name.endsWith(".js") ? "js" : null;
						if (!loader) continue;
						const file = join(abs, name);
						const src = readFileSync(file, "utf8");
						try {
							// Nur Leerraum/Kommentare entfernen – keine Umbenennungen, kein Umbau der Logik
							const out = await transform(src, {
								loader,
								minifyWhitespace: true,
								minifySyntax: loader === "css",
								legalComments: "none",
								charset: "utf8",
								...(loader === "css" ? { target: ["chrome90", "safari14", "firefox90"] } : {}),
							});
							if (out.code.length < src.length) {
								writeFileSync(file, out.code);
								before += src.length;
								after += out.code.length;
							}
						} catch (e) {
							logger.warn(`${dir}/${name} nicht minifiziert: ${e.message}`);
						}
					}
				}
				if (before) logger.info(`CSS/JS minifiziert: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`);
			},
		},
	};
}
