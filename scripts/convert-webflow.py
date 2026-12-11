#!/usr/bin/env python3
"""
Webflow-Export -> Astro (1:1)

Liest den Webflow Code-Export (Standard: ./tpl-2023.webflow) und erzeugt:
  public/{css,js,fonts,images,documents}     Assets 1:1
  src/layouts/WebflowLayout.astro            gemeinsamer <head> + Body-Rahmen
  src/components/webflow/Nav.astro           Navigation (mit aktivem Zustand)
  src/components/webflow/Footer.astro        Footer
  src/pages/**.astro                         eine Datei pro Live-Seite
  src/data/pages.json                        Seiten-Inventar inkl. Metadaten (für Sitemap/Prüfung)

CMS-Listen (w-dyn-list) werden durch <CmsList> ersetzt; die Item-Vorlage bleibt
Webflow-Markup (inkl. data-w-id für Interactions), Felder werden als {{token}} gebunden.

Aufruf:  python3 scripts/convert-webflow.py [export-ordner]
"""
import json, os, posixpath, re, shutil, sys
from collections import Counter
from bs4 import BeautifulSoup, Comment, NavigableString, ProcessingInstruction, Tag

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXPORT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "tpl-2023.webflow"))
SITE = "https://www.thepeaklab.com"

# Seiten, die nicht live gehen (Entwürfe, CMS-Vorlagen ohne Inhalt, Passwortseite)
def is_live(rel):
    if rel.startswith("dev/") or os.path.basename(rel).startswith("detail_"):
        return False
    return rel not in ("401.html", "referenz/referenz-template.html")

LBRACE, RBRACE = "", ""   # Platzhalter für { } in Textknoten

# ---------------------------------------------------------------- URL-Helfer
def to_abs(url, page_dir):
    """Relativen Export-Pfad in absolute Site-URL umwandeln."""
    if not url or url.startswith(("#", "mailto:", "tel:", "javascript:", "data:", "//")) or re.match(r"^[a-z][a-z0-9+.-]*:", url, re.I):
        return url
    path, sep, frag = url.partition("#")
    path, qsep, query = path.partition("?")
    if not path:
        return url
    p = posixpath.normpath(posixpath.join("/" + page_dir, path))
    if p.endswith(".html"):
        p = p[:-5]
        if p.endswith("/index"):
            p = p[:-6] or "/"
        if p == "":
            p = "/"
    out = p + (qsep + query if qsep else "") + (sep + frag if sep else "")
    return out

URL_ATTRS = ("href", "src", "data-src", "poster", "action", "data-poster-url", "data-video-urls")

VENDOR = {
    r"https://d3e54v103j8qbb\.cloudfront\.net/js/jquery-3\.5\.1\.min\.[a-z0-9]+\.js(\?.*)?$": "/vendor/jquery-3.5.1.min.js",
    r"https://cdn\.prod\.website-files\.com/gsap/3\.15\.0/gsap\.min\.js$": "/vendor/gsap-3.15.0.min.js",
}
WF_ASSET = re.compile(r"^https://cdn\.prod\.website-files\.com/[0-9a-f]{24}/[0-9a-f]{24}_(.+)$")

def localize(url):
    """Webflow-CDN-Referenzen durch selbst gehostete Dateien ersetzen (falls vorhanden)."""
    for pat, repl in VENDOR.items():
        if re.match(pat, url or ""):
            return repl
    m = WF_ASSET.match(url or "")
    if m and os.path.exists(os.path.join(EXPORT, "images", m.group(1))):
        return SITE + "/images/" + m.group(1)
    return url

def rewrite_urls(soup, page_dir):
    for sc in soup.find_all("script", src=True):
        new = localize(sc["src"])
        if new != sc["src"]:
            sc["src"] = new
            for a in ("integrity", "crossorigin"):
                if sc.has_attr(a):
                    del sc[a]
    for m in soup.find_all("meta", content=True):
        if m.get("property") == "og:image" or m.get("name") == "twitter:image":
            m["content"] = localize(m["content"])
    for el in soup.find_all(True):
        for a in URL_ATTRS:
            if el.has_attr(a) and isinstance(el[a], str):
                if a == "data-video-urls":
                    el[a] = ",".join(to_abs(u.strip(), page_dir) for u in el[a].split(","))
                else:
                    el[a] = to_abs(el[a], page_dir)
        for a in ("srcset", "sizes"):
            if a == "srcset" and el.has_attr(a):
                parts = []
                for part in el[a].split(","):
                    bits = part.strip().split(" ", 1)
                    bits[0] = to_abs(bits[0], page_dir)
                    parts.append(" ".join(bits))
                el[a] = ", ".join(parts)
        if el.has_attr("style"):
            el["style"] = re.sub(r"url\((['\"]?)([^)'\"]+)\1\)", lambda m: f"url({m.group(1)}{to_abs(m.group(2), page_dir)}{m.group(1)})", el["style"])
    for st in soup.find_all("style"):
        if st.string:
            st.string.replace_with(re.sub(r"url\((['\"]?)((?:\.\./)*(?:images|fonts|documents)/[^)'\"]+)\1\)",
                                          lambda m: f"url({m.group(1)}{to_abs(m.group(2), page_dir)}{m.group(1)})", st.string))

# ---------------------------------------------------------------- Astro-Serialisierung
def prepare_for_astro(node):
    """Braces in Text escapen, <?xml?> entfernen, script/style is:inline."""
    for pi in node.find_all(string=lambda s: isinstance(s, (ProcessingInstruction, Comment))):
        pi.extract()
    for s in node.find_all(string=True):
        if isinstance(s, Comment) or s.parent is None or s.parent.name in ("script", "style"):
            continue
        if "{" in s or "}" in s:
            s.replace_with(NavigableString(s.replace("{", LBRACE).replace("}", RBRACE)))
    for el in node.find_all(["script", "style"]):
        el["is:inline"] = ""

def finish(html):
    html = html.replace(' is:inline=""', " is:inline")
    return html.replace(LBRACE, "{'{'}").replace(RBRACE, "{'}'}")

def norm_markup(s):
    s = re.sub(r"\s+", " ", s)
    s = s.replace(" w--current", "").replace(' aria-current="page"', "")
    return s

# ---------------------------------------------------------------- CMS-Listen
CMS_RULES = [
    # (Erkennung am Item, Collection, Feld-Bindungen nach CSS-Klasse)
    ("work_item", "referenzen", {"ref-title": "title", "p1-small-light": "subline", "ref-img": "img:thumbnail", "@href": "link"}),
    ("clientlogo-wrapper", "kunden_logos", {"image-2": "img:logo"}),
    ("benefit-wrapper", "benefits", {"image-18": "img:icon", "heading-h5": "title", "p1-small-light": "text"}),
    ("job-item", "jobs", {"h3-jobs": "title", "@href": "link"}),
    ("fs-slider_collection-item", "team_slider", {"jobs_stage_bg": "img:image"}),
    ("next-nav-item", "next_nav", {"btn-text-big": "button_text", "@href": "url"}),
]
LEISTUNG_KATEGORIE = {
    "beratung-strategie": "beratung-strategie",
    "ux-engineering": "ux-engineering",
    "softwareentwicklung": "softwareentwicklung-cloud",
    "data-intelligence-ki": "data-intelligence-ki",
}

def cms_query(collection, rel):
    q = {}
    if collection == "referenzen":
        slug = rel[:-5]
        if slug == "index":
            q = {"orderBy": {"sort_home": "desc"}}
        elif slug.startswith("leistungen/") and slug.split("/")[1] in LEISTUNG_KATEGORIE:
            q = {"orderBy": {"sort": "desc"}, "where": {"kategorie": LEISTUNG_KATEGORIE[slug.split("/")[1]]}}
        else:
            q = {"orderBy": {"sort": "desc"}}
    elif collection == "next_nav":
        q = {"orderBy": {"reihenfolge": "asc"}}
    else:
        q = {"orderBy": {"sortierung": "asc"}}
    return q

def convert_dyn_list(dl, rel, report):
    item = dl.select_one(".w-dyn-item")
    items_el = dl.select_one(".w-dyn-items")
    empty = dl.select_one(".w-dyn-empty")
    rule = None
    for marker, coll, binds in CMS_RULES:
        if (item.get("class") and marker in item["class"]) or item.select_one("." + marker):
            rule = (coll, binds); break
    if rule is None:
        report.append(f"  ! unbekannte CMS-Liste in {rel}: {dl.get('class')}")
        return None
    coll, binds = rule
    tpl = BeautifulSoup(str(item), "html.parser")
    for el in tpl.select(".w-dyn-bind-empty"):
        classes = el.get("class", [])
        field = next((f for c, f in binds.items() if not c.startswith("@") and c in classes), None)
        el["class"] = [c for c in classes if c != "w-dyn-bind-empty"]
        if not field:
            report.append(f"  ! unbekannte Bindung {classes} in {rel}")
            continue
        if field.startswith("img:"):
            el["src"] = "{{" + field + "}}"
            el["alt"] = "{{alt:" + field[4:] + "}}"
        else:
            el.clear(); el.append("{{" + field + "}}")
    if "@href" in binds:
        a = tpl.find("a", href="#") or tpl.find("a")
        if a is not None:
            a["href"] = "{{href:" + binds["@href"] + "}}"
    # Wrapper ohne Kinder
    shell = BeautifulSoup(str(dl), "html.parser").find(True)
    shell.clear()
    items_shell = BeautifulSoup(str(items_el), "html.parser").find(True)
    items_shell.clear()
    def split(tag):
        s = str(tag); i = s.rfind("</")
        return s[:i], s[i:]
    o_open, o_close = split(shell)
    i_open, i_close = split(items_shell)
    props = {
        "collection": coll,
        "query": cms_query(coll, rel),
        "outerOpen": o_open, "outerClose": o_close,
        "itemsOpen": i_open, "itemsClose": i_close,
        "item": str(tpl),
        "empty": str(empty) if empty else "",
    }
    report.append(f"  CMS-Liste -> {coll} {json.dumps(props['query'], ensure_ascii=False)}")
    return props

# ---------------------------------------------------------------- Seiten einlesen
def read_pages():
    pages = []
    for dp, _, fns in os.walk(EXPORT):
        for fn in fns:
            if fn.endswith(".html"):
                rel = os.path.relpath(os.path.join(dp, fn), EXPORT).replace(os.sep, "/")
                if is_live(rel):
                    pages.append(rel)
    return sorted(pages)

def route_of(rel):
    r = "/" + rel[:-5]
    if r == "/index":
        return "/"
    return r

def out_path(rel):
    if rel == "index.html":
        return "src/pages/index.astro"
    return "src/pages/" + rel[:-5] + ".astro"

def head_items(soup):
    meta = {"title": None, "description": None, "og": {}, "twitter": {}, "canonical": None, "jsonld": [], "robots": None}
    rest = []
    for el in soup.head.find_all(True, recursive=False):
        if el.name == "title":
            meta["title"] = el.get_text()
        elif el.name == "meta":
            n, p = el.get("name"), el.get("property")
            c = el.get("content")
            if n == "description": meta["description"] = c
            elif n == "robots": meta["robots"] = c
            elif p and p.startswith("og:"): meta["og"][p[3:]] = c
            elif n and n.startswith("twitter:"): meta["twitter"][n[8:]] = c
            elif el.has_attr("charset") or n in ("viewport", "generator"): pass
            else: rest.append(el)
        elif el.name == "link" and "canonical" in (el.get("rel") or []):
            meta["canonical"] = el.get("href")
        elif el.name == "script" and el.get("type") == "application/ld+json":
            meta["jsonld"].append(el.string or "")
        else:
            rest.append(el)
    return meta, rest

def main():
    report = []
    pages = read_pages()
    os.chdir(ROOT)

    # Assets
    for d in ("css", "js", "fonts", "images", "documents"):
        src = os.path.join(EXPORT, d)
        if os.path.isdir(src):
            dst = os.path.join("public", d)
            if os.path.exists(dst):
                shutil.rmtree(dst)
            shutil.copytree(src, dst)
    report.append(f"Assets kopiert nach public/")

    parsed = {}
    for rel in pages:
        soup = BeautifulSoup(open(os.path.join(EXPORT, rel), encoding="utf-8").read(), "html.parser")
        rewrite_urls(soup, posixpath.dirname(rel))
        parsed[rel] = soup

    # Gemeinsamer Head-Rest + gemeinsame Body-Präfixe/-Suffixe
    head_rest = {rel: [str(e) for e in head_items(s)[1]] for rel, s in parsed.items()}
    common_head = [e for e in head_rest["index.html"] if all(e in v for v in head_rest.values())]

    def body_kids(s):
        return [c for c in s.body.children if isinstance(c, Tag)]
    kids = {rel: [str(c) for c in body_kids(s)] for rel, s in parsed.items()}
    # Suffix: Skripte am Ende, die überall gleich sind
    ref = kids["index.html"]
    suffix = []
    for k in range(1, len(ref) + 1):
        cand = ref[-k]
        if all(len(v) >= k and v[-k] == cand for v in kids.values()):
            suffix.insert(0, cand)
        else:
            break
    prefix = []
    for k in range(len(ref)):
        cand = ref[k]
        if all(len(v) > k and v[k] == cand for v in kids.values()) and not cand.startswith("<div class=\"page-wrapper"):
            prefix.append(cand)
        else:
            break
    report.append(f"Layout: {len(common_head)} Head-Elemente, {len(prefix)} Body-Präfix, {len(suffix)} Body-Suffix gemeinsam")

    # Nav / Footer aus index.html
    idx = parsed["index.html"]
    nav_html = str(idx.select_one(".section-nav"))
    footer_html = str(idx.select_one(".section-footer"))
    nav_norm, footer_norm = norm_markup(nav_html), norm_markup(footer_html)

    os.makedirs("src/layouts", exist_ok=True)
    os.makedirs("src/components/webflow", exist_ok=True)

    # ---- Nav.astro (aktiver Link per Pfad)
    nav = BeautifulSoup(nav_html, "html.parser").find(True)
    for a in nav.find_all("a"):
        cls = [c for c in (a.get("class") or []) if c != "w--current"]
        a["class"] = cls
        if a.has_attr("aria-current"):
            del a["aria-current"]
        href = a.get("href", "")
        if href.startswith("/") and not href.startswith("//"):
            a["data-nav-path"] = href.split("#")[0]
    prepare_for_astro(nav)
    nav_markup = finish(str(nav))
    # data-nav-path -> dynamische Klasse/aria-current
    def nav_sub(m):
        tag = m.group(0)
        path = re.search(r'data-nav-path="([^"]*)"', tag).group(1)
        tag = re.sub(r'\s*data-nav-path="[^"]*"', "", tag)
        cls = re.search(r'class="([^"]*)"', tag)
        base = cls.group(1) if cls else ""
        tag = re.sub(r'\s*class="[^"]*"', "", tag)
        return tag[:-1] + f' class={{cls("{base}", "{path}")}} aria-current={{cur("{path}")}}>'
    nav_markup = re.sub(r"<a\b[^>]*data-nav-path=\"[^\"]*\"[^>]*>", nav_sub, nav_markup)
    open("src/components/webflow/Nav.astro", "w").write(f"""---
// Aus Webflow übernommen (convert-webflow.py). Aktiver Menüpunkt wie in Webflow: w--current + aria-current.
const here = Astro.url.pathname.replace(/\\/+$/, "") || "/";
const isCur = (p: string) => (p.replace(/\\/+$/, "") || "/") === here;
const cls = (base: string, p: string) => (isCur(p) ? `${{base}} w--current` : base);
const cur = (p: string) => (isCur(p) ? "page" : undefined);
---
{nav_markup}
""")
    ft = BeautifulSoup(footer_html, "html.parser").find(True)
    for a in ft.find_all("a"):
        a["class"] = [c for c in (a.get("class") or []) if c != "w--current"]
        if a.has_attr("aria-current"):
            del a["aria-current"]
        href = a.get("href", "")
        if href.startswith("/") and not href.startswith("//"):
            a["data-nav-path"] = href.split("#")[0]
    prepare_for_astro(ft)
    footer_markup = re.sub(r"<a\b[^>]*data-nav-path=\"[^\"]*\"[^>]*>", nav_sub, finish(str(ft)))
    open("src/components/webflow/Footer.astro", "w").write(f"""---
// Aus Webflow übernommen (convert-webflow.py). Links zur aktuellen Seite erhalten w--current wie in Webflow.
const here = Astro.url.pathname.replace(/\\/+$/, "") || "/";
const isCur = (p: string) => (p.replace(/\\/+$/, "") || "/") === here;
const cls = (base: string, p: string) => (isCur(p) ? `${{base}} w--current` : base);
const cur = (p: string) => (isCur(p) ? "page" : undefined);
---
{footer_markup}
""")

    # ---- Layout
    def frag(html_list):
        s = BeautifulSoup("".join(html_list), "html.parser")
        prepare_for_astro(s)
        return finish(str(s))
    head_common = frag(common_head)
    body_prefix = frag(prefix)
    body_suffix = frag(suffix)
    open("src/layouts/WebflowLayout.astro", "w").write(f"""---
/**
 * Gemeinsames Layout aller Seiten (aus dem Webflow-Export generiert).
 * data-wf-page / data-wf-site bleiben erhalten, damit webflow.js die
 * Interactions (IX2) der jeweiligen Seite findet.
 */
import {{ EmDashBodyStart, EmDashBodyEnd }} from "emdash/ui";
import {{ createPublicPageContext }} from "emdash/page";
import Seo, {{ type SeoProps }} from "../components/Seo.astro";

interface Props {{
	seo: SeoProps;
	wfPage: string;
	bodyClass?: string;
}}
const {{ seo, wfPage, bodyClass }} = Astro.props;
const pageCtx = createPublicPageContext({{
	Astro,
	kind: "custom",
	pageType: "website",
	title: seo.title,
	pageTitle: seo.title,
	description: seo.description,
	canonical: seo.canonical,
	image: seo.ogImage,
	siteName: "the peak lab",
}});
---
<!DOCTYPE html>
<html data-wf-page={{wfPage}} data-wf-site="63ea30c5459877f6b9b7f6dc" lang="de-DE">
<head>
<meta charset="utf-8" />
<Seo {{...seo}} />
<meta content="width=device-width, initial-scale=1" name="viewport" />
{head_common}
<slot name="head" />
</head>
<body class={{bodyClass}}>
<EmDashBodyStart page={{pageCtx}} />
{body_prefix}
<slot />
{body_suffix}
<slot name="end" />
<EmDashBodyEnd page={{pageCtx}} />
</body>
</html>
""")

    # ---- Seiten
    inventory = []
    wf_site = None
    for rel, soup in parsed.items():
        report.append(f"{rel} -> {out_path(rel)}")
        meta, rest = head_items(soup)
        html_tag = soup.find("html")
        wf_page = html_tag.get("data-wf-page", "")
        body_class = " ".join(soup.body.get("class", [])) or None
        extra_head = [str(e) for e in rest if str(e) not in common_head]

        b = soup.body
        # Nav / Footer ersetzen
        used = set()
        n = b.select_one(".section-nav")
        if n is not None:
            if norm_markup(str(n)) != nav_norm:
                report.append("  Navigation ist eine Variante (z.B. dunkel) – bleibt in der Seite")
            else:
                n.replace_with(NavigableString("@@NAV@@")); used.add("Nav")
        f = b.select_one(".section-footer")
        if f is not None:
            if norm_markup(str(f)) != footer_norm:
                report.append("  ! Footer weicht von index.html ab – gemeinsamer Footer verwendet")
            f.replace_with(NavigableString("@@FOOTER@@")); used.add("Footer")
        # CMS-Listen
        lists = []
        for dl in b.select(".w-dyn-list"):
            props = convert_dyn_list(dl, rel, report)
            if props is None:
                continue
            dl.replace_with(NavigableString(f"@@CMS{len(lists)}@@"))
            lists.append(props)
        if lists:
            used.add("CmsList")
        # Body-Kinder ohne gemeinsamen Präfix/Suffix
        children = [c for c in b.children if isinstance(c, Tag) or (isinstance(c, NavigableString) and not isinstance(c, Comment) and c.startswith("@@"))]
        strs = [str(c) for c in children]
        start = len(prefix) if strs[:len(prefix)] == prefix else 0
        end = len(strs) - len(suffix) if suffix and strs[-len(suffix):] == suffix else len(strs)
        middle = children[start:end]
        mid_soup = BeautifulSoup("".join(str(c) for c in middle), "html.parser")
        prepare_for_astro(mid_soup)
        body_markup = finish(str(mid_soup))
        body_markup = body_markup.replace("@@NAV@@", "<Nav />").replace("@@FOOTER@@", "<Footer />")
        for i in range(len(lists)):
            body_markup = body_markup.replace(f"@@CMS{i}@@", f"<CmsList {{...cms[{i}]}} />")
        head_markup = ""
        if extra_head:
            hs = BeautifulSoup("".join(extra_head), "html.parser")
            prepare_for_astro(hs)
            head_markup = f'<Fragment slot="head">\n{finish(str(hs))}\n</Fragment>\n'

        route = route_of(rel)
        canonical = meta["canonical"] or (SITE + ("" if route == "/" else route))
        seo = {
            "title": meta["title"],
            "description": meta["description"],
            "ogTitle": meta["og"].get("title"),
            "ogDescription": meta["og"].get("description"),
            "ogImage": meta["og"].get("image"),
            "ogType": meta["og"].get("type"),
            "twitterTitle": meta["twitter"].get("title"),
            "twitterDescription": meta["twitter"].get("description"),
            "twitterImage": meta["twitter"].get("image"),
            "twitterCard": meta["twitter"].get("card"),
            "canonical": canonical,
            "robots": meta["robots"],
            "jsonLd": [j.strip() for j in meta["jsonld"] if j.strip()],
        }
        seo = {k: v for k, v in seo.items() if v not in (None, [], "")}
        inventory.append({"route": route, "file": out_path(rel), "wfPage": wf_page, **{k: seo.get(k) for k in ("title", "description", "canonical", "robots")}})

        depth = out_path(rel).count("/") - 2  # src/pages/x.astro -> 0
        up = "../" * (depth + 1)
        imports = [f'import WebflowLayout from "{up}layouts/WebflowLayout.astro";']
        if "Nav" in used: imports.append(f'import Nav from "{up}components/webflow/Nav.astro";')
        if "Footer" in used: imports.append(f'import Footer from "{up}components/webflow/Footer.astro";')
        if "CmsList" in used: imports.append(f'import CmsList from "{up}components/CmsList.astro";')
        fm = "\n".join(imports)
        seo_js = json.dumps(seo, ensure_ascii=False, indent=2)
        fm += "\n\nconst seo = " + seo_js + ";\n"
        if lists:
            fm += "const cms = " + json.dumps(lists, ensure_ascii=False, indent=2) + ";\n"
        attrs = f'seo={{seo}} wfPage="{wf_page}"' + (f' bodyClass="{body_class}"' if body_class else "")
        content = f"---\n// Generiert aus Webflow ({rel}) – convert-webflow.py\n{fm}---\n<WebflowLayout {attrs}>\n{head_markup}{body_markup}\n</WebflowLayout>\n"
        op = out_path(rel)
        os.makedirs(os.path.dirname(op), exist_ok=True)
        open(op, "w").write(content)

    os.makedirs("src/data", exist_ok=True)
    inventory.sort(key=lambda x: x["route"])
    json.dump(inventory, open("src/data/pages.json", "w"), ensure_ascii=False, indent=1)
    report.append(f"{len(inventory)} Seiten erzeugt")
    open("scripts/convert-report.txt", "w").write("\n".join(report) + "\n")
    print("\n".join(report))

if __name__ == "__main__":
    main()
