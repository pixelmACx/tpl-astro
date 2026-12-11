#!/usr/bin/env python3
"""
Vergleicht die vom Dev-Server gerenderten Seiten (.smoke/*.html, erzeugt von smoke-test.sh)
mit dem Webflow-Export: Metadaten exakt, Body-Markup als Textinhalt + Struktur.
CMS-Listen werden auf beiden Seiten ausgeblendet (im Export sind sie leer).
"""
import json, os, re, sys
from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXPORT = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else "tpl-2023.webflow")
pages = json.load(open(os.path.join(ROOT, "src/data/pages.json")))

def meta(soup):
    m = {"title": soup.title.get_text().strip() if soup.title else None}
    for el in soup.find_all("meta"):
        k = el.get("name") or el.get("property")
        if k and (k in ("description", "robots") or k.startswith(("og:", "twitter:"))):
            m[k] = el.get("content")
    c = soup.find("link", rel="canonical"); m["canonical"] = c.get("href") if c else None
    m["jsonld"] = [json.loads(s.string) for s in soup.find_all("script", type="application/ld+json") if s.string and s.string.strip()]
    return m

def body_sig(soup):
    b = soup.body
    for dl in b.select(".w-dyn-list"):
        dl.decompose()
    for el in b.find_all(["script", "style", "noscript"]):
        el.decompose()
    text = re.sub(r"\s+", " ", b.get_text(" ")).strip()
    tags = [t.name for t in b.find_all(True)]
    imgs = sorted(re.sub(r"^(\.\./)+|^/", "", i.get("src", "")) for i in b.find_all("img"))
    classes = sorted(" ".join(sorted(t.get("class", []))) for t in b.find_all(True) if t.get("class"))
    return text, tags, imgs, classes

problems = 0
for p in pages:
    name = p["route"].strip("/").replace("/", "__") or "index"
    rendered = os.path.join(ROOT, ".smoke", name + ".html")
    src = os.path.join(EXPORT, (p["route"].strip("/") or "index") + ".html")
    if not os.path.exists(rendered) or not os.path.exists(src):
        print("FEHLT", p["route"]); problems += 1; continue
    a = BeautifulSoup(open(src, encoding="utf-8").read(), "html.parser")
    b = BeautifulSoup(open(rendered, encoding="utf-8").read(), "html.parser")
    ma, mb = meta(a), meta(b)
    diffs = []
    for k in sorted(set(ma) | set(mb)):
        va, vb = ma.get(k), mb.get(k)
        if k in ("og:image", "twitter:image") and va and vb and va.rsplit("_", 1)[-1] == vb.rsplit("/", 1)[-1]:
            continue  # gleiches Bild, jetzt selbst gehostet
        if k == "canonical" and va is None and vb:
            continue  # Webflow hatte keins, wir setzen eins
        if va != vb:
            diffs.append(f"{k}: {str(va)[:70]!r} -> {str(vb)[:70]!r}")
    ta, ga, ia, ca = body_sig(a)
    tb, gb, ib, cb = body_sig(b)
    if ta != tb: diffs.append(f"Text weicht ab ({len(ta)} vs {len(tb)} Zeichen)")
    if ia != ib: diffs.append(f"Bilder weichen ab ({len(ia)} vs {len(ib)}): {sorted(set(ia) ^ set(ib))[:3]}")
    if ca != cb:
        missing = sorted(set(ca) - set(cb))[:3]; extra = sorted(set(cb) - set(ca))[:3]
        diffs.append(f"Klassen weichen ab: fehlt {missing} / neu {extra}")
    status = "OK " if not diffs else "!! "
    problems += bool(diffs)
    print(status + p["route"])
    for d in diffs:
        print("     " + d)
print(f"\n{len(pages) - problems}/{len(pages)} Seiten identisch")
