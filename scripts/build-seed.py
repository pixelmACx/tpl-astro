#!/usr/bin/env python3
"""
Erzeugt seed/seed.json aus dem Webflow-CMS-Export (scripts/data/webflow-cms.json).

Collections (EmDash)      <- Webflow
  referenzen              <- Referenzliste (+ Taxonomie "kategorie" <- Projekt-Kategorien)
  kunden_logos            <- Kunden-Logos
  benefits                <- Benefits
  jobs                    <- Personio Jobs
  team_slider             <- Team Sliders
  next_nav                <- Next site Navigations

Bilder liegen in public/images/cms (externe Bildwerte), siehe scripts/export-local-media.py.
Archivierte Webflow-Einträge kommen als Entwurf mit, sind also nicht live.
"""
import hashlib, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cms = json.load(open(os.path.join(ROOT, "scripts/data/webflow-cms.json"), encoding="utf-8"))

CMS_IMAGES = os.path.join(ROOT, "public/images/cms")

def media(img, alt=None):
    """Bild aus Webflow: liegt es in public/images/cms (scripts/export-local-media.py), wird es
    als externes Bild auf diese Datei eingetragen (kein R2, kein Webflow-CDN nötig).
    Sonst Fallback: per $media beim Seeden in die Mediathek laden."""
    if not img or not img.get("url"):
        return None
    url = img["url"].replace("https://uploads-ssl.webflow.com/", "https://cdn.prod.website-files.com/")
    fn = url.rsplit("/", 1)[-1]
    fn = re.sub(r"^[0-9a-f]{24}_", "", fn)
    if os.path.exists(os.path.join(CMS_IMAGES, fn)):
        src = "/images/cms/" + fn
        mid = "01" + hashlib.sha1(src.encode()).hexdigest().upper()[:24]
        return {"provider": "external", "id": mid, "src": src, "alt": img.get("alt") or alt or "", "filename": fn}
    print("  nicht lokal, lade aus Webflow:", fn)
    return {"$media": {"url": url, "alt": img.get("alt") or alt or "", "filename": fn}}

def status(it):
    return "draft" if (it.get("draft") or it.get("archived")) else "published"

def entry(prefix, it, data):
    return {
        "id": f"{prefix}-{it['slug']}"[:80],
        "slug": it["slug"],
        "status": status(it),
        "data": {k: v for k, v in data.items() if v is not None},
    }

def S(slug, label, type_, **kw):
    f = {"slug": slug, "label": label, "type": type_}
    f.update(kw)
    return f

SUPPORTS = ["drafts", "revisions"]

collections = [
    {
        "slug": "referenzen", "label": "Referenzen", "labelSingular": "Referenz",
        "supports": SUPPORTS + ["search"],
        "fields": [
            S("title", "Name", "string", required=True, searchable=True),
            S("subline", "Subline", "string", searchable=True),
            S("thumbnail", "Thumbnail", "image"),
            S("link", "Link zur Referenzseite", "string"),
            S("ki_generiert", "KI-generiert", "boolean"),
            S("sort_home", "Sortierung Startseite", "integer"),
            S("sort", "Sortierung", "number"),
        ],
    },
    {
        "slug": "kunden_logos", "label": "Kunden-Logos", "labelSingular": "Kunden-Logo",
        "supports": SUPPORTS,
        "fields": [S("title", "Name", "string", required=True), S("logo", "Logo (SVG, Farbe #D7DBDE)", "image"), S("sortierung", "Sortierung", "integer")],
    },
    {
        "slug": "benefits", "label": "Benefits", "labelSingular": "Benefit",
        "supports": SUPPORTS,
        "fields": [S("title", "Überschrift", "string", required=True), S("text", "Text", "text"), S("icon", "Icon", "image"), S("sortierung", "Sortierung", "number")],
    },
    {
        "slug": "jobs", "label": "Jobs", "labelSingular": "Job",
        "supports": SUPPORTS,
        "fields": [
            S("title", "Jobtitel", "string", required=True, searchable=True),
            S("zeitraum", "Zeitraum", "string"),
            S("beschreibung", "Jobbeschreibung (HTML aus Personio)", "text"),
            S("job_id", "Personio Job-ID", "string"),
            S("link", "Personio-Link", "url"),
            S("sortierung", "Sortierung", "integer"),
        ],
    },
    {
        "slug": "team_slider", "label": "Team-Slider", "labelSingular": "Slide",
        "supports": SUPPORTS,
        "fields": [S("title", "Alt-Text", "string", required=True), S("image", "Bild", "image"), S("sortierung", "Sortierung", "number")],
    },
    {
        "slug": "next_nav", "label": "Weiter-Navigation", "labelSingular": "Eintrag",
        "supports": SUPPORTS,
        "fields": [
            S("title", "Seite", "string", required=True),
            S("button_text", "Button-Text", "string"),
            S("url", "Seiten-URL", "string"),
            S("reihenfolge", "Reihenfolge (leer = nicht in der Kette; Referenzen < 100, Team/Karriere/Kontakt ab 100)", "integer"),
        ],
    },
]

kat_by_id = {k["id"]: k["slug"] for k in cms["projekt-kategorie"]}
content = {c["slug"]: [] for c in collections}

for it in cms["referenzliste"]:
    e = entry("ref", it, {
        "title": it["name"], "subline": it.get("subline"), "thumbnail": media(it.get("thumbnail-2"), it["name"]),
        "link": it.get("link"), "ki_generiert": bool(it.get("ki-generiert")),
        "sort_home": it.get("sortierung-startseite"), "sort": it.get("sortierung"),
    })
    kats = [kat_by_id[k] for k in (it.get("kategorien") or []) if k in kat_by_id]
    if kats:
        e["taxonomies"] = {"kategorie": kats}
    content["referenzen"].append(e)

for i, it in enumerate(cms["kunden-logos"]):
    content["kunden_logos"].append(entry("logo", it, {"title": it["name"], "logo": media(it.get("logo-svg"), it["name"]), "sortierung": i + 1}))

for it in cms["benefits"]:
    content["benefits"].append(entry("benefit", it, {"title": it["name"], "text": it.get("text"), "icon": media(it.get("icon"), it["name"]), "sortierung": it.get("sortierung")}))

for i, it in enumerate(cms["personio"]):
    content["jobs"].append(entry("job", it, {
        "title": it["name"], "zeitraum": it.get("zeitraum"), "beschreibung": it.get("job-beschreibung"),
        "job_id": it.get("job-id"), "link": it.get("link"), "sortierung": i + 1,
    }))

for it in cms["team-slider"]:
    content["team_slider"].append(entry("slide", it, {"title": it["name"], "image": media(it.get("slider-image"), it["name"]), "sortierung": it.get("sortierung")}))

for it in cms["next-nav"]:
    content["next_nav"].append(entry("nav", it, {"title": it["name"], "button_text": it.get("button-text"), "url": it.get("url"), "reihenfolge": it.get("reihenfolge")}))

# Seiteninhalte (Baukasten + Texte), erzeugt von build-cms-pages.py / build-page-texts.py
block_types = []
for extra in ("scripts/data/cms-pages.json", "scripts/data/page-texts.json"):
    fp = os.path.join(ROOT, extra)
    if os.path.exists(fp):
        x = json.load(open(fp, encoding="utf-8"))
        known = {b["slug"] for b in block_types}
        block_types += [b for b in x.get("blockTypes", []) if b["slug"] not in known]
        collections += x.get("collections", [])
        content.update(x.get("content", {}))

seed = {
    "$schema": "https://emdashcms.com/seed.schema.json",
    "version": "1",
    "meta": {"name": "the peak lab", "description": "Website the peak lab (Migration von Webflow)", "author": "the peak lab"},
    "settings": {"title": "the peak lab", "tagline": "Software, Design & KI mit Substanz", "timezone": "Europe/Berlin"},
    "blockTypes": block_types,
    "collections": collections,
    "taxonomies": [{
        "name": "kategorie", "label": "Projekt-Kategorien", "labelSingular": "Projekt-Kategorie",
        "hierarchical": False, "collections": ["referenzen"],
        "terms": [{"slug": k["slug"], "label": k["name"]} for k in cms["projekt-kategorie"]],
    }],
    "content": content,
}
os.makedirs(os.path.join(ROOT, "seed"), exist_ok=True)
json.dump(seed, open(os.path.join(ROOT, "seed/seed.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in content.items()})
