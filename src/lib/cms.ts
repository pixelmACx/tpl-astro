/**
 * Lesen von Listen-Collections (Referenzen, Kundenlogos, Benefits, Jobs, Team-Slider, Weiter-Navigation).
 */
import type { AstroGlobal } from "astro";
import { getEmDashCollection } from "emdash";

type Query = { orderBy?: Record<string, "asc" | "desc">; where?: Record<string, string | string[]>; limit?: number };

/** Veröffentlichte Einträge einer Collection (Cache-Hinweis wird gesetzt) */
export async function loadList<T = Record<string, any>>(Astro: AstroGlobal, collection: string, query: Query = {}): Promise<T[]> {
	const { entries, cacheHint } = await getEmDashCollection(collection, { status: "published", ...query } as any);
	if (Astro.cache?.enabled && cacheHint) Astro.cache.set(cacheHint);
	return entries.map((e: any) => e.data as T);
}

const SEITEN_COLLECTIONS: Array<[collection: string, prefix: string]> = [
	["pages", "/"],
	["leistungen", "/leistungen/"],
	["referenz_seiten", "/referenz/"],
	["review_seiten", "/review/"],
	["loesungen_seiten", "/loesungen/"],
];

/** Pfade aller veröffentlichten Seiten (für die Weiter-Navigation) */
export async function publishedPaths(Astro: AstroGlobal): Promise<Set<string>> {
	const paths = new Set<string>();
	await Promise.all(
		SEITEN_COLLECTIONS.map(async ([collection, prefix]) => {
			const { entries } = await getEmDashCollection(collection, { status: "published" } as any);
			for (const e of entries as any[]) paths.add(e.id === "startseite" ? "/" : prefix + e.id);
		}),
	);
	return paths;
}
