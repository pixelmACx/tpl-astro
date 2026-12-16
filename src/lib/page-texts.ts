/**
 * Texte & Bilder einer Seite aus EmDash (Collection "seiten").
 *
 * Jede Seite liest ihre Felder über einen Schlüssel (z. B. "startseite-12").
 * Fehlt ein Feld im CMS, gilt der ursprüngliche Inhalt aus src/data/seiten/<seite>.json.
 */
import type { AstroGlobal } from "astro";
import { getEmDashEntry } from "emdash";
import { imgSrc, lines, ptInline, ptRich, srcsets } from "./blocks.mjs";

const DEFAULTS = import.meta.glob("../data/seiten/*.json", { eager: true, import: "default" }) as Record<string, any[]>;

export async function pageTexts<S extends { title: string; description?: string } & Record<string, any>>(Astro: AstroGlobal, key: string, seo: S) {
	let data: Record<string, any> = {};
	// Bearbeitungsmodus: Klick auf einen Text öffnet den Eintrag im Admin (Feld "inhalte").
	// Außerhalb des Bearbeitungsmodus bleibt das Objekt leer.
	let edit: Record<string, string> = {};
	try {
		const { entry, cacheHint } = await getEmDashEntry("seiten", key);
		if (entry) {
			data = entry.data as Record<string, any>;
			edit = ((entry as any).edit?.inhalte as Record<string, string> | undefined) ?? {};
		}
		if (Astro.cache?.enabled && cacheHint) Astro.cache.set(cacheHint);
	} catch {
		// CMS nicht erreichbar: Originalinhalte anzeigen
	}
	const fallback = new Map((DEFAULTS[`../data/seiten/${key}.json`] ?? []).map((b) => [b._key, b]));
	const cms = new Map((Array.isArray(data.inhalte) ? data.inhalte : []).map((b: any) => [b._key, b]));
	const get = (k: string) => cms.get(k) ?? fallback.get(k);

	const resolve = (Astro.locals as any)?.emdash?.getPublicMediaUrl;
	const ctx = { mediaUrl: (k: string) => (typeof resolve === "function" ? resolve(k) : `/_emdash/api/media/file/${k}`) };

	const h = (k: string): string => {
		const b = get(k);
		if (!b) return "";
		switch (b._type) {
			case "text":
				return lines(b.text);
			case "text_formatiert":
				return ptInline(b.inhalt);
			case "text_html":
				return b.html ?? "";
			case "fliesstext":
				return ptRich(b.inhalt);
			default:
				return "";
		}
	};
	const img = (k: string) => {
		const image = get(k)?.bild;
		const src = imgSrc(image, ctx);
		return { src, alt: image?.alt ?? "", srcset: (srcsets as Record<string, string>)[src] };
	};

	// SEO: Titel/Beschreibung aus dem CMS, Social-Media-Varianten ziehen mit
	const out: S = { ...seo };
	if (data.seo_titel && data.seo_titel !== seo.title) {
		for (const f of ["ogTitle", "twitterTitle"] as const) if (seo[f] === seo.title) (out as any)[f] = data.seo_titel;
		(out as any).title = data.seo_titel;
	}
	if (data.seo_beschreibung && data.seo_beschreibung !== seo.description) {
		for (const f of ["ogDescription", "twitterDescription"] as const) if (seo[f] === seo.description) (out as any)[f] = data.seo_beschreibung;
		(out as any).description = data.seo_beschreibung;
	}
	return { h, rich: h, img, seo: out, edit };
}
