#!/usr/bin/env bash
# Einmalig (Max): Vorschau-Datenbank für die Branch-Previews anlegen und befüllen.
#
# Ergebnis: Jeder Branch bekommt beim Push eine eigene Vorschau-URL
# (https://<branch>-tpl-website.<subdomain>.workers.dev). Alle Vorschauen nutzen
# die gemeinsame Datenbank "tpl-website-preview", NIE die Live-Datenbank.
#
# Voraussetzung: npx wrangler login, Cloudflare-API-Token mit D1 Edit für den Seed.
# Nutzung:  CLOUDFLARE_API_TOKEN=… bash scripts/team/setup-previews.sh --account-id <id>
set -euo pipefail
cd "$(dirname "$0")/../.."

NAME="tpl-website-preview"
ACCOUNT_ARGS=("$@")

echo "1/4  D1-Datenbank $NAME anlegen (falls nicht vorhanden) …"
if ! npx wrangler d1 list --json | grep -q "\"name\": *\"$NAME\""; then
  npx wrangler d1 create "$NAME"
fi
ID=$(npx wrangler d1 list --json | node -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
    const db=JSON.parse(s).find(d=>d.name===process.argv[1]);
    if(!db){process.exit(1)}; console.log(db.uuid);
  })' "$NAME")
echo "     ID: $ID"

echo "2/4  ID in wrangler.jsonc (Block \"previews\") eintragen …"
sed -i.bak "s/PREVIEW_DB_ID_EINTRAGEN/$ID/" wrangler.jsonc && rm wrangler.jsonc.bak
grep -q "$ID" wrangler.jsonc && echo "     ok"

echo "3/4  Schema + Startinhalte aus seed/seed.json einspielen …"
node scripts/seed-d1-remote.mjs --database-id "$ID" "${ACCOUNT_ARGS[@]}"
if [ -f seed/bausteine.json ]; then
  node scripts/seed-d1-remote.mjs --database-id "$ID" --seed seed/bausteine.json --on-conflict update "${ACCOUNT_ARGS[@]}"
fi

echo "4/4  Secrets für alle Vorschauen setzen (Wert aus .env bzw. frei wählbar) …"
npx wrangler preview base-config secret put EMDASH_ENCRYPTION_KEY
read -r -p "     Passwortschutz für Vorschauen setzen (STAGING_PASSWORD)? [j/N] " yn
if [[ "$yn" =~ ^[jJyY]$ ]]; then
  npx wrangler preview base-config secret put STAGING_PASSWORD
fi

echo
echo "Fertig. Jetzt wrangler.jsonc committen:"
echo "  git add wrangler.jsonc && git commit -m 'Vorschau: Datenbank-ID für Branch-Previews' && git push"
