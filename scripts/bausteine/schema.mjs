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
		sel("abstand", "Abstand", ["standard", "kompakt", "mit Abstand unten"]),
		sel("textbreite", "Breite der Einleitung", ["normal", "schmal"]),
		...button,
	]),
	block("b_seitenkopf", "Seitenkopf + Text", "Überschrift mit Einleitung oder langem Fließtext, optional ein Button", "article", "Seitenanfang", [
		titel,
		F("text", "Text", "portableText"),
		sel("darstellung", "Darstellung des Textes", ["einleitung", "fließtext"]),
		...button,
	]),
	block("b_bild", "Bild", "Großes Bild über die Breite, zentriert oder schmal", "image", "Medien", [
		F("bild", "Bild", "image"),
		sel("format", "Format", ["breit", "zentriert", "schmal", "rechts", "groß"]),
		sel("abstand", "Abstand oben/unten", ["normal", "keiner", "klein", "mittel", "groß", "rundum klein", "rundum sehr klein", "oben klein, unten groß"]),
		sel("uebergang", "Übergang zur farbigen Fläche (hellblau, auf dunklen Seiten schwarz)", ["keiner", "nach unten", "nach unten (kurz)", "nach oben"]),
	]),
	block("b_bildpaar", "Bildpaar", "Kleines Bild vorne, großes Bild versetzt dahinter", "images", "Medien", [
		F("bild_klein", "Kleines Bild (vorne)", "image"),
		F("bild_gross", "Großes Bild (hinten)", "image"),
	]),
	block("b_leistungsliste", "Punkte-Liste nummeriert", "Überschrift, Einleitung und nummerierte Punkte. Ohne Bild auf hellblauem Grund, mit Bild steht es neben der Überschrift.", "list-numbers", "Inhalt", [
		kicker,
		titel,
		text,
		textbreite,
		F("bild", "Bild neben der Überschrift (optional)", "image"),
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
		F("text", "Text (nur Darstellung „seitenanfang“ und „startseite“)", "portableText"),
		sel("darstellung", "Darstellung", ["abschnitt", "seitenanfang", "startseite"]),
		sel("abstand", "Abstand", ["groß", "normal"]),
		sel("auswahl", "Welche Projekte", ["alle", "startseite", "beratung-strategie", "ux-engineering", "softwareentwicklung-cloud", "data-intelligence-ki"]),
		...button,
	]),
	block("b_statement", "Statement / CTA", "Großes Bild mit verlinkter Aussage und Button", "megaphone", "Inhalt", [
		F("bild", "Bild", "image"),
		F("titel", "Aussage", "text"),
		...button,
		sel("position", "Position der Aussage", ["rechts", "links"]),
		F("person1_name", "Ansprechpartner 1: Name (optional, zeigt eine Karte)", "string"),
		F("person1_rolle", "Ansprechpartner 1: Rolle", "string"),
		F("person2_name", "Ansprechpartner 2: Name", "string"),
		F("person2_rolle", "Ansprechpartner 2: Rolle", "string"),
		wfIds,
	]),
	block("b_leistung_teaser", "Leistungs-Teaser", "Text mit Schlagworten und Button neben einem Bild", "rows", "Inhalt", [
		kicker,
		titel,
		F("text", "Text", "portableText"),
		F("schlagworte", "Schlagworte (eins pro Zeile)", "text"),
		...button,
		F("bild", "Bild", "image"),
		sel("bildseite", "Bild auf der Seite", ["rechts", "links"]),
		sel("bildlage", "Lage des Bildes", ["normal", "nach oben versetzt", "nach unten versetzt"]),
		F("hintergrund", "Hellblauer Hintergrund", "boolean"),
		F("karte_titel", "Hinweiskarte: Text (optional)", "text"),
		F("karte_button", "Hinweiskarte: Button-Text", "string"),
		F("karte_link", "Hinweiskarte: Link", "string"),
	]),
	block("b_ux_ringe", "Zwei Kreise", "Grafik aus zwei überlappenden Ringen mit je einer Liste darunter", "intersect", "Inhalt", [
		kicker,
		titel,
		text,
		F("mitte", "Text in der Mitte", "text"),
		F("ring1_titel", "Linker Ring: Titel", "text"),
		F("ring1_text", "Linker Ring: Text", "text"),
		F("ring2_titel", "Rechter Ring: Titel", "text"),
		F("ring2_text", "Rechter Ring: Text", "text"),
		F("liste1_titel", "Linke Liste: Überschrift", "text"),
		F("liste1", "Linke Liste: Punkte (einer pro Zeile)", "text"),
		F("liste2_titel", "Rechte Liste: Überschrift", "text"),
		F("liste2", "Rechte Liste: Punkte (einer pro Zeile)", "text"),
	]),
	block("b_schritte_animiert", "So arbeiten wir", "Schritte mit Animation links und Text rechts", "steps", "Inhalt", [
		kicker,
		titel,
		rep("schritte", "Schritte", [
			F("titel", "Titel", "text"),
			F("text", "Text", "text"),
			F("animation", "Animation", "select", { options: ["Analyse", "Konzept", "Umsetzung", "Betrieb"] }),
		]),
		wfIds,
	]),
	block("b_ki_buehne", "KI-Bühne", "Seitenanfang mit Partikel-Animation auf dunklem Grund, darunter Einleitung und Sprung-Button", "sparkle", "Seitenanfang", [
		kicker,
		F("titel", "Hauptüberschrift", "text"),
		F("text", "Einleitung", "text"),
		F("button_text", "Button: Text", "string"),
		F("button_link", "Button: Ziel (z. B. #Leistung-Anker)", "string"),
	]),
	block("b_daten_schritte", "Text mit Bild und Daten-Schritten", "Bild und Text, darunter Schritte mit Daten-Animation (dunkle Seiten)", "chart-line-up", "Inhalt", [
		F("bild", "Bild", "image"),
		kicker,
		titel,
		F("text", "Text", "text"),
		rep("schritte", "Schritte (Animation 1–4 in dieser Reihenfolge)", [F("titel", "Titel", "text"), F("text", "Text", "text")]),
		wfIds,
	]),
	block("b_logo_kacheln", "Logo-Kacheln", "Überschrift auf schwarzem Grund, Logos als Kacheln in Gruppen (dunkle Seiten)", "squares-four", "Inhalt", [
		kicker,
		titel,
		F("text", "Text (optional)", "text"),
		rep("logos", "Logos", [
			F("gruppe", "Gruppe (Überschrift)", "string"),
			F("logo", "Logo", "image"),
			F("groesse", "Größe", "select", { options: ["normal", "mittel", "groß"] }),
		]),
		sel("abstand", "Abstand unten", ["normal", "groß"]),
	]),
	block("b_loesungen", "Lösungsgruppe", "Überschrift mit Text, darunter Lösungen mit Bild, Text und Link", "lightbulb", "Inhalt", [
		titel,
		F("text", "Text", "text"),
		rep("eintraege", "Lösungen", [
			F("bild", "Bild", "image"),
			F("kicker", "Kicker", "string"),
			F("titel", "Titel", "text"),
			F("text", "Text", "text"),
			F("button_text", "Link: Text", "string"),
			F("link", "Link: Ziel", "string"),
		]),
	]),
	block("b_team_buehne", "Team-Bühne", "Bilder-Slider aus der Collection „Team-Slider“ mit Hauptüberschrift, darunter Einleitung und Button", "slideshow", "Seitenanfang", [
		F("titel", "Hauptüberschrift", "text"),
		F("text", "Einleitung", "text"),
		...button,
	]),
	block("b_zahlen", "Über uns mit Zahlen", "Überschrift, Text und Kennzahlen links, Bild rechts", "chart-bar", "Inhalt", [
		kicker,
		titel,
		F("text", "Text", "text"),
		rep("zahlen", "Kennzahlen", [F("zahl", "Zahl", "string"), F("zusatz", "Zusatz (z. B. +)", "string"), F("text", "Beschriftung", "text")]),
		F("bild", "Bild", "image"),
	]),
	block("b_abschnittskopf", "Abschnittskopf", "Kicker und Überschrift, Text rechts darunter, auf hellblauem Grund", "text-h", "Inhalt", [
		kicker,
		titel,
		F("text", "Text", "text"),
	]),
	block("b_text_bild", "Text und Bild", "Überschrift und Text neben einem Bild", "layout", "Inhalt", [
		titel,
		F("text", "Text", "text"),
		F("bild", "Bild", "image"),
		sel("bildseite", "Bild auf der Seite", ["rechts", "links", "links außen", "rechts außen"]),
		sel("bildformat", "Bildformat (nur „rechts“ und „links“)", ["quer", "quer breit"]),
		sel("abstand", "Abstand oben/unten", ["keiner", "normal", "klein", "klein (Team)", "klein, unten groß", "unten groß"]),
		sel("einzug", "Einzug des Textes", ["schmal", "breit", "keiner"]),
		sel("hintergrund", "Hellblaue Fläche dahinter", ["keine", "voll", "90 %"]),
	]),
	block("b_bilder_versetzt", "Zwei Bilder versetzt", "Hohes Bild links, zweites Bild rechts höher", "images-square", "Medien", [
		F("bild_links", "Bild links", "image"),
		F("bild_rechts", "Bild rechts", "image"),
		F("hintergrund", "Hellblaue Fläche dahinter", "boolean", { defaultValue: true }),
	]),
	block("b_text_zweispaltig", "Text zweispaltig", "Überschrift und zwei Textspalten auf farbigem Grund", "columns", "Inhalt", [
		titel,
		F("text_links", "Text links", "text"),
		F("text_rechts", "Text rechts", "text"),
		sel("farbe", "Hintergrund", ["koralle", "hellblau"]),
	]),
	block("b_schritte_scroll", "Schritte beim Scrollen", "Animation bleibt links stehen, die Schritte laufen rechts vorbei (Animationen 1–3)", "arrows-down-up", "Inhalt", [
		titel,
		rep("schritte", "Schritte", [F("titel", "Titel", "text"), F("text", "Text", "text")]),
		wfIds,
	]),
	block("b_zitat_bild", "Zitat auf Bild", "Großes Bild mit farbiger Karte, Zitat und Name", "quotes", "Inhalt", [
		F("bild", "Bild", "image"),
		F("zitat", "Zitat", "text"),
		F("name", "Name", "string"),
		F("rolle", "Rolle", "string"),
	]),
	block("b_benefits", "Benefits", "Überschrift und Liste aus der Collection „Benefits“", "gift", "Automatisch", [titel]),
	block("b_stellen", "Offene Stellen", "Überschrift, Text und Liste aus der Collection „Stellen“. Sprungziel: #open-jobs", "briefcase", "Automatisch", [
		kicker,
		titel,
		F("text", "Text", "text"),
	]),
	block("b_punkte_raster", "Punkte im Raster", "Überschrift und nummerierte Punkte in zwei Spalten, auf hellblauem Grund", "dots-nine", "Inhalt", [
		titel,
		rep("punkte", "Punkte", [F("text", "Text", "text")]),
	]),
	block("b_start_buehne", "Start-Bühne", "Große Überschrift mit interaktiver Partikel-Animation (Startseite)", "sparkle", "Seitenanfang", [
		F("titel", "Hauptüberschrift", "text"),
		F("text", "Text rechts", "text"),
		F("cursor_text", "Hinweis am Mauszeiger", "string"),
	]),
	block("b_showreel", "Showreel", "Video-Schleife über die Breite, Klick öffnet das Video im Overlay", "film-strip", "Medien", [
		F("video", "Video-Schleife (MP4-Adresse)", "string"),
		F("vimeo", "Vimeo-Player-Adresse", "string"),
	]),
	block("b_einleitung", "Einleitung", "Großer Text mit Button, eingerückt", "text-align-left", "Inhalt", [
		F("text", "Text", "text"),
		...button,
	]),
	block("b_ki_teaser", "KI-Teaser", "Bild mit Partikel-Animation, darauf Kicker, Überschrift und Button", "cpu", "Inhalt", [
		F("bild", "Bild", "image"),
		kicker,
		titel,
		...button,
		F("button_text_mobil", "Button: Text auf dem Smartphone (optional)", "string"),
	]),
	block("b_leistungen_akkordeon", "Leistungen als Akkordeon", "Text und Bildbühne links, aufklappbare Punkte mit Bild und Text rechts", "list-plus", "Inhalt", [
		kicker,
		titel,
		F("text", "Text", "text"),
		rep("eintraege", "Punkte", [F("titel", "Titel", "string"), F("bild", "Bild", "image"), F("text", "Text", "text")]),
	]),
	block("b_ueber_uns", "Über uns mit Collage", "Kennzahlen mit Bild, darunter Bildcollage mit zwei verlinkten Karten (Startseite)", "users-three", "Inhalt", [
		kicker,
		titel,
		F("text", "Text", "text"),
		rep("zahlen", "Kennzahlen", [F("zahl", "Zahl", "string"), F("zusatz", "Zusatz (z. B. +)", "string"), F("text", "Beschriftung", "text")]),
		F("bild", "Bild neben den Kennzahlen", "image"),
		F("bild_links", "Collage: Bild links", "image"),
		F("bild_rechts", "Collage: Bild rechts", "image"),
		F("karte1_titel", "Karte 1: Titel", "string"),
		F("karte1_text", "Karte 1: Text", "text"),
		F("karte1_button", "Karte 1: Button-Text", "string"),
		F("karte1_link", "Karte 1: Link", "string"),
		F("bild_breit", "Breites Bild", "image"),
		F("karte2_titel", "Karte 2: Titel", "string"),
		F("karte2_button", "Karte 2: Button-Text", "string"),
		F("karte2_link", "Karte 2: Link", "string"),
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
