import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1 } from "@emdash-cms/cloudflare";
// import { r2 } from "@emdash-cms/cloudflare";
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";
import { assetVersion, minifyStaticAssets } from "./scripts/perf/assets.mjs";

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
		// Performance: CSS/JS aus public/ beim Build minifizieren (Quelldateien bleiben unverändert)
		minifyStaticAssets(),
	],
	vite: {
		// Versionsstempel für /css und /js (?v=…), damit sie dauerhaft gecacht werden können
		define: { __ASSET_VERSION__: JSON.stringify(assetVersion()) },
	},
	devToolbar: { enabled: false },
});
