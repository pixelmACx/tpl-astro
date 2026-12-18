/**
 * Lädt eine aus Bausteinen gebaute Seite (Collections "pages" und "leistungen").
 * Die Abschnitte rendert src/components/blocks/Abschnitte.astro, den Rahmen
 * (Navigation, Weiter-Navigation, Footer, Skripte) src/components/BausteinSeite.astro.
 */
import type { AstroGlobal } from "astro";
import { getEmDashEntry } from "emdash";
import { NOINDEX } from "./staging";

const SITE = "https://www.thepeaklab.com";

export async function loadBausteinSeite(Astro: AstroGlobal, collection: "pages" | "leistungen", slug: string | undefined) {
	if (!slug) return null;
	const { entry, cacheHint } = await getEmDashEntry(collection, slug);
	if (!entry) return null;
	if (Astro.cache?.enabled && cacheHint) Astro.cache.set(cacheHint);

	const data = entry.data as Record<string, any>;
	const title = data.seo_titel || data.title || "";
	const description = data.seo_beschreibung || "";
	const ogImage = data.og_bild || `${SITE}/images/tpl-opengraph.png`;
	// Testseiten unter /neu/…: nie indexieren (auch nicht auf der echten Domain), Canonical auf die echte Adresse
	const path = Astro.url.pathname.replace(/\/+$/, "") || "/";
	const vorschau = path === "/neu" || path.startsWith("/neu/");
	const echtePfad = vorschau ? path.slice(4) || "/" : path;
	const seo = {
		title,
		description,
		ogTitle: title,
		ogDescription: description,
		ogImage,
		ogType: "website",
		twitterTitle: title,
		twitterDescription: description,
		twitterCard: "summary_large_image",
		canonical: SITE + (echtePfad === "/startseite" ? "/" : echtePfad),
		...(data.seo_extra && typeof data.seo_extra === "object" ? data.seo_extra : {}),
		...(vorschau ? { robots: NOINDEX } : {}),
	};

	return {
		data,
		seo,
		abschnitte: Array.isArray(data.abschnitte) ? data.abschnitte : [],
		// Bearbeitungsmodus: Klick in den Inhalt öffnet den Eintrag im Admin (Feld "abschnitte")
		edit: ((entry as any).edit?.abschnitte as Record<string, string> | undefined) ?? {},
	};
}
