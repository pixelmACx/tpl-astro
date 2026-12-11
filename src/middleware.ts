import { defineMiddleware } from "astro:middleware";

/**
 * URL-Kompatibilität zur Webflow-Seite:
 *  - /seite.html und /seite/index.html  -> 301 auf /seite
 *  - /seite/ (Slash am Ende)            -> 301 auf /seite
 *  - Weitere feste Weiterleitungen in REDIRECTS (z.B. aus Webflow übernehmen)
 */
const REDIRECTS: Record<string, string> = {
	// "/alte-seite": "/neue-seite",
};

export const onRequest = defineMiddleware((ctx, next) => {
	const { pathname, search } = ctx.url;
	if (pathname.startsWith("/_emdash") || pathname.startsWith("/_astro")) return next();
	if (REDIRECTS[pathname]) return ctx.redirect(REDIRECTS[pathname] + search, 301);
	let p = pathname;
	if (p.endsWith("/index.html")) p = p.slice(0, -"/index.html".length) || "/";
	else if (p.endsWith(".html")) p = p.slice(0, -5);
	if (p.length > 1 && p.endsWith("/")) p = p.replace(/\/+$/, "");
	if (p !== pathname) return ctx.redirect(p + search, 301);
	return next();
});
