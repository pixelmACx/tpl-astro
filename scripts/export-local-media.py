#!/usr/bin/env python3
"""
Kopiert die Bilder aus der lokalen Mediathek (Wrangler-R2-Emulation in .wrangler/)
nach public/images/cms/<dateiname>, damit sie ohne R2 und ohne Webflow-CDN ausgeliefert werden.
Aufruf: python3 scripts/export-local-media.py
"""
import glob, os, shutil, sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
state = os.path.join(ROOT, ".wrangler/state/v3")
d1 = [f for f in glob.glob(state + "/d1/miniflare-D1DatabaseObject/*.sqlite") if "metadata" not in f][0]
r2 = [f for f in glob.glob(state + "/r2/miniflare-R2BucketObject/*.sqlite") if "metadata" not in f][0]
blobs = glob.glob(state + "/r2/*/blobs")[0]
out = os.path.join(ROOT, "public/images/cms")
os.makedirs(out, exist_ok=True)

objects = dict(sqlite3.connect(f"file:{r2}?mode=ro", uri=True).execute("select key, blob_id from _mf_objects"))
n = 0
for filename, key in sqlite3.connect(f"file:{d1}?mode=ro", uri=True).execute("select filename, storage_key from media"):
    blob = objects.get(key)
    if not blob or not os.path.exists(os.path.join(blobs, blob)):
        print("fehlt:", filename)
        continue
    shutil.copyfile(os.path.join(blobs, blob), os.path.join(out, filename))
    n += 1
print(f"{n} Bilder nach public/images/cms kopiert")
