/**
 * Lädt eine Seite aus dem CMS (Bausteinseiten, Leistungen, Referenzen, Reviews, Lösungen)
 * und baut daraus die SEO-Angaben.
 */
import type { AstroGlobal } from "astro";
import { getEmDashEntry } from "emdash";
import type { SeoProps } from "../components/Seo.astro";

export const SITE = "https://www.thepeaklab.com";
const DEFAULT_OG_IMAGE = `${SITE}/images/tpl-opengraph.png`;

export type PageCollection = "pages" | "leistungen" | "referenz_seiten" | "review_seiten" | "loesungen_seiten";

export async function loadPage(Astro: AstroGlobal, collection: PageCollection, slug: string | undefined) {
	if (!slug) return null;
	const { entry, cacheHint } = await getEmDashEntry(collection, slug);
	if (!entry) return null;
	if (Astro.cache?.enabled && cacheHint) Astro.cache.set(cacheHint);

	const data = entry.data as Record<string, any>;
	const title = data.seo_titel || data.title || "";
	const description = data.seo_beschreibung || "";
	const path = Astro.url.pathname.replace(/\/+$/, "") || "/";
	const seo: SeoProps = {
		title,
		description,
		ogTitle: title,
		ogDescription: description,
		ogImage: data.og_bild || DEFAULT_OG_IMAGE,
		ogType: "website",
		twitterTitle: title,
		twitterDescription: description,
		twitterCard: "summary_large_image",
		canonical: SITE + path,
		...(data.seo_extra && typeof data.seo_extra === "object" ? data.seo_extra : {}),
	};

	return {
		data,
		seo,
		abschnitte: (Array.isArray(data.abschnitte) ? data.abschnitte : []) as Array<Record<string, any>>,
		// Bearbeitungsmodus: Klick in den Inhalt öffnet den Eintrag im Admin (Feld "abschnitte")
		edit: ((entry as any).edit?.abschnitte as Record<string, string> | undefined) ?? {},
	};
}

export type LoadedPage = NonNullable<Awaited<ReturnType<typeof loadPage>>>;
