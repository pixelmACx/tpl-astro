#!/usr/bin/env bash
# Startet den Dev-Server, prüft alle Seiten aus src/data/pages.json und beendet ihn wieder.
# Nutzung: bash scripts/smoke-test.sh [--seed]
#   --seed  spielt vorher den Seed inkl. Inhalten über den Dev-Bypass ein (nur leere lokale DB)
set -u
cd "$(dirname "$0")/.."
PORT=4399
OUT=.smoke
mkdir -p "$OUT"
npx astro dev --port $PORT > "$OUT/dev.log" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null; pkill -f "astro dev --port $PORT" 2>/dev/null' EXIT
for i in $(seq 1 60); do
  sleep 2
  curl -s -o /dev/null "http://localhost:$PORT/robots.txt" && break
done
if [ "${1:-}" = "--seed" ]; then
  curl -s -m 120 -o "$OUT/seed.txt" -w "seed: %{http_code}\n" "http://localhost:$PORT/_emdash/api/setup/dev-bypass?redirect=/"
fi
python3 - "$PORT" "$OUT" <<'EOF'
import json, sys, urllib.request, re
port, out = sys.argv[1], sys.argv[2]
pages = json.load(open("src/data/pages.json"))
bad = 0
for p in pages:
    url = f"http://localhost:{port}{p['route']}"
    try:
        r = urllib.request.urlopen(url, timeout=60); code = r.status; html = r.read().decode()
    except urllib.error.HTTPError as e:
        code = e.code; html = e.read().decode(errors="ignore")
    except Exception as e:
        code = 0; html = str(e)
    items = len(re.findall(r'w-dyn-item', html)); empty = len(re.findall(r'w-dyn-empty', html))
    title = re.search(r"<title>(.*?)</title>", html, re.S)
    ok = (code == 200) or (p["route"] == "/404" and code == 404)
    bad += not ok
    name = p["route"].strip("/").replace("/", "__") or "index"
    open(f"{out}/{name}.html", "w").write(html)
    print(f"{code} {p['route']:<48} cms-items={items:<3} leer={empty} title={'ok' if title and title.group(1).strip()==p['title'] else 'ABWEICHUNG'}")
print("FEHLER:", bad)
EOF
grep -E "ERROR|seed" "$OUT/dev.log" | tail -5 | cut -c1-300
