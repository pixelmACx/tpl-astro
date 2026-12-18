/**
 * Komprimiert Rasterbilder in public/ neu – gleiches Format, gleicher Dateiname, gleiche Abmessungen.
 * Eine Datei wird nur ersetzt, wenn sie dadurch mindestens MIN_SAVING kleiner wird
 * (fängt schlecht exportierte Bilder ab, ohne gute Bilder mehrfach zu verlustbehaftet zu speichern).
 *
 *   node scripts/perf/optimize-images.mjs public/images/foo.jpg public/images/cms   # Dateien oder Ordner
 *   node scripts/perf/optimize-images.mjs --dry public/images                       # nur anzeigen
 *   node scripts/perf/optimize-images.mjs --max-width=944 public/images/cms/x.avif  # zusätzlich verkleinern
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import sharp from "sharp";

const MIN_BYTES = 40 * 1024; // kleine Dateien lohnen sich nicht
const MIN_SAVING = 0.2; // mindestens 20 % kleiner, sonst bleibt das Original

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const maxWidth = Number(args.find((a) => a.startsWith("--max-width="))?.split("=")[1]) || 0;
const targets = args.filter((a) => !a.startsWith("--"));
if (!targets.length) {
	console.error("Aufruf: node scripts/perf/optimize-images.mjs [--dry] [--max-width=N] <Datei|Ordner> …");
	process.exit(1);
}

const RASTER = /\.(jpe?g|png|webp|avif)$/i;
const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).flatMap((n) => walk(join(p, n))) : RASTER.test(p) ? [p] : []);

function encoder(img, ext) {
	switch (ext) {
		case ".jpg":
		case ".jpeg":
			return img.jpeg({ quality: 80, mozjpeg: true });
		case ".webp":
			return img.webp({ quality: 80, effort: 6 });
		case ".avif":
			return img.avif({ quality: 58, effort: 6 });
		case ".png":
			return img.png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 });
	}
}

let before = 0;
let after = 0;
for (const file of [...new Set(targets.flatMap(walk))]) {
	const input = readFileSync(file);
	if (input.length < MIN_BYTES) continue;
	const meta = await sharp(input).metadata();
	let img = sharp(input).rotate(); // EXIF-Drehung übernehmen
	const resize = maxWidth && meta.width > maxWidth;
	if (resize) img = img.resize({ width: maxWidth, withoutEnlargement: true });
	const out = await encoder(img, extname(file).toLowerCase()).toBuffer();
	const saving = 1 - out.length / input.length;
	const ok = saving >= MIN_SAVING || (resize && out.length < input.length);
	const kb = (n) => `${Math.round(n / 1024)} kB`;
	console.log(`${ok ? (dry ? "würde ersetzen" : "ersetzt") : "bleibt"}  ${file}  ${kb(input.length)} → ${kb(out.length)} (${Math.round(saving * 100)} %)${resize ? ` · ${meta.width}px → ${maxWidth}px` : ""}`);
	before += input.length;
	after += ok ? out.length : input.length;
	if (ok && !dry) writeFileSync(file, out);
}
console.log(`\nSumme: ${Math.round(before / 1024)} kB → ${Math.round(after / 1024)} kB`);
