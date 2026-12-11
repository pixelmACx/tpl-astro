# thepeaklab.com – Astro + EmDash

Die Website von the peak lab, migriert von Webflow auf **Astro 7 + EmDash CMS**.
Sie läuft auf **Cloudflare Workers** mit D1 (Datenbank) und R2 (Medien).

## Schnellstart

```bash
npm install
npm run dev
```

- Website: http://localhost:4321
- CMS-Admin: http://localhost:4321/_emdash/admin

**Beim ersten Start** ist die Datenbank leer. Über den Setup-Assistenten im Admin („Beispielinhalte übernehmen“ aktivieren) oder lokal über
http://localhost:4321/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin
werden alle CMS-Inhalte aus `seed/seed.json` eingespielt. Die Bilder werden dabei vom Webflow-CDN geladen und in die Mediathek (R2) übernommen.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/pages/**.astro` | Eine Datei pro Seite, 1:1 aus Webflow (Markup, Klassen, `data-w-id`) |
| `src/layouts/WebflowLayout.astro` | Gemeinsamer `<head>`, `data-wf-page`/`data-wf-site` für Webflow-Interactions |
| `src/components/webflow/Nav.astro`, `Footer.astro` | Navigation (aktiver Menüpunkt automatisch) und Footer |
| `src/components/CmsList.astro` | Ersatz für Webflow-Collection-Lists; rendert EmDash-Inhalte in das Original-Markup |
| `src/components/Seo.astro` | Title, Description, Open Graph, Twitter, Canonical, JSON-LD |
| `src/pages/sitemap.xml.ts`, `robots.txt.ts` | Sitemap und robots.txt |
| `src/middleware.ts` | 301 von `.html`-URLs und Slash am Ende, Platz für eigene Weiterleitungen |
| `public/css`, `public/js` | Webflow-CSS und `webflow.js` (Interactions, Navbar, Slider, Lottie) |
| `public/vendor` | jQuery 3.5.1 und GSAP 3.15.0, selbst gehostet (vorher Webflow-CDN) |
| `seed/seed.json` | CMS-Schema + Inhalte aus Webflow |
| `scripts/` | Migrationsskripte (siehe unten) |

### CMS-Collections (EmDash)

| Collection | aus Webflow | genutzt auf |
| --- | --- | --- |
| `referenzen` (+ Taxonomie `kategorie`) | Referenzliste, Projekt-Kategorien | Startseite, Projekte, Leistungs-Detailseiten (gefiltert nach Kategorie) |
| `kunden_logos` | Kunden-Logos | Startseite, Leistungen, Projekte |
| `benefits` | Benefits | Karriere |
| `jobs` | Personio Jobs | Karriere |
| `team_slider` | Team Sliders | Team |
| `next_nav` | Next site Navigations | „Weiter“-Link unten auf jeder Seite |

Die Texte der Seiten selbst (Leistungen, Lösungen, Referenz-Detailseiten …) liegen als Markup in `src/pages`. Änderungen daran passieren im Code.

## Migrationsskripte

Neu aus einem Webflow-Export erzeugen (überschreibt `src/pages`, `public/{css,js,fonts,images,documents}`, Layout, Nav, Footer):

```bash
pip3 install beautifulsoup4
python3 scripts/convert-webflow.py ./tpl-2023.webflow   # Code-Export aus Webflow
python3 scripts/build-seed.py                            # seed/seed.json aus scripts/data/webflow-cms.json
bash scripts/smoke-test.sh                               # alle Seiten lokal abrufen und prüfen
```

`scripts/convert-report.txt` listet, was der Konverter erkannt hat.

## Deployment (Cloudflare)

```bash
npx wrangler login
npx wrangler d1 create tpl-website          # ID in wrangler.jsonc unter d1_databases eintragen
npx wrangler r2 bucket create tpl-website-media
npm run deploy
```

Danach im Admin (`/_emdash/admin`) den Setup-Assistenten durchlaufen (Inhalte übernehmen) und die Domain in Cloudflare auf den Worker legen.

## Offene Punkte

- **Sortierung prüfen:** Referenzen auf Startseite/Projekte sind absteigend nach „Sortierung (Startseite)“ sortiert, Leistungsseiten nach Kategorie gefiltert. Das ist aus den Webflow-Feldern abgeleitet. Bitte mit der Live-Seite abgleichen.
- **Webflow-301-Weiterleitungen:** Sind in Webflow unter *Site settings → Publishing* eingetragen und per API nicht lesbar. Bitte dort ablesen und in `src/middleware.ts` (REDIRECTS) eintragen.
- **Lizenzen:** GSAP liegt unter der GSAP Standard License, die seit 2025 kostenlos ist.
