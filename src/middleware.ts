import { defineMiddleware } from "astro:middleware";
import { NOINDEX, isProductionHost } from "./lib/staging";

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

	if (staging && !pathname.startsWith("/_emdash")) {
		const password = await stagingPassword();
		if (password && !hasPassword(ctx.request, password)) {
			return new Response("Testumgebung – bitte anmelden.", {
				status: 401,
				headers: { "WWW-Authenticate": 'Basic realm="the peak lab - Testumgebung", charset="UTF-8"', "X-Robots-Tag": NOINDEX },
			});
		}
	}

	const response = await route(ctx, next, pathname, search);
	if (staging) {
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
});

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
