/**
 * Lädt eine Baukasten-Seite (Referenz, Review, Lösung) aus EmDash und rendert ihre Abschnitte.
 * Wird von src/pages/{referenz,review,loesungen}/[slug].astro genutzt.
 */
import type { AstroGlobal } from "astro";
import { getEmDashEntry } from "emdash";
import { renderBlocks } from "./blocks.mjs";

const SITE = "https://www.thepeaklab.com";

export async function loadCmsPage(Astro: AstroGlobal, collection: string) {
	const slug = Astro.params.slug;
	if (!slug) return null;
	const { entry, cacheHint } = await getEmDashEntry(collection, slug);
	if (!entry) return null;
	if (Astro.cache?.enabled && cacheHint) Astro.cache.set(cacheHint);

	const data = entry.data as Record<string, any>;
	const title = data.seo_titel || data.title || "";
	const description = data.seo_beschreibung || "";
	const ogImage = data.og_bild || `${SITE}/images/tpl-opengraph.png`;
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
		canonical: SITE + Astro.url.pathname,
		...(data.seo_extra && typeof data.seo_extra === "object" ? data.seo_extra : {}),
	};

	const resolve = (Astro.locals as any)?.emdash?.getPublicMediaUrl;
	const html = renderBlocks(data.abschnitte, {
		mediaUrl: (key: string) => (typeof resolve === "function" ? resolve(key) : `/_emdash/api/media/file/${key}`),
	});

	return {
		data,
		seo,
		html,
		css: data.seiten_css || "",
		wfPage: data.wf_page || "",
		mainClass: ["main-wrapper", data.seitenklasse].filter(Boolean).join(" "),
		// Bearbeitungsmodus: Klick in den Inhalt öffnet den Eintrag im Admin (Feld "abschnitte")
		edit: (((entry as any).edit?.abschnitte as Record<string, string> | undefined) ?? {}),
	};
}
