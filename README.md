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

## Im Team arbeiten

Branches, Pull Requests, Vorschau-URLs und Regeln für Claude: siehe [`docs/TEAM-WORKFLOW.md`](docs/TEAM-WORKFLOW.md) und [`CLAUDE.md`](CLAUDE.md).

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

**Listen** (wie bisher aus den Webflow-Collections):

| Collection | aus Webflow | genutzt auf |
| --- | --- | --- |
| `referenzen` (+ Taxonomie `kategorie`) | Referenzliste, Projekt-Kategorien | Startseite, Projekte, Leistungs-Detailseiten (gefiltert nach Kategorie) |
| `kunden_logos` | Kunden-Logos | Startseite, Leistungen, Projekte |
| `benefits` | Benefits | Karriere |
| `jobs` | Personio Jobs | Karriere |
| `team_slider` | Team Sliders | Team |
| `next_nav` | Next site Navigations | „Weiter“-Link unten auf jeder Seite |

**Seiten als Baukasten** – eine Seite = eine Liste von Abschnitten (Feldtyp `blocks`). Neue Seiten lassen sich im Admin anlegen.

| Collection | URL | Bausteine |
| --- | --- | --- |
| `referenz_seiten` | `/referenz/{slug}` | Bühne, Überblick mit Leistungen, Text + Bild, Großes Bild/Video, Merkmale, Abschluss mit Button, Sonderabschnitt |
| `review_seiten` | `/review/{slug}` | wie Referenzen |
| `loesungen_seiten` | `/loesungen/{slug}` | Bühne, Inhalt mit Punkten, Statement mit Bild, Sonderabschnitt |

Renderer: `src/lib/blocks.mjs` (erzeugt exakt das Webflow-Markup), Laden: `src/lib/cms-page.ts`, Routen: `src/pages/{referenz,review,loesungen}/[slug].astro`.
„Sonderabschnitte“ sind einmalige Layouts (Farbpaletten, Typo-Tafeln, Technologie-Tabellen …), die als HTML gespeichert sind; Übersicht in `scripts/data/cms-pages-report.txt`.

**Texte & Bilder der übrigen Seiten** – Collection `seiten` (Startseite, Leistungen + 4 Detailseiten, Lösungen-Übersicht, Projekte, Team, Karriere, Kontakt, Bestätigung, Impressum, Datenschutz). Das Layout bleibt im Code; jede Überschrift, jeder Text, jedes Bild ist ein Feld. Im Code liest `t.h("<schlüssel>")` bzw. `t.img(...)` den Wert (`src/lib/page-texts.ts`); fehlt er im CMS, gilt der Originalinhalt aus `src/data/seiten/<seite>.json`.
Neue Texte/Bilder im Layout: Element im Code anlegen und einen Baustein mit eigenem `_key` in `src/data/seiten/<seite>.json` + im CMS ergänzen.

Alle Seiten-Collections haben Entwürfe und Versionen: Änderungen gehen erst nach „Veröffentlichen“ live.

### Bearbeiten per Chat (MCP)

Jede EmDash-Seite hat einen MCP-Server unter `/_emdash/api/mcp`. Damit können Redakteur:innen in Claude (oder ChatGPT) Inhalte in normaler Sprache ändern („Ändere auf der MARVIN-Referenz die Überschrift in …“, „Lege eine neue Referenz für … an“).

- **Claude:** Settings → Connectors → *Add custom connector* → `https://<domain>/_emdash/api/mcp` → anmelden und Rechte freigeben. Bei Team-/Enterprise-Plänen fügt zuerst ein Owner den Connector hinzu.
- Rechte: Der Chat darf nie mehr als die Rolle der Person (Admin, Editor, Author, Contributor). Für Redaktion: Rolle *Editor*, beim Freigeben nur Inhalts- und Medienrechte anhaken.
- Empfehlung an die Redaktion: Änderungen als Entwurf machen lassen, im Admin prüfen, dann veröffentlichen.
- Lokal: `http://localhost:4321/_emdash/api/mcp` (z. B. für Claude Code / Claude Desktop). Der Chat in claude.ai braucht eine öffentlich erreichbare Adresse, also erst nach dem Deployment.

## Migrationsskripte

Einmalig ausgeführt (die Quell-Seiten sind danach durch CMS-Inhalte ersetzt, Stand in Git):

```bash
python3 scripts/build-cms-pages.py    # Referenz-/Review-/Lösungsseiten -> Bausteine (prüft jeden Baustein per Rückrendering gegen das Original)
python3 scripts/build-page-texts.py   # übrige Seiten: Texte & Bilder -> Collection "seiten"
python3 scripts/build-seed.py         # seed/seed.json neu schreiben
```

**Bestehende Datenbank ergänzen** (der Seed greift sonst nur bei leerer DB): Dev-Server stoppen, dann

```bash
npx emdash seed seed/seed.json --database .wrangler/state/v3/d1/miniflare-D1DatabaseObject/<datei>.sqlite --skip-media --on-conflict skip
```

Produktion (D1) bekommt die Inhalte über den Setup-Assistenten beim ersten Start.

Ursprünglicher Webflow-Import:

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
npx wrangler login                                # einmalig, öffnet den Browser
npx wrangler secret put EMDASH_ENCRYPTION_KEY     # Wert aus .env
npx wrangler secret put STAGING_PASSWORD          # optional: Passwortschutz der Testumgebung
npm run deploy                                    # legt D1/R2/KV beim ersten Mal an
```

Danach im Admin (`/_emdash/admin`) den Setup-Assistenten durchlaufen („Beispielinhalte übernehmen“ aktivieren) und den ersten Admin per Passkey anlegen.

### Schutz vor Indexierung (Testumgebung)

Gesteuert über den Hostnamen (`src/lib/staging.ts`): Nur `www.thepeaklab.com` / `thepeaklab.com` sind Produktion. Jede andere Adresse (`*.workers.dev`, Preview-URLs, Staging-Domain, localhost) bekommt automatisch

- `X-Robots-Tag: noindex, nofollow, …` auf jeder Antwort (`src/middleware.ts`)
- `<meta name="robots" content="noindex, …">` (`src/layouts/WebflowLayout.astro`)
- `robots.txt` mit `Disallow: /` (`src/pages/robots.txt.ts`)
- optional Basic-Auth, sobald das Secret `STAGING_PASSWORD` gesetzt ist (Benutzername beliebig). `/_emdash` (Admin, MCP-Chat) ist davon ausgenommen und hat eine eigene Anmeldung.

Beim Umzug auf die echte Domain ist nichts umzustellen; `STAGING_PASSWORD` dann mit `npx wrangler secret delete STAGING_PASSWORD` entfernen.

## Offene Punkte

- **Bilder der Listen-Collections:** Der Seed lädt Thumbnails/Logos/Icons vom Webflow-CDN (`cdn.prod.website-files.com`). Vor der Webflow-Kündigung lokal nach `public/images` holen oder in die Mediathek übernehmen.
- **Navigation und Footer** sind noch im Code (`src/components/webflow/`), nicht im CMS.

- **Sortierung prüfen:** Referenzen auf Startseite/Projekte sind absteigend nach „Sortierung (Startseite)“ sortiert, Leistungsseiten nach Kategorie gefiltert. Das ist aus den Webflow-Feldern abgeleitet. Bitte mit der Live-Seite abgleichen.
- **Webflow-301-Weiterleitungen:** Sind in Webflow unter *Site settings → Publishing* eingetragen und per API nicht lesbar. Bitte dort ablesen und in `src/middleware.ts` (REDIRECTS) eintragen.
- **Lizenzen:** GSAP liegt unter der GSAP Standard License, die seit 2025 kostenlos ist.
