/**
 * Renderer für die Seiten-Bausteine (EmDash-Feldtyp "blocks").
 *
 * Jeder Baustein erzeugt exakt das Original-Markup aus Webflow (Klassen,
 * Varianten-Attribute, Grid-IDs), damit CSS und Webflow-Interactions greifen.
 * Reines JS ohne Astro-Abhängigkeit: die Seiten nutzen es per set:html,
 * scripts/verify-blocks.mjs prüft damit die Migration gegen das Original.
 */
import srcsets from "../data/image-srcsets.json" with { type: "json" };
import variants from "../data/block-variants.json" with { type: "json" };

// ---------------------------------------------------------------- Helfer
export const esc = (v) =>
	String(v ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");

/** Text mit Zeilenumbrüchen: \n wird zu <br> */
export const lines = (v) => esc(v).replace(/\r?\n/g, "<br>");

/** Webflow-Variantenklasse (aus src/data/block-variants.json) */
const vcls = (component, value) => (variants[component]?.[value] ? " " + variants[component][value] : "");

/** Hinweis "KI-generiert" auf Bildern: "" | "rechts" | "links" */
const ki = (v) =>
	v ? `<div class="ki-generiert-batch${v === "links" ? " is-left" : ""}"><img alt="KI-generiert" loading="lazy" src="/images/ki-generiert.svg"></div>` : "";

/** URL eines EmDash-Bildfelds (extern, Mediathek oder String) */
export function imgSrc(image, ctx = {}) {
	if (!image) return "";
	if (typeof image === "string") return image;
	if (image.src) return image.src;
	const key = image.meta?.storageKey ?? image.storageKey;
	if (key) return typeof ctx.mediaUrl === "function" ? ctx.mediaUrl(key) : `/_emdash/api/media/file/${key}`;
	return image.url ?? "";
}

/** <img> wie in Webflow; srcset kommt für die migrierten Bilder aus dem Manifest */
export function img(image, { cls = "", sizes = "", ctx } = {}) {
	const src = imgSrc(image, ctx);
	if (!src) return "";
	const alt = typeof image === "object" ? image.alt ?? "" : "";
	const set = srcsets[src];
	let a = `<img alt="${esc(alt)}"`;
	if (cls) a += ` class="${esc(cls)}"`;
	a += ` loading="lazy"`;
	if (set && sizes) a += ` sizes="${esc(sizes)}"`;
	a += ` src="${esc(src)}"`;
	if (set) a += ` srcset="${esc(set)}"`;
	return a + ">";
}

/** Portable Text (Absätze, fett, kursiv, Links, Zeilenumbrüche) -> HTML */
export function pt(blocks, pClass = "") {
	if (!Array.isArray(blocks)) return "";
	const open = pClass ? `<p class="${esc(pClass)}">` : "<p>";
	return blocks
		.filter((b) => b && b._type === "block")
		.map((b) => {
			const defs = Object.fromEntries((b.markDefs || []).map((d) => [d._key, d]));
			const inner = (b.children || [])
				.map((s) => {
					let h = lines(s.text);
					for (const m of s.marks || []) {
						if (m === "strong") h = `<strong>${h}</strong>`;
						else if (m === "em") h = `<em>${h}</em>`;
						else if (defs[m]?._type === "link") {
							const d = defs[m];
							h = `<a href="${esc(d.href)}"${d.blank ? ' target="_blank"' : ""}>${h}</a>`;
						}
					}
					return h;
				})
				.join("");
			return open + inner + "</p>";
		})
		.join("");
}

/** Portable Text ohne Absatz-Hülle (für einzelne Überschriften, Button-Texte …) */
export function ptInline(blocks) {
	const html = pt(blocks);
	return html.replace(/^<p>/, "").replace(/<\/p>$/, "").replace(/<\/p><p>/g, "<br>");
}

/** Portable Text als Fließtext: Absätze, Überschriften, Listen */
export function ptRich(blocks) {
	if (!Array.isArray(blocks)) return "";
	let out = "";
	let list = null;
	for (const b of blocks) {
		if (!b || b._type !== "block") continue;
		const inner = ptInline([{ ...b, style: "normal", listItem: undefined }]);
		const want = b.listItem ? (b.listItem === "number" ? "ol" : "ul") : null;
		if (list && list !== want) {
			out += `</${list}>`;
			list = null;
		}
		if (want) {
			if (!list) {
				out += `<${want} role="list">`;
				list = want;
			}
			out += `<li>${inner}</li>`;
		} else {
			const tag = /^h[1-6]$/.test(b.style) ? b.style : "p";
			out += `<${tag}>${inner}</${tag}>`;
		}
	}
	if (list) out += `</${list}>`;
	return out;
}

export { srcsets };

/** Liste aus einem mehrzeiligen Textfeld (eine Zeile = ein Eintrag) */
const list = (v) =>
	String(v ?? "")
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);

const sec = (cls, inner, attrs = "") =>
	`<section class="${cls}"${attrs}><div class="padding-side"><div class="main-container">${inner}</div></div></section>`;

const h2 = (t, cls = "heading-h3") => (t ? `<h2 class="${cls}">${lines(t)}</h2>` : "");

// ---------------------------------------------------------------- Referenzen
const REF = {
	ref_buehne: (b, ctx) =>
		`<section class="space-section-first"><div class="padding-side"><div class="main-container"><div class="space-stack-2xl">` +
		`<div class="ref-stage_head"><h3 class="p2-base-light coral is-kicker">${lines(b.kicker)}</h3><h1 class="heading-h1">${lines(b.titel)}</h1></div>` +
		`<div class="space-stack-xl">` +
		(imgSrc(b.bild, ctx) ? `<div class="ref_media">${img(b.bild, { cls: "ref_image", sizes: "100vw", ctx })}${ki(b.ki_hinweis)}</div>` : "") +
		`<div class="ref_slot">${b.medium_html ?? ""}</div>` +
		`<div class="ref-stage_intro"><div class="p3-large-light w-richtext">${pt(b.intro)}</div></div>` +
		`</div></div></div></div>` +
		`<div class="w-embed"><style>.ref-stage_intro .w-richtext > :last-child{margin-bottom:0}</style></div></section>`,

	ref_bild: (b, ctx) =>
		sec(
			"space-section",
			`<div class="ref_media">` +
				(b.video_url
					? `<video class="ref_video" data-lazy-video="" data-src="${esc(b.video_url)}" loop="" muted="" playsinline="true" preload="none"></video>`
					: img(b.bild, { cls: "ref_image", sizes: "100vw", ctx }) + ki(b.ki_hinweis)) +
				`</div>`,
		),

	ref_ueberblick: (b) =>
		sec(
			"space-section",
			`<div class="ref-overview_component"><div class="ref_text">${h2(b.titel)}${pt(b.text, "p1-small-light is-ref-copy")}</div>` +
				`<div class="ref-overview_labels"><div class="ref_slot">` +
				list(b.leistungen).map((l) => `<div class="label"><div class="label-txt">${esc(l)}</div></div>`).join("") +
				`</div></div></div>`,
		),

	ref_text_bild: (b, ctx) => {
		const v = b.variante || "bild-links";
		return sec(
			"space-section",
			`<div class="ref-split_component${vcls("ref-text-bild", v)}">` +
				`<div class="ref-split_text">${h2(b.titel)}${pt(b.text, "p1-small-light is-ref-copy")}</div>` +
				`<div class="ref-split_media"><div class="ref-split_figure">${img(b.bild, { cls: "ref_image is-split", sizes: "100vw", ctx })}${ki(b.ki_hinweis)}</div></div></div>`,
			` data-wf--ref-text-bild--variant="${esc(v)}"`,
		);
	},

	ref_features: (b) => {
		const v = b.spalten || "3-spalten";
		return sec(
			"space-section",
			`<div class="ref-features_grid${vcls("ref-features", v)}"><div class="ref_slot">` +
				(b.punkte || [])
					.map((p) => `<div class="ref-features_item"><h3 class="p1-small-bold">${lines(p.titel)}</h3><p class="p1-small-light is-ref-copy">${lines(p.text)}</p></div>`)
					.join("") +
				`</div></div>`,
			` data-wf--ref-features--variant="${esc(v)}"`,
		);
	},

	ref_cta: (b) => {
		const v = b.button_variante || "green";
		return sec(
			"space-section",
			`<div class="ref-cta_component"><div class="ref_text">${h2(b.titel)}${pt(b.text, "p1-small-light is-ref-copy")}</div>` +
				(b.button_text
					? `<div><a class="btn-small-underline${vcls("btn-small-new", v)} w-inline-block" data-wf--btn-small-new--variant="${esc(v)}" href="${esc(b.button_link)}">` +
						`<div class="btn-small-text">${esc(b.button_text)}</div><div class="btn-arrow-small"><img alt="" class="arrow-up" loading="lazy" src="/images/btn-arrow.svg"></div></a></div>`
					: "") +
				`</div>`,
		);
	},
};

// ---------------------------------------------------------------- Lösungen
const ids = (component) => variants._ids?.[component] ?? [];

const bullet = (p, i, all) =>
	`<div class="solution-bullet-wrapper"><div class="solution-bullet"><div class="bullet-wrapper"><img alt="" class="tpl-bullet" loading="lazy" src="/images/tpl-bullet.svg"></div>` +
	`<div class="bullet-text-wrapper"><h4 class="heading-h6">${lines(p.titel)}</h4><p class="p1-small-light">${lines(p.text)}</p></div></div>${i < all.length - 1 ? '<div class="spacer-3rem"></div>' : ""}</div>`;

const LSG = {
	lsg_buehne: (b, ctx) =>
		sec(
			"section-stage",
			`<div class="padding-top-bottom _21-top"><div class="content-wrapper flex-vertical-center">` +
				`<div class="content-margin-btm _6rem"><div class="flex"><div class="wrapper"><h2 class="p2-base-light coral">${lines(b.kicker)}</h2><h1 class="heading-h1 solution">${lines(b.titel)}</h1></div></div></div>` +
				`<div class="flex karriere"><div class="div-block-32"><div class="wrapper">${pt(b.text, "p3-middle-light")}</div></div></div>` +
				`<div class="spacer-7-5rem"></div><div class="solutions-img-wrapper">${img(b.bild, { cls: "solution-img", ctx })}</div>` +
				`</div></div>`,
		),

	lsg_inhalt: (b) => {
		const v = b.variante || "base";
		const [l, r] = ids("solution-content-section");
		return `<section class="section-stage blue${vcls("solution-content-section", v)}" data-wf--solution-content-section--variant="${esc(v)}"><div class="padding-side"><div class="main-container _80rem">` +
			`<div class="padding-top-bottom _7-5rem"><div class="content-wrapper flex-vertical-center"><div class="solution-grid">` +
			`<div class="grid-left" id="${l}"><h3 class="heading-h5 semibold">${lines(b.titel)}</h3></div>` +
			`<div class="grid-right" id="${r}"><div class="solution-p1-text">${pt(b.text, "p1-small-light")}<div class="solution-spacer-5rem"></div></div>` +
			`<div class="slot-2rem">${(b.punkte || []).map(bullet).join("")}</div></div>` +
			`</div></div></div></div></div></section>`;
	},

	lsg_statement: (b, ctx) => {
		const v = b.variante || "base";
		const x = vcls("solution-statement-section", v);
		const y = vcls("solution-statement-section/inhalt", v);
		const [wid] = ids("solution-statement-section");
		return sec(
			"section-stage blue",
			`<div class="padding-top-bottom _7-5rem"><div class="content-wrapper flex-vertical-center"><div class="solutions-img-statement${x}">` +
				img(b.bild, { cls: "statement-img", ctx }) +
				`<a class="solution-kontakt${y} w-inline-block" data-w-id="${wid}" href="${esc(b.button_link || "/kontakt")}"><div class="div-block-82${y}"><h2 class="heading-h3-pangea white${y}">${lines(b.titel)}</h2></div>` +
				`<div class="btn-flex"><div class="btn-wrapper-main"><div class="medium"><div class="btn-content-wrapper-white"><div class="job-btn-medium-text white">${esc(b.button_text)}</div>` +
				`<div class="btn-arrow white"><img alt="" class="pfeil-svg" loading="lazy" src="/images/btn-arrow_white.svg"></div></div><div class="btn-line-color white"></div></div></div></div></a>` +
				`</div></div></div>`,
			` data-wf--solution-statement-section--variant="${esc(v)}"`,
		);
	},
};

// ---------------------------------------------------------------- Allgemein
const COMMON = {
	html: (b) => b.html ?? "",
};

const RENDERERS = { ...REF, ...LSG, ...COMMON };

export function renderBlock(block, ctx = {}) {
	const r = RENDERERS[block?._type];
	return r ? r(block, ctx) : "";
}

export function renderBlocks(blocks, ctx = {}) {
	return (blocks || []).map((b) => renderBlock(b, ctx)).join("");
}
