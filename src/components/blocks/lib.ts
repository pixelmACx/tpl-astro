/**
 * Hilfen für die Bausteine (src/components/blocks/*.astro).
 *
 * Texte kommen in zwei Formen aus dem CMS:
 *  - Textfeld ("text"/"string"): Zeilenumbruch = <br>   → t()
 *  - Portable Text (fett, kursiv, Links)                → f() (ohne Absatz-Hülle), rich() (Absätze, Listen)
 * Beide Funktionen akzeptieren auch die jeweils andere Form, damit ein Feldtyp
 * später gewechselt werden kann, ohne dass alte Inhalte leer werden.
 */
import { esc, imgSrc, lines, pt, ptInline, ptRich, srcsets } from "../../lib/blocks.mjs";

export { esc };

/** Textfeld oder Portable Text → HTML ohne Absatz-Hülle */
export function t(v: unknown): string {
	if (Array.isArray(v)) return ptInline(v);
	return lines(v as string);
}
/** Portable Text als formatierter Text in einem einzelnen Element (Absätze → <br>) */
export const f = t;

/** Portable Text als Fließtext (Absätze, Überschriften, Listen) */
export function rich(v: unknown): string {
	if (Array.isArray(v)) return ptRich(v);
	return v ? `<p>${lines(v as string)}</p>` : "";
}

/** Portable Text als Absätze mit Klasse */
export function paras(v: unknown, cls = ""): string {
	if (Array.isArray(v)) return pt(v, cls);
	return v ? `<p${cls ? ` class="${esc(cls)}"` : ""}>${lines(v as string)}</p>` : "";
}

/** Hat das Feld Inhalt? (Text oder Portable Text) */
export function has(v: unknown): boolean {
	if (Array.isArray(v)) return v.some((b: any) => (b?.children ?? []).some((c: any) => String(c?.text ?? "").trim()));
	return String(v ?? "").trim() !== "";
}

type Locals = { emdash?: { getPublicMediaUrl?: (key: string) => string } } | undefined;

/** Bild-Attribute wie im Webflow-Original: src, alt, srcset (aus dem Manifest der migrierten Bilder) */
export function img(image: any, locals?: Locals, sizes?: string): Record<string, string | undefined> {
	const resolve = locals?.emdash?.getPublicMediaUrl;
	const src = imgSrc(image, { mediaUrl: (k: string) => (typeof resolve === "function" ? resolve(k) : `/_emdash/api/media/file/${k}`) });
	const srcset = (srcsets as Record<string, string>)[src];
	return {
		src,
		alt: (typeof image === "object" && image?.alt) || "",
		srcset,
		sizes: srcset ? sizes : undefined,
	};
}

/** Mehrzeiliges Textfeld als Liste */
export function list(v: unknown): string[] {
	return String(v ?? "")
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);
}

/** Webflow-Interaction-ID (data-w-id) aus dem technischen Feld "wf_ids": Position n, sonst Standard */
export function wid(value: { wf_ids?: string } | undefined, n = 0, fallback?: string): string | undefined {
	const ids = list(String(value?.wf_ids ?? "").replace(/,/g, "\n"));
	return ids[n] || fallback;
}

/** Steht der Baustein auf einer dunklen Seite? (setzt BausteinSeite.astro) */
export function dunkel(locals: unknown): boolean {
	return !!(locals as any)?.bausteinDunkel;
}
