import type { APIRoute } from "astro";
import { isProductionHost } from "../lib/staging";

// Produktion: normale Regeln. Testumgebung (jeder andere Host): komplett gesperrt.
export const GET: APIRoute = ({ url }) =>
	new Response(
		(isProductionHost(url.hostname)
			? ["User-agent: *", "Disallow: /_emdash/", "", "Sitemap: https://www.thepeaklab.com/sitemap.xml", ""]
			: ["User-agent: *", "Disallow: /", ""]
		).join("\n"),
		{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
	);
