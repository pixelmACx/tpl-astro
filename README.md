# thepeaklab.com – Astro + EmDash

Die Website von the peak lab auf **Astro 7 + EmDash CMS**, betrieben auf **Cloudflare Workers** mit D1 (Datenbank) und R2 (Medien).

## Schnellstart

```bash
npm install
npm run dev
```

- Website: http://localhost:4321
- CMS-Admin: http://localhost:4321/_emdash/admin
- Alle Bausteine auf einer Seite: http://localhost:4321/bausteine (nicht indexiert)

**Beim ersten Start** ist die Datenbank leer. Über den Setup-Assistenten im Admin („Beispielinhalte übernehmen“ aktivieren) oder lokal über
http://localhost:4321/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin
werden alle Inhalte aus `seed/seed.json` eingespielt.

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Entwicklungsserver |
| `npm run build` | Produktions-Build (misst vorher alle Bilder, siehe unten) |
| `npm run typecheck` | `astro check` |
| `bash scripts/smoke-test.sh` | alle Seiten der Sitemap lokal abrufen und prüfen |

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/pages/` | Routen: `/`, `/[slug]`, `/leistungen/[slug]`, `/loesungen/[slug]`, `/referenz/[slug]`, `/review/[slug]`, 404, Sitemap, robots.txt |
| `src/layouts/BaseLayout.astro` | `<head>` (SEO, Schriften, Consent, Leadfeeder), globale Styles und Scripte |
| `src/layouts/PageLayout.astro` | Seitenrahmen: Kopfbereich, Inhalt, „Weiter zu …“, Fußbereich |
| `src/components/CmsSeite.astro` | eine Seite aus dem CMS: Rahmen + Abschnitte |
| `src/components/bausteine/` | ein Baustein = eine Komponente; Zuordnung in `Abschnitte.astro` |
| `src/components/listen/` | Listen aus Collections (Projekte, Kundenlogos, Benefits, Stellen) |
| `src/components/site/` | Kopfbereich, Fußbereich, Logo, Weiter-Navigation |
| `src/lib/` | Laden von Seiten und Listen, Navigation, SEO-/Staging-Regeln, Cache, CSP, Bausteinschema |
| `src/scripts/` | Verhalten im Browser (siehe unten) |
| `src/styles/` | CSS, Einstieg `global.css` (siehe unten) |
| `public/` | Schriften, Bilder, Lottie-Animationen |
| `seed/seed.json` | CMS-Schema + Inhalte |

### Inhalte (EmDash)

**Seiten aus Bausteinen** – jede Seite ist eine Liste von Abschnitten (Feldtyp `blocks`):

| Collection | URL | Bausteine |
| --- | --- | --- |
| `pages` | `/{slug}`, Startseite = Slug `startseite` | alle Bausteine aus `src/lib/baustein-schema.mjs` |
| `leistungen` | `/leistungen/{slug}` | wie `pages` |
| `referenz_seiten` | `/referenz/{slug}` | Bühne, Überblick, Text + Bild, Bild/Video, Merkmale, Abschluss, Sonderabschnitt |
| `review_seiten` | `/review/{slug}` | wie Referenzen |
| `loesungen_seiten` | `/loesungen/{slug}` | Bühne, Inhalt mit Punkten, Statement, Sonderabschnitt |

„Sonderabschnitte“ (`html`) sind einmalige Layouts (Farbpaletten, Typo-Tafeln, Technologie-Tabellen …), die als HTML im CMS liegen. Seiteneigene CSS-Regeln einer Referenz stehen im Feld `seiten_css`.

**Listen**: `referenzen` (+ Taxonomie `kategorie`), `kunden_logos`, `benefits`, `jobs`, `team_slider`, `next_nav` (Kette für „Weiter zu …“, Reihenfolge über das Feld `reihenfolge`).

Alle Seiten-Collections haben Entwürfe und Versionen: Änderungen gehen erst nach „Veröffentlichen“ live.

**Neuer Baustein:** Typ in `src/lib/baustein-schema.mjs` anlegen, `node scripts/sync-seed-schema.mjs` ausführen, Komponente in `src/components/bausteine/` bauen und in `Abschnitte.astro` eintragen.

### Styles

`src/styles/global.css` importiert die Dateien in fester Reihenfolge (sie ist Teil der Kaskade):
Schriften und Tokens → Basis → Layout → Typografie → Buttons → Kopf-/Fußbereich → Komponenten → Seitenbereiche → Bewegung.

- Farben, Abstände und Easing-Kurven als CSS-Variablen in `tokens.css` und `motion.css`
- Modifier-Klassen beginnen mit `is-` (z. B. `padding-top-bottom is-15rem`, `ref-split_component is-image-left`)
- Zustände setzt JavaScript ebenfalls als `is-…` (`is-open`, `is-current`, `is-revealed` …)

### Scripte im Browser

Einstieg `src/scripts/site.ts`; jedes Modul prüft selbst, ob seine Elemente auf der Seite vorkommen.

| Modul | Aufgabe |
| --- | --- |
| `ui/header.ts` | Dropdown, Mobilmenü, Kopfbereich beim Scrollen aus- und einblenden |
| `ui/reveal.ts` | Einblenden beim Scrollen (Liste der betroffenen Elemente an einer Stelle) |
| `ui/lottie.ts` | Lottie-Animationen (`data-lottie`, `data-lottie-play="loop|view|hover|menu"`), Player wird erst bei Bedarf geladen |
| `ui/slider.ts` | Bilder-Slider der Team-Bühne |
| `ui/media.ts` | Videos erst bei Sichtbarkeit laden, Showreel-Popup |
| `ui/chat-bubble.ts` | „Hi!“-Bubble mit Kontaktkarte |
| `ui/timeline.ts` | Fortschrittslinie der Prozess-Zeitleiste |
| `ui/services-accordion.js` | Leistungs-Akkordeon der Startseite (GSAP) |
| `anim/*.js` | Partikel-Animationen auf Canvas (GSAP, wird bei Bedarf geladen) |

Hover-Effekte sind reines CSS.

### Bilder

`public/images/` enthält jedes Bild in Originalgröße und – wo vorhanden – in Breiten-Varianten (`name-500w.avif`, `name-800w.avif` …). `src/data/image-srcsets.json` ordnet jedem Bild seine Varianten zu (`srcset`), `src/data/image-sizes.json` (vor jedem Build neu erzeugt) liefert width/height gegen Layout-Sprünge.
Neue Bilder komprimieren: `node scripts/perf/optimize-images.mjs public/images/<datei>`.

### Bearbeiten per Chat (MCP)

Jede EmDash-Seite hat einen MCP-Server unter `/_emdash/api/mcp`. Damit können Redakteur:innen in Claude (oder ChatGPT) Inhalte in normaler Sprache ändern („Ändere auf der MARVIN-Referenz die Überschrift in …“, „Lege eine neue Referenz für … an“).

- **Claude:** Settings → Connectors → *Add custom connector* → `https://<domain>/_emdash/api/mcp` → anmelden und Rechte freigeben. Bei Team-/Enterprise-Plänen fügt zuerst ein Owner den Connector hinzu.
- Rechte: Der Chat darf nie mehr als die Rolle der Person (Admin, Editor, Author, Contributor). Für Redaktion: Rolle *Editor*, beim Freigeben nur Inhalts- und Medienrechte anhaken.
- Empfehlung an die Redaktion: Änderungen als Entwurf machen lassen, im Admin prüfen, dann veröffentlichen.
- Lokal: `http://localhost:4321/_emdash/api/mcp`. Der Chat in claude.ai braucht eine öffentlich erreichbare Adresse.

## Datenbank

**Bestehende lokale Datenbank ergänzen** (der Seed greift sonst nur bei leerer DB): Dev-Server stoppen, dann

```bash
npx emdash seed seed/seed.json --database .wrangler/state/v3/d1/miniflare-D1DatabaseObject/<datei>.sqlite --skip-media --on-conflict skip
```

**Live-Datenbank (D1)** direkt befüllen oder aktualisieren:

```bash
CLOUDFLARE_API_TOKEN=… node scripts/seed-d1-remote.mjs --account-id <id>                       # fehlende Einträge ergänzen
CLOUDFLARE_API_TOKEN=… node scripts/seed-d1-remote.mjs --account-id <id> --on-conflict update  # Inhalte aus dem Seed überschreiben
```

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
- `<meta name="robots" content="noindex, …">` (`src/layouts/BaseLayout.astro`)
- `robots.txt` mit `Disallow: /` (`src/pages/robots.txt.ts`)
- optional Basic-Auth, sobald das Secret `STAGING_PASSWORD` gesetzt ist (Benutzername beliebig). `/_emdash` (Admin, MCP-Chat) ist davon ausgenommen und hat eine eigene Anmeldung.

Beim Umzug auf die echte Domain ist nichts umzustellen; `STAGING_PASSWORD` dann mit `npx wrangler secret delete STAGING_PASSWORD` entfernen.

## Offene Punkte

- **Navigation und Footer** sind im Code (`src/lib/navigation.ts`, `src/components/site/`), nicht im CMS.
- **Weiterleitungen** alter Adressen in `src/middleware.ts` (REDIRECTS) eintragen.
- **Lizenzen:** GSAP liegt unter der GSAP Standard License, die seit 2025 kostenlos ist.
