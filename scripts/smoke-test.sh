#!/usr/bin/env bash
# Startet den Dev-Server, ruft alle Seiten aus der Sitemap (plus 404) auf und beendet ihn wieder.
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
import sys, urllib.request, re
port, out = sys.argv[1], sys.argv[2]
base = f"http://localhost:{port}"
sitemap = urllib.request.urlopen(base + "/sitemap.xml", timeout=60).read().decode()
paths = [re.sub(r"^https?://[^/]+", "", u) or "/" for u in re.findall(r"<loc>([^<]+)</loc>", sitemap)] + ["/bestatigung", "/404"]
bad = 0
for path in paths:
    try:
        r = urllib.request.urlopen(base + path, timeout=60); code = r.status; html = r.read().decode()
    except urllib.error.HTTPError as e:
        code = e.code; html = e.read().decode(errors="ignore")
    except Exception as e:
        code = 0; html = str(e)
    title = re.search(r"<title>(.*?)</title>", html, re.S)
    ok = (code == 200) or (path == "/404" and code == 404)
    bad += not ok
    name = path.strip("/").replace("/", "__") or "index"
    open(f"{out}/{name}.html", "w").write(html)
    print(f"{code} {path:<48} title={title.group(1).strip()[:60] if title else 'FEHLT'}")
print("FEHLER:", bad)
EOF
grep -E "ERROR|seed" "$OUT/dev.log" | tail -5 | cut -c1-300
