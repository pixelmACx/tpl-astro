/**
 * Text- und Bildhelfer für CMS-Inhalte:
 * Portable Text → HTML, Zeilenumbrüche, Bild-URLs und responsive Varianten (srcset).
 */
import srcsets from "../data/image-srcsets.json" with { type: "json" };

export const esc = (v) =>
	String(v ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");

/** Text mit Zeilenumbrüchen: \n wird zu <br> */
export const lines = (v) => esc(v).replace(/\r?\n/g, "<br>");

/** URL eines EmDash-Bildfelds (extern, Mediathek oder String) */
export function imgSrc(image, ctx = {}) {
	if (!image) return "";
	if (typeof image === "string") return image;
	if (image.src) return image.src;
	const key = image.meta?.storageKey ?? image.storageKey;
	if (key) return typeof ctx.mediaUrl === "function" ? ctx.mediaUrl(key) : `/_emdash/api/media/file/${key}`;
	return image.url ?? "";
}

/** Portable Text (Absätze, fett, kursiv, Links, Zeilenumbrüche) -> HTML */
export function pt(blocks, pClass = "") {
	if (!Array.isArray(blocks)) return "";
	const open = pClass ? `<p class="${esc(pClass)}">` : "<p>";
	return blocks
		.filter((b) => b && b._type === "block")
		.map((b) => {
			const defs = Object.fromEntries((b.markDefs || []).map((d) => [d._key, d]));
			const inner = (b.children || [])
				.map((s) => {
					let h = lines(s.text);
					for (const m of s.marks || []) {
						if (m === "strong") h = `<strong>${h}</strong>`;
						else if (m === "em") h = `<em>${h}</em>`;
						else if (defs[m]?._type === "link") {
							const d = defs[m];
							h = `<a href="${esc(d.href)}"${d.blank ? ' target="_blank"' : ""}>${h}</a>`;
						}
					}
					return h;
				})
				.join("");
			return open + inner + "</p>";
		})
		.join("");
}

/** Portable Text ohne Absatz-Hülle (für einzelne Überschriften, Button-Texte …) */
export function ptInline(blocks) {
	const html = pt(blocks);
	return html.replace(/^<p>/, "").replace(/<\/p>$/, "").replace(/<\/p><p>/g, "<br>");
}

/** Portable Text als Fließtext: Absätze, Überschriften, Listen */
export function ptRich(blocks) {
	if (!Array.isArray(blocks)) return "";
	let out = "";
	let list = null;
	for (const b of blocks) {
		if (!b || b._type !== "block") continue;
		const inner = ptInline([{ ...b, style: "normal", listItem: undefined }]);
		const want = b.listItem ? (b.listItem === "number" ? "ol" : "ul") : null;
		if (list && list !== want) {
			out += `</${list}>`;
			list = null;
		}
		if (want) {
			if (!list) {
				out += `<${want} role="list">`;
				list = want;
			}
			out += `<li>${inner}</li>`;
		} else {
			const tag = /^h[1-6]$/.test(b.style) ? b.style : "p";
			out += `<${tag}>${inner}</${tag}>`;
		}
	}
	if (list) out += `</${list}>`;
	return out;
}

export { srcsets };
