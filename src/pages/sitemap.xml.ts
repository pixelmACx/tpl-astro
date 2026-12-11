import type { APIRoute } from "astro";
import pages from "../data/pages.json";

const SITE = "https://www.thepeaklab.com";
// Nicht in die Sitemap: Fehlerseite, Formular-Bestätigung, alles mit noindex
const EXCLUDE = new Set(["/404", "/bestatigung"]);

export const GET: APIRoute = () => {
	const urls = (pages as Array<{ route: string; robots?: string | null }>)
		.filter((p) => !EXCLUDE.has(p.route) && !(p.robots ?? "").includes("noindex"))
		.map((p) => `  <url><loc>${SITE}${p.route === "/" ? "/" : p.route}</loc></url>`)
		.join("\n");
	const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
	return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
