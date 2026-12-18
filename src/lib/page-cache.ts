/**
 * Edge-Cache für öffentliche HTML-Seiten (Cloudflare Cache API, pro Rechenzentrum).
 *
 * Ohne Cache wird jede Seite bei jedem Aufruf neu aus D1 gerendert (~200 ms Serverzeit).
 * Mit Cache kommt sie nach dem ersten Aufruf direkt aus dem Rechenzentrum.
 *
 * Regeln:
 *  - nur GET, nur Seiten ohne Query-Parameter, nie /_emdash, /_astro, /api
 *  - nie für angemeldete Redakteure (EmDash-/Session-Cookies) → Bearbeitungsmodus bleibt live
 *  - nur 200er-HTML ohne Set-Cookie
 *  - Lebensdauer PAGE_TTL: Änderungen aus dem CMS sind spätestens danach überall sichtbar
 *  - jede neue Version (Deploy) nutzt einen eigenen Cache-Schlüssel → nach Deploy sofort aktuell
 */
export const PAGE_TTL = 300; // Sekunden

const SKIP_PREFIXES = ["/_emdash", "/_astro", "/_image", "/_server-islands", "/api/"];
const EDITOR_COOKIE = /(?:^|;\s*)(emdash[\w-]*|astro[\w-]*session[\w-]*|session[\w-]*)=/i;

declare const __ASSET_VERSION__: string;
const VERSION = typeof __ASSET_VERSION__ === "string" ? __ASSET_VERSION__ : "dev";

export function isCacheable(request: Request, url: URL): boolean {
	if (request.method !== "GET") return false;
	if (url.search) return false;
	if (SKIP_PREFIXES.some((p) => url.pathname.startsWith(p))) return false;
	if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return false; // Dateien (robots.txt, sitemap.xml …) selbst steuern lassen
	if (EDITOR_COOKIE.test(request.headers.get("cookie") ?? "")) return false;
	return true;
}

function cacheKey(url: URL): Request {
	// Versionsstempel im Schlüssel: neuer Deploy → neuer Cache
	return new Request(`${url.origin}${url.pathname}?__v=${VERSION}`, { method: "GET" });
}

function cacheStore(): Cache | undefined {
	try {
		return (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
	} catch {
		return undefined;
	}
}

export async function readPageCache(url: URL): Promise<Response | undefined> {
	const store = cacheStore();
	if (!store) return undefined;
	try {
		const hit = await store.match(cacheKey(url));
		if (!hit) return undefined;
		const res = new Response(hit.body, hit);
		res.headers.set("X-Page-Cache", "HIT");
		res.headers.set("Cache-Control", BROWSER_CACHE);
		return res;
	} catch {
		return undefined;
	}
}

/** Browser: HTML immer kurz prüfen, damit CMS-Änderungen ankommen (Dateien selbst sind lange gecacht). */
export const BROWSER_CACHE = "public, max-age=0, must-revalidate";

export function writePageCache(url: URL, response: Response, waitUntil?: (p: Promise<unknown>) => void): Response {
	const store = cacheStore();
	const type = response.headers.get("content-type") ?? "";
	if (!store || response.status !== 200 || !type.includes("text/html") || response.headers.has("set-cookie")) {
		return response;
	}
	const cc = response.headers.get("cache-control") ?? "";
	if (/no-store|private/i.test(cc)) return response;

	const [forClient, forCache] = response.body ? response.body.tee() : [null, null];
	const client = new Response(forClient, response);
	client.headers.set("X-Page-Cache", "MISS");
	client.headers.set("Cache-Control", BROWSER_CACHE);

	const stored = new Response(forCache, response);
	stored.headers.set("Cache-Control", `public, max-age=${PAGE_TTL}`);
	stored.headers.delete("X-Page-Cache");
	const put = store.put(cacheKey(url), stored).catch(() => undefined);
	if (waitUntil) waitUntil(put);
	return client;
}
