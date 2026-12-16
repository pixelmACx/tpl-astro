/**
 * Schema der Bausteinseiten: Bausteintypen (blockTypes) und die Collections
 * "pages" (Seiten, /{slug}) und "leistungen" (Leistungen, /leistungen/{slug}).
 *
 * Jeder Bausteintyp hat eine Komponente in src/components/blocks/ (siehe Abschnitte.astro).
 * Felder mit "Technisch:" im Label braucht nur die Darstellung (z. B. Webflow-Animationen).
 */

const F = (slug, label, type, extra = {}) => ({ slug, label, type, ...extra });
const sel = (slug, label, options) => F(slug, label, "select", { validation: { options } });
const rep = (slug, label, subFields) => F(slug, label, "repeater", { validation: { subFields } });

const kicker = F("kicker", "Kicker (kleine Zeile über der Überschrift)", "text");
const titel = F("titel", "Überschrift", "text");
const text = F("text", "Text", "portableText");
const textbreite = sel("textbreite", "Breite des Textes", ["schmal", "mittel", "breit"]);
const button = [F("button_text", "Button: Text", "string"), F("button_link", "Button: Link", "string")];
const wfIds = F("wf_ids", "Technisch: Animations-IDs (nicht ändern)", "string");

const block = (slug, label, description, icon, category, fields) => ({
	slug,
	label,
	description,
	icon,
	category,
	currentVersion: 1,
	versions: [{ version: 1, fields }],
});

export const blockTypes = [
	block("b_buehne", "Bühne", "Seitenanfang mit Kicker, Hauptüberschrift und Einleitung", "flag-banner", "Seitenanfang", [
		kicker,
		F("titel", "Hauptüberschrift", "text"),
		text,
	]),
	block("b_seitenkopf", "Seitenkopf + Text", "Überschrift mit Einleitung oder langem Fließtext, optional ein Button", "article", "Seitenanfang", [
		titel,
		F("text", "Text", "portableText"),
		sel("darstellung", "Darstellung des Textes", ["einleitung", "fließtext"]),
		...button,
	]),
	block("b_bild", "Bild", "Großes Bild über die Breite, zentriert oder schmal", "image", "Medien", [
		F("bild", "Bild", "image"),
		sel("format", "Format", ["breit", "zentriert", "schmal"]),
		sel("abstand", "Abstand oben/unten", ["normal", "keiner", "klein", "mittel", "groß", "rundum klein"]),
		sel("uebergang", "Übergang zur hellblauen Fläche", ["keiner", "nach unten", "nach oben"]),
	]),
	block("b_bildpaar", "Bildpaar", "Kleines Bild vorne, großes Bild versetzt dahinter", "images", "Medien", [
		F("bild_klein", "Kleines Bild (vorne)", "image"),
		F("bild_gross", "Großes Bild (hinten)", "image"),
	]),
	block("b_leistungsliste", "Punkte-Liste nummeriert", "Überschrift, Einleitung und nummerierte Punkte auf hellblauem Grund", "list-numbers", "Inhalt", [
		kicker,
		titel,
		text,
		textbreite,
		rep("punkte", "Punkte", [F("titel", "Titel", "text"), F("text", "Text", "text")]),
	]),
	block("b_prozess", "Prozess-Schritte", "Zeitleiste, Schritte abwechselnd links und rechts", "path", "Inhalt", [
		kicker,
		titel,
		text,
		textbreite,
		rep("schritte", "Schritte", [F("titel", "Titel", "text"), F("text", "Text", "text")]),
		wfIds,
	]),
	block("b_logos", "Logo-Wand", "Logos in Gruppen, z. B. Technologien. Logos mit gleicher Gruppe stehen zusammen.", "squares-four", "Inhalt", [
		kicker,
		titel,
		rep("logos", "Logos", [
			F("gruppe", "Gruppe (Überschrift)", "string"),
			F("logo", "Logo", "image"),
			F("gross", "Größer darstellen", "boolean"),
		]),
	]),
	block("b_projekte", "Projekte-Raster", "Referenzen aus der Collection „Referenzen“, optional nach Leistung gefiltert", "grid-four", "Automatisch", [
		kicker,
		titel,
		sel("auswahl", "Welche Projekte", ["alle", "startseite", "beratung-strategie", "ux-engineering", "softwareentwicklung-cloud", "data-intelligence-ki"]),
		...button,
	]),
	block("b_statement", "Statement / CTA", "Großes Bild mit verlinkter Aussage und Button", "megaphone", "Inhalt", [
		F("bild", "Bild", "image"),
		F("titel", "Aussage", "text"),
		...button,
		sel("position", "Position der Aussage", ["rechts", "links"]),
		wfIds,
	]),
	block("b_kundenlogos", "Kundenlogos", "Logo-Wand aus der Collection „Kundenlogos“", "buildings", "Automatisch", [
		F("hinweis", "Hinweis (wird nicht angezeigt)", "string"),
	]),
	block("b_kontakt", "Kontaktformular", "Text, Kontaktdaten, Formular und Karte zum Standort", "envelope", "Inhalt", [
		text,
		F("email", "E-Mail", "string"),
		F("telefon", "Telefon", "string"),
		F("karte_titel", "Karte: Überschrift", "text"),
		F("karte_text", "Karte: Text", "text"),
		F("karte_link", "Karte: Link", "string"),
	]),
];

const seitenFelder = (allowedTypes) => [
	F("title", "Titel", "string", { required: true }),
	F("abschnitte", "Abschnitte", "blocks", { validation: { allowedTypes, maxItems: 60 } }),
	F("seo_titel", "SEO-Titel", "string"),
	F("seo_beschreibung", "SEO-Beschreibung", "text"),
	F("og_bild", "Vorschaubild für Social Media (URL)", "string"),
	F("dunkel", "Dunkle Seite (schwarzer Hintergrund)", "boolean"),
	F("weiter_navigation", "„Weiter zu …“ am Seitenende zeigen", "boolean", { defaultValue: true }),
	F("trennlinie", "Trennlinie unter „Weiter zu …“", "boolean", { defaultValue: true }),
	F("wf_page", "Technisch: Webflow-Seiten-ID (Animationen)", "string"),
	F("seo_extra", "Technisch: weitere Meta-Angaben (JSON)", "json"),
];

const ALLE = blockTypes.map((b) => b.slug);

export const collections = [
	{
		slug: "pages",
		label: "Seiten",
		labelSingular: "Seite",
		description: "Seiten aus Bausteinen. Adresse: /{slug}, die Startseite hat den Slug „startseite“.",
		urlPattern: "/{slug}",
		supports: ["drafts", "revisions", "preview", "search"],
		fields: seitenFelder(ALLE),
	},
	{
		slug: "leistungen",
		label: "Leistungen",
		labelSingular: "Leistung",
		description: "Leistungsseiten aus Bausteinen. Adresse: /leistungen/{slug}",
		urlPattern: "/leistungen/{slug}",
		supports: ["drafts", "revisions", "preview", "search"],
		fields: seitenFelder(ALLE),
	},
];
