#!/usr/bin/env python3
"""
Macht Texte und Bilder der übrigen Seiten im CMS bearbeitbar (Layout bleibt im Code).

Für jede Seite in PAGES wird jedes Textelement (Überschrift, Absatz, Button-Text …),
jeder Fließtextbereich (w-richtext) und jedes inhaltliche Bild zu einem Feld
("Baustein") in der Collection "seiten". Im Seiten-Code wird das Element durch
einen Platzhalter ersetzt, der den Wert aus EmDash liest – mit dem bisherigen
Inhalt als Rückfallwert (src/data/seiten/<seite>.json).

Einmalig ausführen (ändert src/pages/*.astro):  python3 scripts/build-page-texts.py
Schreibt scripts/data/page-texts.json (wird von build-seed.py in seed/seed.json gemischt).
"""
import hashlib, html, json, os, re
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = OrderedPages = [
    ("index", "startseite", "Startseite"),
    ("leistungen", "leistungen", "Leistungen"),
    ("leistungen/softwareentwicklung", "leistungen-softwareentwicklung", "Leistung: Softwareentwicklung"),
    ("leistungen/ux-engineering", "leistungen-ux-engineering", "Leistung: UX Engineering"),
    ("leistungen/data-intelligence-ki", "leistungen-data-intelligence-ki", "Leistung: Data Intelligence & KI"),
    ("leistungen/beratung-strategie", "leistungen-beratung-strategie", "Leistung: Beratung & Strategie"),
    ("loesungen", "loesungen", "Lösungen (Übersicht)"),
    ("projekte", "projekte", "Projekte"),
    ("team", "team", "Team"),
    ("karriere", "karriere", "Karriere"),
    ("kontakt", "kontakt", "Kontakt"),
    ("bestatigung", "bestaetigung", "Bestätigung (nach Kontaktformular)"),
    ("impressum", "impressum", "Impressum"),
    ("datenschutz", "datenschutz", "Datenschutz"),
    ("404", "fehlerseite", "Fehlerseite (404)"),
]
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
INLINE = {"br", "strong", "em", "b", "i", "a", "span", "sup", "sub", "u"}
SKIP = {"script", "style", "svg", "noscript", "iframe", "video", "form", "select", "textarea", "code", "pre"}

# ------------------------------------------------------------------ Parser mit Positionen
class Node:
    def __init__(self, tag, attrs, start, start_end, parent):
        self.tag, self.attrs, self.start, self.start_end, self.parent = tag, dict(attrs), start, start_end, parent
        self.children, self.end_start, self.end = [], None, None
    def cls(self):
        return (self.attrs.get("class") or "").split()

class P(HTMLParser):
    def __init__(self, src):
        super().__init__(convert_charrefs=True)
        self.src = src
        self.lines = [0]
        for m in re.finditer("\n", src):
            self.lines.append(m.end())
        self.root = Node("#root", {}, 0, 0, None)
        self.cur = self.root
    def off(self):
        l, c = self.getpos()
        return self.lines[l - 1] + c
    def handle_starttag(self, tag, attrs):
        s = self.off()
        e = s + len(self.get_starttag_text())
        n = Node(tag, attrs, s, e, self.cur)
        self.cur.children.append(n)
        if tag in VOID:
            n.end_start = n.end = e
        else:
            self.cur = n
    def handle_startendtag(self, tag, attrs):
        s = self.off()
        e = s + len(self.get_starttag_text())
        n = Node(tag, attrs, s, e, self.cur)
        n.end_start = n.end = e
        n.selfclosing = True
        self.cur.children.append(n)
    def handle_endtag(self, tag):
        s = self.off()
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is self.root:
            return
        n.end_start = s
        n.end = self.src.index(">", s) + 1
        self.cur = n.parent
    def handle_data(self, data):
        self.cur.children.append(("text", self.off(), data))

def text_of(n):
    out = ""
    for c in n.children:
        out += c[2] if isinstance(c, tuple) else text_of(c)
    return out

def inline_only(n):
    for c in n.children:
        if isinstance(c, tuple):
            continue
        if c.tag not in INLINE or not inline_only(c):
            return False
    return True

def inner(src, n):
    return src[n.start_end:n.end_start]

# ------------------------------------------------------------------ Umwandlung in Feldwerte
class Fail(Exception):
    pass

def plain_value(n):
    """nur Text + <br> -> String mit \\n"""
    s = ""
    for c in n.children:
        if isinstance(c, tuple):
            s += re.sub(r"\s+", " ", c[2])
        elif c.tag == "br":
            s += "\x00"
        else:
            raise Fail("tag")
    return re.sub(r" *\x00 *", "\n", s).strip(" ")

def spans(n, k, marks, defs, out):
    for c in n.children:
        if isinstance(c, tuple):
            t = re.sub(r"\s+", " ", c[2])
            if t:
                out.append({"_type": "span", "_key": f"{k}s{len(out)}", "text": t, "marks": list(marks)})
        elif c.tag == "br":
            out.append({"_type": "span", "_key": f"{k}s{len(out)}", "text": "\n", "marks": list(marks)})
        elif c.tag in ("strong", "b") and not c.attrs:
            spans(c, k, marks + ["strong"], defs, out)
        elif c.tag in ("em", "i") and not c.attrs:
            spans(c, k, marks + ["em"], defs, out)
        elif c.tag == "a" and set(c.attrs) <= {"href", "target"}:
            dk = f"{k}l{len(defs)}"
            d = {"_type": "link", "_key": dk, "href": c.attrs.get("href", "")}
            if c.attrs.get("target") == "_blank":
                d["blank"] = True
            defs.append(d)
            spans(c, k, marks + [dk], defs, out)
        else:
            raise Fail("inline " + c.tag)

def trim(ch):
    merged = []
    for c in ch:
        if merged and merged[-1]["marks"] == c["marks"]:
            merged[-1]["text"] += c["text"]
        else:
            merged.append(c)
    ch = merged
    if ch:
        ch[0]["text"] = ch[0]["text"].lstrip(" ")
        ch[-1]["text"] = ch[-1]["text"].rstrip(" ")
    return [c for c in ch if c["text"]]

def pt_block(n, k, style="normal", list_item=None):
    if n.attrs:
        raise Fail("attrs")
    defs, ch = [], []
    spans(n, k, [], defs, ch)
    b = {"_type": "block", "_key": k, "style": style, "markDefs": defs, "children": trim(ch)}
    if list_item:
        b["listItem"], b["level"] = list_item, 1
    return b

def richtext_value(n, k):
    blocks = []
    for c in n.children:
        if isinstance(c, tuple):
            if c[2].strip():
                raise Fail("loser Text")
            continue
        kk = f"{k}b{len(blocks)}"
        if c.tag == "p":
            blocks.append(pt_block(c, kk))
        elif c.tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            blocks.append(pt_block(c, kk, c.tag))
        elif c.tag in ("ul", "ol") and c.attrs in ({}, {"role": "list"}):
            for li in c.children:
                if isinstance(li, tuple):
                    if li[2].strip():
                        raise Fail("loser Text")
                    continue
                if li.tag != "li":
                    raise Fail("li")
                blocks.append(pt_block(li, f"{k}b{len(blocks)}", "normal", "bullet" if c.tag == "ul" else "number"))
        else:
            raise Fail("richtext " + c.tag)
    return blocks

LABEL = {"h1": "Hauptüberschrift", "h2": "Überschrift", "h3": "Überschrift", "h4": "Überschrift", "h5": "Zwischenüberschrift",
         "h6": "Zwischenüberschrift", "p": "Text", "a": "Link-Text", "li": "Listenpunkt", "label": "Formular-Beschriftung"}

def label_for(n, section_no, value_preview):
    kind = LABEL.get(n.tag, "Text")
    if n.tag in ("div", "span") and any("btn" in c or "button" in c for c in n.cls()):
        kind = "Button-Text"
    pv = re.sub(r"\s+", " ", value_preview).strip()
    pv = pv[:40] + ("…" if len(pv) > 40 else "")
    return f"Abschnitt {section_no} · {kind} · {pv}"

# ------------------------------------------------------------------ Seiten verarbeiten
def ulid(seed):
    a = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
    n = int(hashlib.sha1(seed.encode()).hexdigest(), 16)
    s = ""
    for _ in range(26):
        s = a[n % 32] + s
        n //= 32
    return "01" + s[2:]

srcsets = json.load(open(os.path.join(ROOT, "src/data/image-srcsets.json")))
content, report = [], []
os.makedirs(os.path.join(ROOT, "src/data/seiten"), exist_ok=True)

for route, key, label in PAGES:
    path = os.path.join(ROOT, "src/pages", route + ".astro")
    src = open(path, encoding="utf-8").read()
    if "pageTexts(" in src:
        print("schon umgestellt:", route)
        continue
    fm_end = src.index("---", 3) + 3
    p = P(src)
    p.feed(src[:fm_end].replace("<", " ").replace(">", " ") + src[fm_end:])  # Frontmatter neutralisieren, Positionen bleiben
    p.close()
    # <main> bzw. .main-wrapper suchen; Abschnitte = Kinder davon
    def find_main(n):
        for c in n.children:
            if isinstance(c, tuple):
                continue
            if c.tag == "main" or "main-wrapper" in c.cls():
                return c
            r = find_main(c)
            if r:
                return r
    main = find_main(p.root) or p.root
    edits, blocks, defaults = [], [], {}
    counter = [0]

    def add(n, btype, value, section_no, preview):
        counter[0] += 1
        k = f"{key}-{counter[0]}"
        b = {"_type": btype, "_version": 1, "_key": k, "bereich": label_for(n, section_no, preview)}
        b.update(value)
        blocks.append(b)
        return k

    def walk(n, section_no):
        for c in n.children:
            if isinstance(c, tuple):
                continue
            if c.tag in SKIP or src[c.start + 1:c.start + 2].isupper() or getattr(c, "selfclosing", False) and c.tag != "img":
                continue
            if "w-embed" in c.cls() or "w-dyn-list" in c.cls() or any(a.startswith("set:") for a in c.attrs):
                continue
            sec = section_no if section_no else None
            if c.tag == "img":
                src_ = c.attrs.get("src", "")
                alt = c.attrs.get("alt") or ""
                if not src_.startswith("/images/") or (alt == "" and src_.endswith(".svg")):
                    continue
                img = {"provider": "external", "id": ulid(src_), "src": src_, "alt": alt, "filename": src_.rsplit("/", 1)[-1]}
                k = add(c, "bild", {"bild": img}, section_no, "Bild " + (alt or src_.rsplit("/", 1)[-1]))
                tag = src[c.start:c.start_end]
                tag2 = re.sub(r'\s(src|alt|srcset)="[^"]*"', "", tag)
                tag2 = re.sub(r"\s*/?>$", f" {{...t.img(\"{k}\")}}/>", tag2)
                edits.append((c.start, c.start_end, tag2))
                defaults[k] = {"src": src_, "alt": alt}
                continue
            txt = text_of(c).strip()
            if "w-richtext" in c.cls() and txt:
                try:
                    v = richtext_value(c, f"{key}-rt{counter[0]+1}")
                    k = add(c, "fliesstext", {"inhalt": v}, section_no, txt)
                    edits.append((c.start_end, c.end_start, ""))
                    edits.append((c.start_end - 1, c.start_end - 1, f" set:html={{t.rich(\"{k}\")}}"))
                    defaults[k] = {"rich": True}
                    continue
                except Fail as e:
                    report.append(f"{route}: Fließtext nicht umgewandelt ({e}), einzelne Absätze stattdessen")
            if txt and inline_only(c) and c.end_start is not None:
                try:
                    v = plain_value(c)
                    k = add(c, "text", {"text": v}, section_no, v)
                    mode = "text"
                except Fail:
                    try:
                        defs, ch = [], []
                        spans(c, f"{key}-{counter[0]+1}", [], defs, ch)
                        v = [{"_type": "block", "_key": f"{key}-{counter[0]+1}b0", "style": "normal", "markDefs": defs, "children": trim(ch)}]
                        k = add(c, "text_formatiert", {"inhalt": v}, section_no, txt)
                        mode = "inline"
                    except Fail:
                        h = inner(src, c).strip()
                        k = add(c, "text_html", {"html": h}, section_no, txt)
                        mode = "html"
                edits.append((c.start_end, c.end_start, ""))
                edits.append((c.start_end - 1, c.start_end - 1, f" {{...t.edit}} set:html={{t.h(\"{k}\")}}"))
                defaults[k] = {"html": inner(src, c)}
                continue
            walk(c, section_no)

    sec_no = 0
    for c in main.children:
        if isinstance(c, tuple):
            continue
        sec_no += 1
        if c.tag in SKIP or src[c.start + 1:c.start + 2].isupper():
            continue
        if c.tag == "img" or (text_of(c).strip() and inline_only(c)):
            wrapper = Node("#w", {}, 0, 0, None)
            wrapper.children = [c]
            walk(wrapper, sec_no)
        else:
            walk(c, sec_no)

    # Bearbeitungen von hinten anwenden
    out = src
    for s, e, rep in sorted(edits, key=lambda x: (x[0], x[1]), reverse=True):
        out = out[:s] + rep + out[e:]
    # Frontmatter: Import + Laden der Texte, SEO überschreibbar
    rel = "../" * route.count("/")
    imp = f'import {{ pageTexts }} from "{rel}../lib/page-texts";\n'
    out = out.replace("\n---\n", "\n" + imp + f'const t = await pageTexts(Astro, "{key}");\n---\n', 1) if False else out
    fm_close = out.index("---", 3)
    fm = out[3:fm_close]
    fm = fm.rstrip("\n") + "\n" + imp.rstrip("\n") + "\n" + f'const t = await pageTexts(Astro, "{key}", seo);\n'
    out = "---" + fm + out[fm_close:]
    out = out.replace("<WebflowLayout seo={seo}", "<WebflowLayout seo={t.seo}", 1)
    open(path, "w", encoding="utf-8").write(out)
    json.dump(blocks, open(os.path.join(ROOT, "src/data/seiten", key + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    seo = json.loads(re.search(r"const seo = (\{.*?\n\});", src, re.S).group(1))
    content.append({"id": "seite-" + key, "slug": key, "status": "published",
                    "data": {"title": label, "seo_titel": seo.get("title", ""), "seo_beschreibung": seo.get("description", ""),
                             "inhalte": blocks}})
    print(f"{route}: {len(blocks)} Felder")

def F(slug, label, type_, **kw):
    f = {"slug": slug, "label": label, "type": type_}
    f.update(kw)
    return f
BT = lambda slug, label, fields: {"slug": slug, "label": label, "currentVersion": 1, "versions": [{"version": 1, "fields": fields}]}
BEREICH = F("bereich", "Bereich (nur zur Orientierung)", "string")
out = {
    "blockTypes": [
        BT("text", "Text", [BEREICH, F("text", "Text (Zeilenumbruch = neue Zeile)", "text")]),
        BT("text_formatiert", "Text mit Formatierung", [BEREICH, F("inhalt", "Text", "portableText")]),
        BT("text_html", "Text mit Gestaltung (HTML)", [BEREICH, F("html", "HTML – Klassen nicht entfernen", "text")]),
        BT("fliesstext", "Fließtext", [BEREICH, F("inhalt", "Fließtext", "portableText")]),
        BT("bild", "Bild", [BEREICH, F("bild", "Bild", "image")]),
    ],
    "collections": [{
        "slug": "seiten", "label": "Seiten", "labelSingular": "Seite",
        "supports": ["drafts", "revisions", "search"],
        "fields": [
            F("title", "Seite", "string", required=True, searchable=True),
            F("seo_titel", "SEO-Titel", "string"), F("seo_beschreibung", "SEO-Beschreibung", "text"),
            F("inhalte", "Texte & Bilder (Reihenfolge wie auf der Seite – keine Felder löschen oder hinzufügen)", "blocks",
              validation={"allowedTypes": ["text", "text_formatiert", "text_html", "fliesstext", "bild"], "maxItems": 100}),
        ],
    }],
    "content": {"seiten": content},
}
if content:
    json.dump(out, open(os.path.join(ROOT, "scripts/data/page-texts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("\n".join(report))
