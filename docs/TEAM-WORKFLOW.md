# Im Team an der Website arbeiten

Kurzfassung: **Inhalte im CMS, Code über Branches.** Jede Code-Änderung läuft über einen eigenen Branch und einen Pull Request mit eigener Vorschau-URL. Nach dem Review wird gemergt, Cloudflare deployt `main` automatisch. Ein Monorepo ist dafür nicht nötig.

## Was geht wo?

| Ich will … | Wo | Git nötig? |
|---|---|---|
| Text, Bild, Referenz, Job, Teammitglied ändern/anlegen | EmDash-Admin (`/_emdash/admin`) oder Claude mit EmDash-Connector | nein |
| Layout, neuen Baustein, CSS, Navigation/Footer, Weiterleitung ändern | Claude Code im Repo → Branch → PR | ja |
| Neues Feld / neue Collection / neuen Bausteintyp | Code-PR, als **Schema-Änderung** markieren (Max spielt sie auf die Live-DB) | ja |

## Einmalig pro Person (ca. 30 Min.)

1. Zugriff auf das GitHub-Repo bei Max anfragen.
2. Node 22 installieren (`nvm install` liest `.nvmrc`).
3. Repo klonen, `npm ci`, `npm run dev`.
4. Leere lokale DB befüllen: http://localhost:4321/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin
5. Claude Code installieren und im Repo-Ordner starten. Claude liest automatisch `CLAUDE.md` und `.claude/settings.json`, die Regeln und Rechte sind also für alle gleich.
   - Ohne lokales Setup geht es auch: **Claude Code im Web** mit dem GitHub-Repo verbinden. Claude arbeitet dann in der Cloud, legt den Branch an und öffnet den PR.
6. GitHub-CLI: `gh auth login` (damit Claude PRs öffnen kann).
7. Einen Test-PR machen (z. B. Tippfehler im Code), um den Ablauf einmal durchzuspielen.

## Ablauf pro Aufgabe

```bash
git switch main && git pull
git switch -c <name>/<thema>        # z. B. lisa/referenz-video-baustein
```
Dann Claude die Aufgabe beschreiben, z. B. „Baue auf der Karriereseite unter den Benefits einen Abschnitt …“. Claude ändert, baut, committet.

```bash
git pull --rebase origin main        # vor dem Push aktuell machen
git push -u origin <name>/<thema>
gh pr create                         # oder Claude: „Öffne einen PR“
```
- Cloudflare kommentiert die **Vorschau-URL** im PR (`<branch>-tpl-website.<subdomain>.workers.dev`).
- Ein Kollege prüft Vorschau + Diff und approved. Dann **Squash & Merge**, danach geht es automatisch live.

**Mehrere Aufgaben parallel:** pro Aufgabe ein Worktree, darin je eine Claude-Session:
```bash
git worktree add .worktrees/<thema> -b <name>/<thema> main
cd .worktrees/<thema> && npm ci && claude
```

## Konflikte vermeiden
- Branches klein halten und spätestens nach 1–2 Tagen mergen.
- **Hotspots vorher im Team-Kanal ankündigen:** `src/lib/blocks.mjs`, `WebflowLayout.astro`, `Nav.astro`/`Footer.astro`, `src/middleware.ts`, `astro.config.mjs`, `wrangler.jsonc`, `package.json`, `seed/*.json`.
- Webflow-CSS in `public/css` nicht ändern. Neues CSS kommt in `src/styles/bausteine.css`.
- Generierte Dateien (z. B. `image-sizes.json`, `emdash-env.d.ts`) bei Konflikten neu erzeugen, nicht von Hand mergen.

## Vorschau-Umgebungen
- Jeder Branch bekommt eine eigene URL. Alle Vorschauen teilen sich die Datenbank `tpl-website-preview`, **nie** die Live-DB.
- Inhalte in der Vorschau-DB sind Testdaten. Dort Geändertes geht nicht live.
- Cron-Jobs laufen in Vorschauen nicht (Cloudflare-Einschränkung).
- Die Vorschauen sind automatisch `noindex` und optional per `STAGING_PASSWORD` geschützt (`src/lib/staging.ts`).

## Redaktion (ohne Code)
- Konto mit Rolle **Editor** im EmDash-Admin (vergibt Max).
- In Claude: Einstellungen → Connectors → *Add custom connector* → `https://<domain>/_emdash/api/mcp`.
- Änderungen als Entwurf anlegen lassen, im Admin prüfen, dann veröffentlichen.

---

## Einrichtung durch Max (einmalig)

- [x] Branch `setup/team-workflow` gepusht, PR #1 offen
- [x] **Regeln für `main`** (Ruleset „main schützen“): PR mit 1 Approval, Check „Build & Typecheck“, nur Squash, kein Force-Push/Löschen. Repo-Admins dürfen PRs ohne Approval mergen.
- [x] Nur Squash-Merge, Branches nach Merge automatisch löschen, Auto-Merge an
- [x] Cloudflare Workers Builds ist mit dem Repo verbunden (`main` → Produktion)
- [ ] **Vorschau-DB einrichten** (im Terminal, auf dem Branch `setup/team-workflow`): `bash scripts/team/setup-previews.sh`. Das Skript meldet sich per `wrangler login` an, legt die DB an, befüllt sie, setzt die Secrets und pusht `wrangler.jsonc`.
- [ ] Im Cloudflare-Dashboard prüfen (Worker `tpl-website` → Settings → Build): *Builds for non-production branches* an, Preview command `npx wrangler preview`.
- [ ] PR #1 mergen.
- [ ] **Zugriff für Kollegen:** Repo ins TPL-GitHub verschieben (dabei auf privat stellen, aktuell öffentlich) oder Kollegen als Collaborators hinzufügen.
- [ ] Ab dann nicht mehr manuell `npm run deploy`, Live-Deployments kommen nur noch aus `main`.
- [ ] Offene Typfehler beheben (nach dem Merge von `perf-optimierung`), dann in `.github/workflows/ci.yml` `continue-on-error` entfernen.
- [ ] EmDash-Konten (Editor) für die Redaktion anlegen.
