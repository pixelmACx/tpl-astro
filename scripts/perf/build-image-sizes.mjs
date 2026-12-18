/**
 * Erzeugt src/data/image-sizes.json: echte Pixelmaße aller Bilder (Raster + SVG) in public/images.
 * Die Middleware setzt damit width/height an <img>-Tags (verhindert Layout-Sprünge, Lighthouse "unsized-images").
 * Läuft automatisch vor jedem Build (npm run build / deploy). Nicht von Hand bearbeiten.
 */
import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OUT = join(ROOT, "src/data/image-sizes.json");
const RASTER = /\.(jpe?g|png|webp|avif|gif|svg)$/i;

let imageSize;
try {
	({ imageSize } = await import("image-size"));
} catch {
	console.warn("[image-sizes] Paket 'image-size' fehlt (npm install) – bestehende image-sizes.json bleibt.");
	if (!existsSync(OUT)) writeFileSync(OUT, "{}\n");
	process.exit(0);
}

function walk(dir) {
	return readdirSync(dir).flatMap((n) => {
		const p = join(dir, n);
		return statSync(p).isDirectory() ? walk(p) : RASTER.test(n) ? [p] : [];
	});
}

/** SVG: width/height-Attribute (nur px/ohne Einheit) oder viewBox → Seitenverhältnis */
function svgSize(src) {
	const tag = (src.match(/<svg\b[^>]*>/i) || [""])[0];
	const num = (a) => {
		const m = tag.match(new RegExp(`\\s${a}=["']\\s*([\\d.]+)(px)?\\s*["']`, "i"));
		return m ? parseFloat(m[1]) : 0;
	};
	let width = num("width"), height = num("height");
	if (!width || !height) {
		const vb = tag.match(/viewBox=["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
		if (vb) { width = parseFloat(vb[1]); height = parseFloat(vb[2]); }
	}
	return { width: Math.round(width), height: Math.round(height) };
}

const sizes = {};
let failed = 0;
for (const file of walk(join(ROOT, "public/images")).sort()) {
	try {
		const d = file.endsWith(".svg") ? svgSize(readFileSync(file, "utf8")) : imageSize(readFileSync(file));
		if (d.width && d.height) sizes["/" + relative(join(ROOT, "public"), file).split("\\").join("/")] = [d.width, d.height];
	} catch {
		failed++;
	}
}
writeFileSync(OUT, JSON.stringify(sizes) + "\n");
console.log(`[image-sizes] ${Object.keys(sizes).length} Bilder vermessen${failed ? `, ${failed} nicht lesbar` : ""}`);
