/**
 * Content Security Policy für alle öffentlichen Seiten.
 *
 * MODE:
 *  - "report-only": Browser meldet Verstöße nur in der Konsole, blockiert nichts (Einführungsphase)
 *  - "enforce":     Browser blockiert alles, was hier nicht erlaubt ist
 *
 * Neuer externer Dienst (Tracking, Embed, Formular …)? Host unten eintragen, sonst wird er blockiert.
 * 'unsafe-inline' bei Scripts ist nötig, solange der Webflow-Code eingebettete <script>-Blöcke enthält.
 */
export const MODE: "report-only" | "enforce" = "report-only";

const SELF = "'self'";
const USERCENTRICS = "https://*.usercentrics.eu";
const LEADFEEDER = "https://*.lfeeder.com";
const VIMEO = "https://player.vimeo.com";
const PIPEDRIVE = "https://webforms.pipedrive.com";
const TURNSTILE = "https://challenges.cloudflare.com";

const DIRECTIVES: Record<string, string[]> = {
	"default-src": [SELF],
	"script-src": [SELF, "'unsafe-inline'", USERCENTRICS, LEADFEEDER, VIMEO, PIPEDRIVE, TURNSTILE, "https://cdn.jsdelivr.net"],
	"style-src": [SELF, "'unsafe-inline'", USERCENTRICS, PIPEDRIVE],
	"img-src": [SELF, "data:", "blob:", "https:"],
	"font-src": [SELF, "data:", USERCENTRICS],
	"connect-src": [SELF, USERCENTRICS, LEADFEEDER, PIPEDRIVE, TURNSTILE, "https://formdata.webflow.com"],
	"media-src": [SELF, "blob:", "https://drszhlvtq0f4l.cloudfront.net"],
	"frame-src": [SELF, VIMEO, PIPEDRIVE, TURNSTILE, USERCENTRICS],
	"worker-src": [SELF, "blob:"],
	"form-action": [SELF, PIPEDRIVE, "https://formdata.webflow.com"],
	"object-src": ["'none'"],
	"base-uri": [SELF],
	"frame-ancestors": [SELF],
};

const VALUE = Object.entries(DIRECTIVES)
	.map(([k, v]) => `${k} ${v.join(" ")}`)
	.join("; ");

export function contentSecurityPolicy(): { header: string; value: string } {
	return {
		header: MODE === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
		value: VALUE,
	};
}
