#!/usr/bin/env bash
# Einmalig (Max): Vorschau-Datenbank für die Branch-Previews anlegen und befüllen.
#
# Ergebnis: Jeder Branch bekommt beim Push eine eigene Vorschau-URL
# (https://<branch>-tpl-website.<subdomain>.workers.dev). Alle Vorschauen nutzen
# die gemeinsame Datenbank "tpl-website-preview", NIE die Live-Datenbank.
#
# Nutzung (im Repo, auf dem Branch setup/team-workflow):
#   bash scripts/team/setup-previews.sh
# Meldet sich bei Bedarf per "wrangler login" an (öffnet deinen normalen Browser, SSO geht dort).
# Kein API-Token nötig: das Skript nutzt das Login von wrangler.
set -euo pipefail
cd "$(dirname "$0")/../.."

NAME="tpl-website-preview"
ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-a2d4f7f82a12359d2858982216364223}"
export CLOUDFLARE_ACCOUNT_ID="$ACCOUNT_ID"

echo "0/5  Cloudflare-Anmeldung prüfen …"
if ! npx wrangler whoami >/dev/null 2>&1; then
  npx wrangler login
fi

echo "1/5  D1-Datenbank $NAME anlegen (falls nicht vorhanden) …"
find_id() {
  npx wrangler d1 list --json 2>/dev/null | node -e '
    let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
      const db=JSON.parse(s).find(d=>d.name===process.argv[1]);
      if(db) console.log(db.uuid);
    })' "$NAME"
}
ID="$(find_id)"
if [ -z "$ID" ]; then
  npx wrangler d1 create "$NAME"
  ID="$(find_id)"
fi
[ -n "$ID" ] || { echo "Konnte die ID von $NAME nicht ermitteln."; exit 1; }
echo "     ID: $ID"

echo "2/5  ID in wrangler.jsonc (Block \"previews\") eintragen …"
if grep -q "PREVIEW_DB_ID_EINTRAGEN" wrangler.jsonc; then
  sed -i.bak "s/PREVIEW_DB_ID_EINTRAGEN/$ID/" wrangler.jsonc && rm wrangler.jsonc.bak
fi
grep -q "$ID" wrangler.jsonc && echo "     ok"

echo "3/5  Schema + Startinhalte aus seed/ einspielen (nur in die Vorschau-DB) …"
TOKEN="${CLOUDFLARE_API_TOKEN:-$(npx wrangler auth token 2>/dev/null | tail -1)}"
CLOUDFLARE_API_TOKEN="$TOKEN" node scripts/seed-d1-remote.mjs --account-id "$ACCOUNT_ID" --database-id "$ID" --migrate
if [ -f seed/bausteine.json ]; then
  CLOUDFLARE_API_TOKEN="$TOKEN" node scripts/seed-d1-remote.mjs --account-id "$ACCOUNT_ID" --database-id "$ID" --seed seed/bausteine.json --on-conflict update
fi

echo "4/5  Secrets für alle Vorschauen setzen …"
if [ -f .env ] && grep -q '^EMDASH_ENCRYPTION_KEY=' .env; then
  grep '^EMDASH_ENCRYPTION_KEY=' .env | cut -d= -f2- | npx wrangler preview base-config secret put EMDASH_ENCRYPTION_KEY
else
  npx wrangler preview base-config secret put EMDASH_ENCRYPTION_KEY
fi
read -r -p "     Passwortschutz für Vorschauen setzen (STAGING_PASSWORD)? [j/N] " yn
if [[ "$yn" =~ ^[jJyY]$ ]]; then
  npx wrangler preview base-config secret put STAGING_PASSWORD
fi

echo "5/5  wrangler.jsonc committen und pushen …"
if ! git diff --quiet -- wrangler.jsonc; then
  git add wrangler.jsonc
  git commit -m "Vorschau: Datenbank-ID für Branch-Previews"
  git push
fi

echo
echo "Fertig. Der nächste Push auf einen Branch erzeugt eine Vorschau-URL im Pull Request."
