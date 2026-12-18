import type { APIRoute } from "astro";
import { getEmDashCollection } from "emdash";
import { SITE } from "../lib/page";

/** Alle veröffentlichten Seiten; ausgenommen: Formular-Bestätigung */
const COLLECTIONS: Array<[collection: string, prefix: string]> = [
	["pages", "/"],
	["leistungen", "/leistungen/"],
	["loesungen_seiten", "/loesungen/"],
	["referenz_seiten", "/referenz/"],
	["review_seiten", "/review/"],
];
const EXCLUDE = new Set(["/bestatigung"]);

export const GET: APIRoute = async () => {
	const paths: string[] = [];
	for (const [collection, prefix] of COLLECTIONS) {
		const { entries } = await getEmDashCollection(collection, { status: "published" } as any);
		for (const e of entries as any[]) {
			if (e.data?.seo_extra?.robots?.includes?.("noindex")) continue;
			const path = e.id === "startseite" ? "/" : prefix + e.id;
			if (!EXCLUDE.has(path)) paths.push(path);
		}
	}
	paths.sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)));
	const urls = paths.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join("\n");
	const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
	return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
