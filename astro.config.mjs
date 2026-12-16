import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1 } from "@emdash-cms/cloudflare";
// import { r2 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			// Mediathek (Uploads im Admin) braucht R2 – im Cloudflare-Konto aktivieren, dann diese Zeile
			// und "r2_buckets" in wrangler.jsonc wieder einkommentieren:
			// storage: r2({ binding: "MEDIA" }),
		}),
	],
	devToolbar: { enabled: false },
});
