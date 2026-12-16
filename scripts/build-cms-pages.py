#!/usr/bin/env python3
"""
Macht Referenz-, Review- und Lösungsseiten im CMS bearbeitbar (Baukasten).

Liest die aus Webflow erzeugten Seiten (src/pages/{referenz,review,loesungen}/*.astro),
zerlegt <main> in Abschnitte und ordnet jeden Abschnitt einem Baustein zu
(src/lib/blocks.mjs). Jeder Baustein wird mit dem JS-Renderer zurückgerendert und
mit dem Original verglichen; passt er nicht exakt, bleibt der Abschnitt als
"Sonderabschnitt" (Original-HTML) erhalten. Das Ergebnis ist optisch 1:1.

Schreibt:
  scripts/data/cms-pages.json      Collections, Bausteine, Inhalte (wird in seed/seed.json gemischt)
  src/data/image-srcsets.json      srcset je Bild (responsive Bilder für migrierte Inhalte)
  scripts/data/cms-pages-report.txt

Aufruf: python3 scripts/build-cms-pages.py
"""
import glob, hashlib, json, os, re, subprocess, sys, tempfile
from collections import Counter, OrderedDict
from bs4 import BeautifulSoup, NavigableString, Comment, Tag

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = os.path.join(ROOT, "src/pages")
SITE = "https://www.thepeaklab.com"

# ------------------------------------------------------------------ Helfer
def read_astro(path):
    src = open(path, encoding="utf-8").read()
    _, fm, body = src.split("---", 2)
    seo = json.loads(re.search(r"const seo = (\{.*?\n\});", fm, re.S).group(1))
    m = re.search(r"const cms = (\[.*?\n\]);", fm, re.S)
    cms = json.loads(m.group(1)) if m else []
    wf = re.search(r'wfPage="([^"]*)"', body)
    return {"src": src, "fm": fm, "body": body, "seo": seo, "cms": cms, "wfPage": wf.group(1) if wf else ""}

def soup(html):
    return BeautifulSoup(html, "html.parser")

def ulid(seed):
    alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
    n = int(hashlib.sha1(seed.encode()).hexdigest(), 16)
    out = ""
    for _ in range(26):
        out = alphabet[n % 32] + out
        n //= 32
    return "01" + out[2:]

def key(*parts):
    return hashlib.sha1("|".join(parts).encode()).hexdigest()[:12]

def norm(html):
    """Vergleichbare Form: Tags + sortierte Attribute + normalisierter Text"""
    out = []
    def walk(n):
        for c in n.children:
            if isinstance(c, Comment):
                continue
            if isinstance(c, NavigableString):
                t = re.sub(r"\s+", " ", str(c)).strip()
                if t:
                    out.append("T:" + t)
                continue
            attrs = {}
            for k, v in c.attrs.items():
                if k in ("loading", "is:inline"):
                    continue
                v = " ".join(v) if isinstance(v, list) else v
                if k == "srcset":
                    v = " ".join(sorted(p.strip() for p in v.split(",")))
                attrs[k] = v
            out.append("<" + c.name + json.dumps(sorted(attrs.items()), ensure_ascii=False))
            walk(c)
            out.append("</" + c.name)
    walk(soup(html))
    return "\n".join(out)

class Fail(Exception):
    pass

def plain(el):
    """Text eines Elements; <br> -> \\n. Andere Tags -> Fail."""
    if el is None:
        return ""
    s = ""
    for c in el.children:
        if isinstance(c, Comment):
            continue
        if isinstance(c, NavigableString):
            s += re.sub(r"\s+", " ", str(c))
        elif c.name == "br":
            s += "\x00"
        else:
            raise Fail("inline-tag " + c.name)
    s = re.sub(r" *\x00 *", "\n", s)
    return s.strip(" ")

VARIANTS = {}
def variant(el, attr_component, cls_el=None):
    """Webflow-Variante lesen und die Variantenklasse merken"""
    v = el.get(f"data-wf--{attr_component}--variant")
    if v is None:
        return None
    extra = " ".join(c for c in ((cls_el or el).get("class") or []) if c.startswith("w-variant-"))
    known = VARIANTS.setdefault(attr_component, {})
    if known.get(v, extra) != extra:
        raise Fail(f"Variante {attr_component}={v} mit wechselnder Klasse")
    known[v] = extra
    return v

def ki_badge(container):
    b = container.select_one(":scope > .ki-generiert-batch")
    if not b:
        return None
    return "links" if "is-left" in b.get("class", []) else "rechts"

def portable(paragraphs, k):
    """<p>-Elemente -> Portable Text (fett, kursiv, Links, Zeilenumbrüche)"""
    blocks = []
    for i, p in enumerate(paragraphs):
        if p.name != "p":
            raise Fail("kein p: " + p.name)
        children, defs = [], []
        def walk(node, marks):
            for c in node.children:
                if isinstance(c, Comment):
                    continue
                if isinstance(c, NavigableString):
                    t = re.sub(r"\s+", " ", str(c))
                    if t:
                        children.append({"_type": "span", "_key": f"{k}s{len(children)}", "text": t, "marks": list(marks)})
                elif c.name == "br":
                    children.append({"_type": "span", "_key": f"{k}s{len(children)}", "text": "\n", "marks": list(marks)})
                elif c.name in ("strong", "b"):
                    walk(c, marks + ["strong"])
                elif c.name in ("em", "i"):
                    walk(c, marks + ["em"])
                elif c.name == "a" and set(c.attrs) <= {"href", "target"}:
                    dk = f"{k}l{len(defs)}"
                    d = {"_type": "link", "_key": dk, "href": c.get("href", "")}
                    if c.get("target") == "_blank":
                        d["blank"] = True
                    defs.append(d)
                    walk(c, marks + [dk])
                else:
                    raise Fail("pt-tag " + c.name)
        walk(p, [])
        # Ränder trimmen wie im Browser
        if children:
            children[0]["text"] = children[0]["text"].lstrip(" ")
            children[-1]["text"] = children[-1]["text"].rstrip(" ")
        children = [c for c in children if c["text"] != ""]
        blocks.append({"_type": "block", "_key": f"{k}b{i}", "style": "normal", "markDefs": defs, "children": children})
    return blocks

def image(el, owner):
    if el is None or el.name != "img":
        raise Fail("kein img")
    src = el.get("src", "")
    v = {"provider": "external", "id": ulid(src), "src": src, "alt": el.get("alt", ""), "filename": src.rsplit("/", 1)[-1]}
    return v

def only(el, sel):
    r = el.select(sel)
    if len(r) != 1:
        raise Fail(f"{sel}: {len(r)}")
    return r[0]

def block(type_, k, **fields):
    b = {"_type": type_, "_version": 1, "_key": k}
    b.update({f: v for f, v in fields.items() if v not in (None, "", [])})
    return b

# ------------------------------------------------------------------ Klassifizierung
def classify_ref(el, k):
    cls = el.get("class") or []
    if el.name != "section":
        return None
    if "space-section-first" in cls:
        head = only(el, ".ref-stage_head")
        media = el.select(".ref_media > img")
        slot = only(el, ".ref_slot")
        intro = only(el, ".ref-stage_intro .w-richtext")
        return block("ref_buehne", k,
            kicker=plain(only(head, ".is-kicker")), titel=plain(only(head, "h1")),
            bild=image(media[0], k) if media else None, ki_hinweis=ki_badge(media[0].parent) if media else None,
            medium_html="".join(str(c) for c in slot.contents).strip() or None,
            intro=portable([c for c in intro.children if isinstance(c, Tag)], k))
    if cls != ["space-section"] and "data-wf--ref-text-bild--variant" not in el.attrs and "data-wf--ref-features--variant" not in el.attrs:
        return None
    if el.select_one(".ref-split_component"):
        t = only(el, ".ref-split_text")
        h = t.find("h2")
        ps = t.find_all("p")
        fig = only(el, ".ref-split_figure")
        return block("ref_text_bild", k, titel=plain(h) if h else None, text=portable(ps, k),
            bild=image(only(fig, ":scope > img"), k), ki_hinweis=ki_badge(fig),
            variante=variant(el, "ref-text-bild", only(el, ".ref-split_component")))
    if el.select_one(".ref-overview_component"):
        t = only(el, ".ref_text")
        h = t.find("h2")
        labels = [plain(x) for x in el.select(".label-txt")]
        return block("ref_ueberblick", k, titel=plain(h) if h else None, text=portable(t.find_all("p"), k),
            leistungen="\n".join(labels))
    if el.select_one(".ref-features_grid"):
        items = [{"titel": plain(only(it, "h3")), "text": plain(only(it, "p"))} for it in el.select(".ref-features_item")]
        return block("ref_features", k, spalten=variant(el, "ref-features", only(el, ".ref-features_grid")), punkte=items)
    if el.select_one(".ref-cta_component"):
        t = only(el, ".ref_text")
        h = t.find("h2")
        a = el.select_one("a.btn-small-underline")
        return block("ref_cta", k, titel=plain(h) if h else None, text=portable(t.find_all("p"), k),
            button_text=plain(a.select_one(".btn-small-text")) if a else None, button_link=a.get("href") if a else None,
            button_variante=variant(a, "btn-small-new") if a else None)
    rm = el.select(".main-container > .ref_media")
    if len(rm) == 1 and len(el.select(".main-container > *")) == 1:
        vid = rm[0].select_one(":scope > video")
        if vid:
            return block("ref_bild", k, video_url=vid.get("src"))
        return block("ref_bild", k, bild=image(only(rm[0], ":scope > img"), k), ki_hinweis=ki_badge(rm[0]))
    return None

def remember_ids(component, values):
    known = VARIANTS.setdefault("_ids", {})
    if known.get(component, values) != values:
        raise Fail(f"IDs {component} wechseln")
    known[component] = values

def classify_lsg(el, k):
    if el.name != "section":
        return None
    cls = el.get("class") or []
    if cls == ["section-stage"]:
        w = only(el, ".content-margin-btm .wrapper")
        return block("lsg_buehne", k, kicker=plain(only(w, "h2")), titel=plain(only(w, "h1")),
            text=portable(only(el, ".div-block-32 .wrapper").find_all(recursive=False), k),
            bild=image(only(el, ".solutions-img-wrapper img"), k))
    if "data-wf--solution-content-section--variant" in el.attrs:
        remember_ids("solution-content-section", [only(el, ".grid-left")["id"], only(el, ".grid-right")["id"]])
        punkte = [{"titel": plain(only(x, "h4")), "text": plain(only(x, ".bullet-text-wrapper p"))} for x in el.select(".solution-bullet-wrapper")]
        tx = only(el, ".solution-p1-text")
        return block("lsg_inhalt", k, variante=variant(el, "solution-content-section"), titel=plain(only(el, ".grid-left h3")),
            text=portable(tx.find_all("p", recursive=False), k), punkte=punkte)
    if "data-wf--solution-statement-section--variant" in el.attrs:
        a = only(el, "a.solution-kontakt")
        remember_ids("solution-statement-section", [a.get("data-w-id")])
        variant(el, "solution-statement-section/inhalt", a) if False else None
        v = variant(el, "solution-statement-section", only(el, ".solutions-img-statement"))
        extra = " ".join(c for c in (a.get("class") or []) if c.startswith("w-variant-"))
        inner = VARIANTS.setdefault("solution-statement-section/inhalt", {})
        if inner.get(v, extra) != extra:
            raise Fail("Statement-Variante wechselt")
        inner[v] = extra
        return block("lsg_statement", k, variante=v,
            bild=image(only(el, ".statement-img"), k), titel=plain(only(a, "h2")),
            button_text=plain(only(a, ".job-btn-medium-text")), button_link=a.get("href"))
    return None

CLASSIFIERS = {"referenz_seiten": classify_ref, "review_seiten": classify_ref, "loesungen_seiten": classify_lsg}

# ------------------------------------------------------------------ Seiten einlesen
GROUPS = OrderedDict([
    ("referenz_seiten", ["referenz"]),
    ("review_seiten", ["review"]),
    ("loesungen_seiten", ["loesungen"]),
])

def main_el(doc):
    return doc.find("main") or doc.select_one(".main-wrapper")

def children(el):
    return [c for c in el.children if isinstance(c, Tag)]

report, verify_items, pages = [], [], []
srcsets = {}
for path in [p for p in glob.glob(os.path.join(PAGES, "**/*.astro"), recursive=True) if "[" not in p]:
    for img_el in soup(read_astro(path)["body"]).find_all("img"):
        if img_el.get("srcset"):
            srcsets[img_el["src"]] = img_el["srcset"]

for coll, dirs in GROUPS.items():
    group = []
    for d in dirs:
        for path in sorted(glob.glob(os.path.join(PAGES, d, "*.astro"))):
            if "[" in path:
                continue
            a = read_astro(path)
            doc = soup(a["body"])
            m = main_el(doc)
            slug = os.path.basename(path)[:-6]
            group.append({"coll": coll, "bereich": d, "slug": slug, "path": path, "astro": a, "doc": doc, "main": m,
                          "kids": children(m), "mainclass": [c for c in m.get("class", []) if c != "main-wrapper"]})
    # Gemeinsamer Anfang/Ende von <main> -> Teil der Vorlage
    normed = [[norm(str(c)) for c in g["kids"]] for g in group]
    pre = 0  # Anfang von <main> gehört immer zur Seite (z. B. Seiten-CSS)
    suf = 0
    while all(len(n) > pre + suf and n[-1 - suf] == normed[0][-1 - suf] for n in normed):
        suf += 1
    for g in group:
        g["pre"], g["suf"] = pre, suf
        g["blocks"] = []
        for i, el in enumerate(g["kids"][pre:len(g["kids"]) - suf]):
            k = f"{g['slug']}-{i+1}"
            try:
                b = CLASSIFIERS[coll](el, k)
                why = "kein Baustein erkannt" if b is None else ""
            except Fail as e:
                b, why = None, str(e)
            g["blocks"].append({"el": el, "block": b, "why": why, "key": k})
            if b:
                verify_items.append({"id": k, "block": b, "orig": str(el)})
    pages.append((coll, group))

# ------------------------------------------------------------------ Rückrendern + Vergleich
json.dump(VARIANTS, open(os.path.join(ROOT, "src/data/block-variants.json"), "w"), ensure_ascii=False, indent=1, sort_keys=True)
json.dump(srcsets, open(os.path.join(ROOT, "src/data/image-srcsets.json"), "w"), ensure_ascii=False, indent=0, sort_keys=True)
with tempfile.TemporaryDirectory() as tmp:
    fi, fo = os.path.join(tmp, "in.json"), os.path.join(tmp, "out.json")
    json.dump([{"id": v["id"], "block": v["block"]} for v in verify_items], open(fi, "w"))
    subprocess.run(["node", os.path.join(ROOT, "scripts/verify-blocks.mjs"), fi, fo], check=True)
    rendered = {r["id"]: r["html"] for r in json.load(open(fo))}
orig = {v["id"]: v["orig"] for v in verify_items}
mismatch = {}
for k, html in rendered.items():
    if norm(html) != norm(orig[k]):
        mismatch[k] = (norm(orig[k]), norm(html))

stats = Counter()
DEBUG = "--debug" in sys.argv
for coll, group in pages:
    for g in group:
        for b in g["blocks"]:
            if b["block"] and b["key"] in mismatch:
                if DEBUG:
                    import difflib
                    o, r = mismatch[b["key"]]
                    report.append(f"--- DIFF {b['key']} ({b['block']['_type']})\n" + "\n".join(list(difflib.unified_diff(o.split("\n"), r.split("\n"), lineterm="", n=1))[:30]))
                b["why"] = f"{b['block']['_type']}: Rückrendering weicht ab"
                b["block"] = None
            if not b["block"]:
                b["block"] = block("html", b["key"], titel=f"Sonderabschnitt {b['key'].rsplit('-',1)[1]}", html=str(b["el"]))
            stats[(coll, b["block"]["_type"])] += 1
            if b["why"]:
                report.append(f"{g['bereich']}/{g['slug']} #{b['key'].rsplit('-',1)[1]}: {b['why']}")

# ------------------------------------------------------------------ Schema
def F(slug, label, type_, **kw):
    f = {"slug": slug, "label": label, "type": type_}
    f.update(kw)
    return f

def opts(component):
    return {"options": sorted(VARIANTS.get(component, {}).keys())}

KI = F("ki_hinweis", "Hinweis „KI-generiert“ auf dem Bild", "select", validation={"options": ["rechts", "links"]})
PUNKTE = lambda label: F("punkte", label, "repeater", validation={"subFields": [F("titel", "Titel", "string"), F("text", "Text", "text")]})
BT = lambda slug, label, fields: {"slug": slug, "label": label, "currentVersion": 1, "versions": [{"version": 1, "fields": fields}]}

BLOCK_TYPES = [
    BT("ref_buehne", "Referenz: Bühne (Seitenanfang)", [
        F("kicker", "Kunde / Kicker", "string"), F("titel", "Überschrift", "text"), F("bild", "Titelbild", "image"), KI,
        F("intro", "Einleitung", "portableText"),
        F("medium_html", "Technisch: Animation statt Bild (HTML)", "text")]),
    BT("ref_ueberblick", "Referenz: Überblick mit Leistungen", [
        F("titel", "Überschrift", "text"), F("text", "Text", "portableText"), F("leistungen", "Leistungen (eine pro Zeile)", "text")]),
    BT("ref_text_bild", "Referenz: Text + Bild", [
        F("titel", "Überschrift (optional)", "text"), F("text", "Text", "portableText"), F("bild", "Bild", "image"), KI,
        F("variante", "Anordnung", "select", validation=opts("ref-text-bild"))]),
    BT("ref_bild", "Referenz: Großes Bild / Video", [
        F("bild", "Bild", "image"), KI, F("video_url", "Video-URL (statt Bild, MP4)", "url")]),
    BT("ref_features", "Referenz: Merkmale (Spalten)", [
        F("spalten", "Spalten", "select", validation=opts("ref-features")), PUNKTE("Merkmale")]),
    BT("ref_cta", "Referenz: Abschluss mit Button", [
        F("titel", "Überschrift", "text"), F("text", "Text", "portableText"),
        F("button_text", "Button-Text", "string"), F("button_link", "Button-Link", "string"),
        F("button_variante", "Button-Stil", "select", validation=opts("btn-small-new"))]),
    BT("lsg_buehne", "Lösung: Bühne (Seitenanfang)", [
        F("kicker", "Kicker", "string"), F("titel", "Überschrift", "text"), F("text", "Einleitung", "portableText"), F("bild", "Bild", "image")]),
    BT("lsg_inhalt", "Lösung: Inhalt mit Punkten", [
        F("variante", "Hintergrund", "select", validation=opts("solution-content-section")),
        F("titel", "Überschrift (links)", "text"), F("text", "Text", "portableText"), PUNKTE("Punkte")]),
    BT("lsg_statement", "Lösung: Statement mit Bild", [
        F("variante", "Anordnung", "select", validation=opts("solution-statement-section")),
        F("bild", "Bild", "image"), F("titel", "Statement", "text"),
        F("button_text", "Button-Text", "string"), F("button_link", "Button-Link", "string")]),
    BT("html", "Sonderabschnitt (HTML)", [
        F("titel", "Bezeichnung", "string"),
        F("html", "HTML – nur mit Vorsicht ändern, Layout hängt daran", "text")]),
]

ALLOWED = {
    "referenz_seiten": ["ref_buehne", "ref_ueberblick", "ref_text_bild", "ref_bild", "ref_features", "ref_cta", "html"],
    "review_seiten": ["ref_buehne", "ref_ueberblick", "ref_text_bild", "ref_bild", "ref_features", "ref_cta", "html"],
    "loesungen_seiten": ["lsg_buehne", "lsg_inhalt", "lsg_statement", "html"],
}
META = {
    "referenz_seiten": ("Referenz-Seiten", "Referenz-Seite", "/referenz/{slug}"),
    "review_seiten": ("Review-Seiten", "Review-Seite", "/review/{slug}"),
    "loesungen_seiten": ("Lösungs-Seiten", "Lösungs-Seite", "/loesungen/{slug}"),
}

def page_fields(coll):
    f = [F("title", "Seitenname (intern)", "string", required=True, searchable=True),
         F("seo_titel", "SEO-Titel", "string"), F("seo_beschreibung", "SEO-Beschreibung", "text"),
         F("abschnitte", "Abschnitte", "blocks", validation={"allowedTypes": ALLOWED[coll], "maxItems": 40})]
    if coll != "loesungen_seiten":
        f.append(F("trennlinie", "Trennlinie über der Weiter-Navigation", "boolean"))
    f += [F("og_bild", "Social-Media-Bild (URL)", "string"),
          F("seitenklasse", "Technisch: Seitenklasse", "string"),
          F("wf_page", "Technisch: Webflow-Seiten-ID (für Animationen)", "string"),
          F("seiten_css", "Technisch: Seiten-CSS", "text"),
          F("seo_extra", "Technisch: weitere SEO-Angaben", "json")]
    return f

def derive_seo(title, desc, og_img, path):
    return {"title": title, "description": desc, "ogTitle": title, "ogDescription": desc, "ogImage": og_img,
            "ogType": "website", "twitterTitle": title, "twitterDescription": desc,
            "twitterCard": "summary_large_image", "canonical": SITE + path}

def clean(html):
    return html.replace(' is:inline=""', "")

collections, content = [], {}
for coll, group in pages:
    label, single, pattern = META[coll]
    collections.append({"slug": coll, "label": label, "labelSingular": single, "urlPattern": pattern,
                        "supports": ["drafts", "revisions", "preview", "search"], "fields": page_fields(coll)})
    content[coll] = []
    for g in group:
        blocks = [b["block"] for b in g["blocks"]]
        css = None
        if blocks and blocks[0]["_type"] == "html":
            el = g["blocks"][0]["el"]
            if "w-embed" in (el.get("class") or []) and [c.name for c in el.find_all(recursive=False)] == ["style"]:
                css = clean(str(el))
                blocks = blocks[1:]
        for b in blocks:
            if b["_type"] == "html":
                b["html"] = clean(b["html"])
                b["titel"] = describe(b["html"]) if "describe" in globals() else b["titel"]
        seo = g["astro"]["seo"]
        path = "/" + g["bereich"] + "/" + g["slug"]
        og = seo.get("ogImage", SITE + "/images/tpl-opengraph.png")
        derived = derive_seo(seo["title"], seo.get("description", ""), og, path)
        extra = {k: v for k, v in seo.items() if derived.get(k) != v}
        title = (blocks[0].get("kicker") if blocks and blocks[0].get("kicker") else seo["title"]).replace("\n", " ")
        data = {"title": title, "seo_titel": seo["title"], "seo_beschreibung": seo.get("description", ""),
                "abschnitte": blocks, "og_bild": og, "seitenklasse": " ".join(g["mainclass"]),
                "wf_page": g["astro"]["wfPage"], "seiten_css": css, "seo_extra": extra or None}
        if coll != "loesungen_seiten":
            data["trennlinie"] = "big-link-line" in g["astro"]["body"]
        content[coll].append({"id": f"{coll}-{g['slug']}", "slug": g["slug"], "status": "published",
                              "data": {k: v for k, v in data.items() if v not in (None, "")}})

out = {"blockTypes": BLOCK_TYPES, "collections": collections, "content": content}
os.makedirs(os.path.join(ROOT, "scripts/data"), exist_ok=True)
json.dump(out, open(os.path.join(ROOT, "scripts/data/cms-pages.json"), "w"), ensure_ascii=False, indent=1)

# ------------------------------------------------------------------ Routen
ROUTE = """---
// {label}: Inhalte aus EmDash (Collection "{coll}"), Bausteine in src/lib/blocks.mjs.
// Erzeugt von scripts/build-cms-pages.py
import WebflowLayout from "../../layouts/WebflowLayout.astro";
import Nav from "../../components/webflow/Nav.astro";
import Footer from "../../components/webflow/Footer.astro";
import CmsList from "../../components/CmsList.astro";
import {{ loadCmsPage }} from "../../lib/cms-page";

const page = await loadCmsPage(Astro, "{coll}");
if (!page) return Astro.rewrite("/404");
{cms}
---
{body}"""

def route_body(sample, coll):
    body = sample["astro"]["body"].strip("\n")
    body = re.sub(r'<WebflowLayout seo=\{seo\} wfPage="[^"]*">', '<WebflowLayout seo={page.seo} wfPage={page.wfPage}>', body)
    m = sample["main"]
    tag = m.name
    start = body.index("<main " if tag == "main" else '<div class="main-wrapper')
    if tag == "main":
        end = body.index("</main>") + len("</main>")
        tail = ""
    else:
        # Ende von main-wrapper: letzte Kinder (gemeinsame Vorlage) bleiben im Code
        suf_html = "SUFFIX"
        end = body.rindex("<Footer />") + len("<Footer />\n</div>")
    open_tag = '<main class={page.mainClass} {...page.edit}>' if tag == "main" else '<div class={page.mainClass} {...page.edit}>'
    close_tag = "</main>" if tag == "main" else "</div>"
    inner = '\n<Fragment set:html={page.css} />\n<Fragment set:html={page.html} />\n'
    if tag != "main":
        seg = body[start:end]
        nn = seg.index('<section class="section" data-wf--next-side-nav--variant')
        inner += seg[nn:seg.rindex("</div>")]
    body = body[:start] + open_tag + inner + close_tag + body[end:]
    body = body.replace('<div class="big-link-line"></div>', '{page.data.trennlinie && <div class="big-link-line"></div>}') if coll != "loesungen_seiten" else body
    return body

line_sample = next(g for c, grp in pages for g in grp if c == "referenz_seiten" and "big-link-line" in g["astro"]["body"])
for coll, group in pages:
    sample = group[0] if coll == "loesungen_seiten" else line_sample
    fm = sample["astro"]["fm"]
    cms = fm[fm.index("const cms = "):].rstrip()
    d = group[0]["bereich"]
    path = os.path.join(PAGES, d, "[slug].astro")
    open(path, "w").write(ROUTE.format(label=META[coll][0], coll=coll, cms=cms, body=route_body(sample, coll)) + "\n")

summary = ["Bausteine je Collection:"] + [f"  {c}: {t} = {n}" for (c, t), n in sorted(stats.items())]
open(os.path.join(ROOT, "scripts/data/cms-pages-report.txt"), "w").write("\n".join(summary + ["", "Sonderabschnitte:"] + report) + "\n")
print("\n".join(summary))
print(f"Sonderabschnitte: {sum(n for (c,t),n in stats.items() if t=='html')}, srcsets: {len(srcsets)}")
print("Ersetzte Seiten (alte .astro-Dateien entfernen):")
for coll, group in pages:
    for g in group:
        print("  " + os.path.relpath(g["path"], ROOT))
