import { defineMiddleware } from "astro:middleware";
import { NOINDEX, isProductionHost } from "./lib/staging";
import { isCacheable, readPageCache, writePageCache } from "./lib/page-cache";
import { addImageDimensions } from "./lib/image-dimensions";
import { contentSecurityPolicy } from "./lib/csp";

declare const __ASSET_VERSION__: string;
const ASSET_VERSION = typeof __ASSET_VERSION__ === "string" ? __ASSET_VERSION__ : "dev";
/** /css/… und /js/… bekommen ?v=<Hash>, damit sie dauerhaft gecacht werden dürfen (siehe public/_headers). */
const ASSET_LINK = /((?:href|src)=["'])(\/(?:css|js)\/[^"'?#]+\.(?:css|js))(["'])/g;

/** Optionaler Passwortschutz der Testumgebung: Secret STAGING_PASSWORD setzen (Benutzername beliebig). */
async function stagingPassword(): Promise<string | undefined> {
	try {
		const { env } = await import("cloudflare:workers");
		return (env as Record<string, string | undefined>).STAGING_PASSWORD || undefined;
	} catch {
		return undefined;
	}
}

function hasPassword(request: Request, password: string): boolean {
	const auth = request.headers.get("authorization") ?? "";
	if (!auth.startsWith("Basic ")) return false;
	try {
		const decoded = atob(auth.slice(6));
		return decoded.slice(decoded.indexOf(":") + 1) === password;
	} catch {
		return false;
	}
}

/**
 * URL-Kompatibilität zur Webflow-Seite:
 *  - /seite.html und /seite/index.html  -> 301 auf /seite
 *  - /seite/ (Slash am Ende)            -> 301 auf /seite
 *  - Weitere feste Weiterleitungen in REDIRECTS (z.B. aus Webflow übernehmen)
 *
 * Testumgebung (jeder Host außer www.thepeaklab.com):
 *  - X-Robots-Tag: noindex auf jeder Antwort (zusätzlich Meta-Tag + robots.txt "Disallow: /")
 *  - optional Passwortschutz über das Secret STAGING_PASSWORD (gilt nicht für /_emdash: Admin und
 *    MCP haben eine eigene Anmeldung, der Chat-Zugang braucht den Authorization-Header selbst)
 */
const REDIRECTS: Record<string, string> = {
	// "/alte-seite": "/neue-seite",
};

export const onRequest = defineMiddleware(async (ctx, next) => {
	const { pathname, search, hostname } = ctx.url;
	const staging = !isProductionHost(hostname);
	// Testseiten (/neu/…) auch auf der echten Domain nie indexieren
	const noindex = staging || pathname === "/neu" || pathname.startsWith("/neu/");

	if (staging && !pathname.startsWith("/_emdash")) {
		const password = await stagingPassword();
		if (password && !hasPassword(ctx.request, password)) {
			return new Response("Testumgebung – bitte anmelden.", {
				status: 401,
				headers: { "WWW-Authenticate": 'Basic realm="the peak lab - Testumgebung", charset="UTF-8"', "X-Robots-Tag": NOINDEX },
			});
		}
	}

	// Edge-Cache: öffentliche Seiten direkt aus dem Rechenzentrum ausliefern
	const cacheable = isCacheable(ctx.request, ctx.url);
	if (cacheable) {
		const hit = await readPageCache(ctx.url);
		if (hit) return finalize(hit, noindex);
	}

	let response = await route(ctx, next, pathname, search);
	if (!pathname.startsWith("/_emdash")) response = await optimizeHtml(response, !staging);
	if (cacheable) {
		const cf = (ctx.locals as { cfContext?: { waitUntil(p: Promise<unknown>): void } }).cfContext;
		response = writePageCache(ctx.url, response, cf ? (p) => cf.waitUntil(p) : undefined);
	}
	return finalize(response, noindex);
});

/** HTML nachbearbeiten: Versionsstempel an CSS/JS, Sicherheits-Header. */
async function optimizeHtml(response: Response, production: boolean): Promise<Response> {
	if (!(response.headers.get("content-type") ?? "").includes("text/html") || !response.body) return response;
	let html = (await response.text()).replace(ASSET_LINK, `$1$2?v=${ASSET_VERSION}$3`);
	html = addImageDimensions(html);
	const out = new Response(html, response);
	const h = out.headers;
	if (!h.has("X-Frame-Options")) h.set("X-Frame-Options", "SAMEORIGIN");
	if (!h.has("X-Content-Type-Options")) h.set("X-Content-Type-Options", "nosniff");
	if (!h.has("Referrer-Policy")) h.set("Referrer-Policy", "strict-origin-when-cross-origin");
	if (!h.has("Cross-Origin-Opener-Policy")) h.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
	if (production && !h.has("Strict-Transport-Security")) h.set("Strict-Transport-Security", "max-age=31536000");
	const csp = contentSecurityPolicy();
	h.set(csp.header, csp.value);
	h.delete("content-length");
	return out;
}

function finalize(response: Response, noindex: boolean): Response {
	if (noindex) {
		try {
			response.headers.set("X-Robots-Tag", NOINDEX);
		} catch {
			// unveränderliche Header (z. B. Redirect-Antworten): neue Antwort mit Header
			const copy = new Response(response.body, response);
			copy.headers.set("X-Robots-Tag", NOINDEX);
			return copy;
		}
	}
	return response;
}

async function route(ctx: Parameters<Parameters<typeof defineMiddleware>[0]>[0], next: () => Promise<Response>, pathname: string, search: string) {
	if (pathname.startsWith("/_emdash") || pathname.startsWith("/_astro")) return next();
	if (REDIRECTS[pathname]) return ctx.redirect(REDIRECTS[pathname] + search, 301);
	let p = pathname;
	if (p.endsWith("/index.html")) p = p.slice(0, -"/index.html".length) || "/";
	else if (p.endsWith(".html")) p = p.slice(0, -5);
	if (p.length > 1 && p.endsWith("/")) p = p.replace(/\/+$/, "");
	if (p !== pathname) return ctx.redirect(p + search, 301);
	return next();
}
