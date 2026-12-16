#!/usr/bin/env node
/**
 * Überführt die festen Seiten in Bausteinseiten.
 *
 * Liest die heutigen Texte und Bilder der Seiten (Collection "seiten", Feld "inhalte",
 * Schlüssel wie "kontakt-4") und baut daraus pro Seite die Abschnitte nach
 * scripts/bausteine/seiten.mjs. Ergebnis ist ein Seed-Fragment mit Schema und Inhalten,
 * das scripts/seed-d1-remote.mjs einspielt.
 *
 *   # Texte aus der lokalen Datenbank (enthält Änderungen aus dem Admin)
 *   node scripts/bausteine/migrate.mjs --sqlite .wrangler/state/v3/d1/…/<id>.sqlite
 *   # ohne Datenbank: Originaltexte aus src/data/seiten/*.json
 *   node scripts/bausteine/migrate.mjs
 *
 *   node scripts/seed-d1-remote.mjs --sqlite <db> --seed seed/bausteine.json --on-conflict update
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { blockTypes, collections } from "./schema.mjs";
import { seiten } from "./seiten.mjs";

const { values: args } = parseArgs({
	options: {
		sqlite: { type: "string" },
		out: { type: "string", default: "seed/bausteine.json" },
		nur: { type: "string" }, // nur diese Seite(n), kommagetrennt
	},
});

// ---------- Quelle: Texte der alten Seiten ----------

const quelle = {}; // key -> { inhalte: Map, seo_titel, seo_beschreibung }
for (const f of readdirSync("src/data/seiten")) {
	const key = f.replace(/\.json$/, "");
	const raw = readFileSync(`src/data/seiten/${f}`, "utf8").trim();
	const list = raw ? JSON.parse(raw) : [];
	quelle[key] = { inhalte: new Map(list.map((b) => [b._key, b])) };
}
if (args.sqlite) {
	const { DatabaseSync } = await import("node:sqlite");
	const db = new DatabaseSync(args.sqlite, { readOnly: true });
	for (const row of db.prepare("SELECT slug, seo_titel, seo_beschreibung, inhalte FROM ec_seiten WHERE deleted_at IS NULL").all()) {
		const q = (quelle[row.slug] ??= { inhalte: new Map() });
		for (const b of JSON.parse(row.inhalte || "[]")) q.inhalte.set(b._key, b); // CMS vor Original
		q.seo_titel = row.seo_titel;
		q.seo_beschreibung = row.seo_beschreibung;
	}
	console.log(`Texte aus ${args.sqlite}`);
} else {
	console.log("Texte aus src/data/seiten (Originale)");
}

// ---------- Umwandlung ----------

let keyN = 0;
const key = (p) => `${p}-${(++keyN).toString(36).padStart(4, "0")}`;

const ptToText = (blocks) =>
	(blocks || [])
		.filter((b) => b?._type === "block")
		.map((b) => (b.children || []).map((c) => c.text ?? "").join(""))
		.join("\n");

const htmlToText = (h) =>
	String(h ?? "")
		.replace(/<br\s*\/?>\s*/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(/&amp;/g, "&")
		.replace(/&nbsp;/g, " ")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"');

const textToPt = (s, p) =>
	s
		? [{ _type: "block", _key: key(p), style: "normal", markDefs: [], children: [{ _type: "span", _key: key(p), text: s, marks: [] }] }]
		: [];

function accessor(seite) {
	const q = quelle[seite];
	if (!q) throw new Error(`Keine Texte für Seite "${seite}"`);
	const get = (k) => {
		// Nummer (z. B. 4) oder voller Schlüssel ("kontakt-4")
		const full = typeof k === "number" || /^\d+$/.test(k) ? `${seite}-${k}` : k;
		const b = q.inhalte.get(full);
		if (!b) throw new Error(`Feld ${full} fehlt`);
		return b;
	};
	return {
		/** Klartext mit Zeilenumbrüchen */
		text(k) {
			const b = get(k);
			if (b._type === "text") return b.text ?? "";
			if (b._type === "text_formatiert" || b._type === "fliesstext") return ptToText(b.inhalte ?? b.inhalt);
			if (b._type === "text_html") return htmlToText(b.html);
			throw new Error(`${seite}-${k}: kein Text (${b._type})`);
		},
		/** Portable Text (Formatierung bleibt erhalten) */
		pt(k) {
			const b = get(k);
			if (b._type === "text_formatiert" || b._type === "fliesstext") return b.inhalt;
			if (b._type === "text") return textToPt(b.text ?? "", seite);
			if (b._type === "text_html") return textToPt(htmlToText(b.html), seite);
			throw new Error(`${seite}-${k}: kein Text (${b._type})`);
		},
		html(k) {
			const b = get(k);
			return b._type === "text_html" ? b.html : this.text(k);
		},
		img(k) {
			const b = get(k);
			if (b._type !== "bild") throw new Error(`${seite}-${k}: kein Bild (${b._type})`);
			return b.bild;
		},
		seo: { titel: q.seo_titel, beschreibung: q.seo_beschreibung },
	};
}

/** SEO-Werte der alten Seite (Frontmatter "const seo = {…}") */
function alteSeo(datei) {
	const src = readFileSync(datei, "utf8");
	const m = src.match(/const seo = (\{[\s\S]*?\n\});/);
	return m ? JSON.parse(m[1]) : {};
}

function finish(blocks, p) {
	return blocks.filter(Boolean).map((b) => {
		const out = { _version: 1, _key: key(p) };
		for (const [k, v] of Object.entries(b)) {
			if (v === undefined || v === null || v === "") continue;
			if (Array.isArray(v) && v.length && typeof v[0] === "object" && v[0]._type !== "block") {
				out[k] = v.map((it) => ({ _key: key(p), ...it }));
			} else out[k] = v;
		}
		return out;
	});
}

const nur = args.nur ? new Set(args.nur.split(",")) : null;
const content = { pages: [], leistungen: [] };
for (const s of seiten) {
	if (nur && !nur.has(s.slug)) continue;
	const T = accessor(s.quelle);
	const seo = alteSeo(s.datei);
	const abschnitte = finish(s.abschnitte(T), s.slug);
	const data = {
		title: s.title,
		abschnitte,
		seo_titel: T.seo.titel || seo.title,
		seo_beschreibung: T.seo.beschreibung || seo.description || undefined,
		dunkel: s.dunkel || undefined,
		weiter_navigation: s.weiter_navigation ?? true,
		trennlinie: s.trennlinie ?? true,
		wf_page: s.wf_page,
		seo_extra: seo.jsonLd ? { jsonLd: seo.jsonLd } : undefined,
	};
	for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];
	content[s.collection].push({ id: `${s.collection}-${s.slug}`, slug: s.slug, status: "published", data });
	console.log(`  ${s.collection}/${s.slug}: ${abschnitte.length} Abschnitte`);
}

const seed = { $schema: "https://emdashcms.com/seed.schema.json", version: "1", blockTypes, collections, content };
writeFileSync(args.out, JSON.stringify(seed, null, 1) + "\n");
console.log(`Geschrieben: ${args.out}`);
