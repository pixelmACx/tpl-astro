# CLAUDE.md – thepeaklab.com (Astro + EmDash)

Diese Datei lesen alle Claude-Sessions im Team. Sie gilt für jede Änderung am Code.
Ausführliche Doku: `README.md` (Aufbau, CMS, Deployment) und `docs/TEAM-WORKFLOW.md` (Zusammenarbeit).
`AGENTS.md` ist die allgemeine EmDash-Vorlage. Bei Widersprüchen gilt diese Datei.

## Projekt in einem Satz
Die Webflow-Website von the peak lab, 1:1 nach Astro 7 + EmDash CMS migriert, läuft auf Cloudflare Workers (D1, Durable Objects).

## Befehle
```bash
npm ci                          # Abhängigkeiten (nicht "npm install", außer du änderst bewusst Pakete)
npm run dev                     # http://localhost:4321, Admin: /_emdash/admin
npm run build                   # muss vor jedem Commit grün sein
npm run typecheck               # astro check
bash scripts/smoke-test.sh      # ruft alle Seiten aus src/data/pages.json ab (--seed bei leerer DB)
npx emdash types                # Typen neu erzeugen (bei laufendem Dev-Server)
```
Lokale DB leer? Einmal `http://localhost:4321/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin` öffnen.

## Wo was liegt
- `src/pages/**.astro`: eine Datei pro Seite, Markup 1:1 aus Webflow
- `src/components/blocks/*.astro` + `src/lib/blocks.mjs`: Bausteine (Renderer erzeugt exakt Webflow-Markup)
- `src/lib/page-texts.ts`: `t.h("<key>")`/`t.img(...)` lesen Texte/Bilder aus dem CMS, Fallback `src/data/seiten/<seite>.json`
- `src/components/webflow/Nav.astro`, `Footer.astro`: Navigation und Footer (noch im Code)
- `public/css`, `public/js`: Webflow-CSS und `webflow.js`
- `src/styles/bausteine.css`: eigenes CSS für neue Bausteine
- `seed/seed.json`, `seed/bausteine.json`: CMS-Schema + Startinhalte
- Agent-Skills für EmDash: `.agents/skills/` (auch unter `.claude/skills`). Bei EmDash-APIs zuerst `building-emdash-site` laden bzw. den MCP-Server `emdash-docs` fragen.

## Regeln für Code-Änderungen
1. **Inhalte gehören ins CMS, nicht in den Code.** Texte, Bilder, Referenzen, Jobs etc. nie hart in `.astro`-Dateien schreiben. Wenn jemand nur Inhalt ändern will: darauf hinweisen, dass das im EmDash-Admin oder per EmDash-MCP geht.
2. **Webflow-Markup erhalten.** Klassen, `data-w-id`, `data-wf-*` und die Struktur nicht umbenennen oder „aufräumen“, sonst brechen Webflow-Interactions (`webflow.js`).
3. **Webflow-CSS (`public/css/*.css`) nicht anfassen**, außer es geht nicht anders. Neues CSS in `src/styles/bausteine.css` oder im `<style>`-Block der Komponente.
4. **Generierte Dateien nicht von Hand bearbeiten:** `emdash-env.d.ts`, `worker-configuration.d.ts`, `src/data/image-sizes.json`, `src/data/image-srcsets.json`, `src/data/block-variants.json`, `seed/seed.json`. Stattdessen das erzeugende Skript in `scripts/` laufen lassen. Bei Merge-Konflikten in diesen Dateien: Skript neu laufen lassen, nicht von Hand mergen.
5. **Schema-Änderungen** (neue Collection, neues Feld, neuer Bausteintyp) betreffen die Live-Datenbank. Im PR deutlich als „Schema-Änderung“ markieren und beschreiben, wie sie nach dem Merge auf D1 kommt. Nie selbst gegen die Live-DB ausführen.
6. Alle CMS-Seiten bleiben server-gerendert (`output: "server"`), kein `getStaticPaths()` für CMS-Inhalte.

## Git-Workflow (verbindlich)
- **Nie direkt auf `main` committen oder pushen.** Vor der Arbeit: `git switch main && git pull`, dann `git switch -c <name>/<thema>` (z. B. `lisa/footer-newsletter`). Kleinbuchstaben, Bindestriche.
- Wenn du bereits auf einem Feature-Branch bist, der zur Aufgabe passt: dort weiterarbeiten. Sonst nachfragen.
- Kleine, thematisch saubere Commits. Commit-Stil wie bisher, deutsch: `Bereich: was geändert wurde`, z. B. `Bausteine: Video-Baustein für Referenzen`.
- Vor jedem Commit: `npm run build` (und bei Typänderungen `npm run typecheck`).
- Vor dem Push: `git pull --rebase origin main`, Konflikte lösen, Build erneut prüfen.
- Push: `git push -u origin <branch>`, dann PR mit `gh pr create` (Vorlage `.github/pull_request_template.md` ausfüllen, Vorschau-URL kommt automatisch von Cloudflare).
- Kein `--force` auf geteilte Branches, kein Rebase von `main`.

## Hotspots (vorher im Team-Kanal ankündigen)
`src/lib/blocks.mjs`, `src/layouts/WebflowLayout.astro`, `src/components/webflow/Nav.astro` + `Footer.astro`, `src/middleware.ts`, `astro.config.mjs`, `wrangler.jsonc`, `package.json`, `seed/*.json`.
Wenn eine Aufgabe einen Hotspot berührt, das im PR-Text erwähnen.

## Niemals ohne ausdrückliche Anweisung
- `npm run deploy` / `wrangler deploy` (Deployment läuft automatisch über Cloudflare nach Merge in `main`)
- `scripts/seed-d1-remote.mjs`, `wrangler d1 ... --remote`, `wrangler secret ...`
- `.env`, `.dev.vars` lesen, ausgeben oder committen
