/**
 * Ergänzt width/height an <img>-Tags mit lokalen Rasterbildern (Maße aus src/data/image-sizes.json,
 * erzeugt von scripts/perf/build-image-sizes.mjs).
 *
 * Damit kennt der Browser das Seitenverhältnis schon vor dem Laden (kein Layout-Sprung).
 * Ergänzte Bilder bekommen data-dims; die CSS-Regel in src/styles/base.css
 *   :where(img[data-dims]) { width: auto; height: auto }
 * sorgt dafür, dass die Darstellung unverändert bleibt (jede Klassenregel hat Vorrang).
 * Bilder mit width und height bleiben unverändert; hat ein Bild nur width, wird die passende Höhe ergänzt
 * (data-dims-h, CSS: height:auto).
 */
import sizes from "../data/image-sizes.json";

const SIZES = sizes as unknown as Record<string, [number, number]>;
const IMG = /<img\b[^>]*>/gi;
const SRC = /\ssrc=(["'])([^"']+)\1/i;
const HAS_W = /\swidth=["']?([\d.]+)/i;
const HAS_H = /\sheight=["']?[\d.]/i;

function lookup(src: string): [number, number] | undefined {
	if (!src.startsWith("/images/")) return undefined; // nur eigene Dateien, externe/Mediathek bleiben unverändert
	const path = src.split(/[?#]/)[0];
	if (SIZES[path]) return SIZES[path];
	try {
		return SIZES[decodeURI(path)];
	} catch {
		return undefined;
	}
}

export function addImageDimensions(html: string): string {
	return html.replace(IMG, (tag) => {
		const hasW = HAS_W.test(tag), hasH = HAS_H.test(tag);
		if (hasW && hasH) return tag;
		const m = SRC.exec(tag);
		const dim = m && lookup(m[2]);
		if (!dim || !dim[0] || !dim[1]) return tag;
		const end = tag.endsWith("/>") ? tag.length - 2 : tag.length - 1;
		const head = tag.slice(0, end).trimEnd(), tail = tag.slice(end);
		if (!hasW && !hasH) return `${head} width="${dim[0]}" height="${dim[1]}" data-dims${tail}`;
		// Nur width vorhanden: passende Höhe ergänzen, Breite bleibt wie gesetzt
		if (hasW) {
			const w = parseFloat(HAS_W.exec(tag)![1]);
			return w ? `${head} height="${Math.round((w * dim[1]) / dim[0])}" data-dims-h${tail}` : tag;
		}
		return tag;
	});
}
