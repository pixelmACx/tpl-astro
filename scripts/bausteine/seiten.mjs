/**
 * Zuordnung der heutigen Seiteninhalte zu Bausteinen (für migrate.mjs).
 *
 * Pro Seite: Ziel-Collection und Slug, Quelle (Schlüssel in der Collection "seiten"),
 * alte Astro-Datei (für SEO-Werte) und die Abschnitte. T.text(n)/T.pt(n)/T.img(n)
 * lesen das Feld "<quelle>-<n>".
 */

const range = (a, b, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);

/** Nummerierte Punkte: Startfeld der Nummer, je 3 Felder (Nummer, Titel, Text) */
const punkte = (T, start, n) => range(0, n - 1).map((i) => ({ titel: T.text(start + i * 3 + 1), text: T.text(start + i * 3 + 2) }));

export const seiten = [
	// ------------------------------------------------------------ einfache Seiten
	{
		collection: "pages", slug: "impressum", quelle: "impressum", datei: "src/pages/impressum.astro",
		title: "Impressum", wf_page: "64b6f43b7d860df2917ff7cf",
		abschnitte: (T) => [{ _type: "b_seitenkopf", titel: T.text(1), text: T.pt(2), darstellung: "einleitung" }],
	},
	{
		collection: "pages", slug: "datenschutz", quelle: "datenschutz", datei: "src/pages/datenschutz.astro",
		title: "Datenschutz", wf_page: "64b6f43b7d860df2917ff789",
		abschnitte: (T) => [{ _type: "b_seitenkopf", titel: T.text(1), text: T.pt(2), darstellung: "fließtext" }],
	},
	{
		collection: "pages", slug: "bestatigung", quelle: "bestaetigung", datei: "src/pages/bestatigung.astro",
		title: "Bestätigung", wf_page: "64b9a1b59f2e1fc4b109a71e", weiter_navigation: false,
		abschnitte: (T) => [{ _type: "b_seitenkopf", titel: T.text(1), text: T.pt(2), darstellung: "einleitung", button_text: T.text(3), button_link: "/karriere" }],
	},
	{
		collection: "pages", slug: "kontakt", quelle: "kontakt", datei: "src/pages/kontakt.astro",
		title: "Kontakt", wf_page: "64b6f43b7d860df2917ff7d1",
		abschnitte: (T) => {
			const [email, telefon] = T.text(5).split("\n").map((s) => s.trim());
			return [
				{ _type: "b_buehne", kicker: T.text(1), titel: T.text(2), text: T.pt(3) },
				{ _type: "b_kontakt", text: T.pt(4), email, telefon, karte_titel: T.text(6), karte_text: T.text(7), karte_link: "https://www.core-oldenburg.de" },
				{ _type: "b_bild", bild: T.img(8), format: "schmal", abstand: "rundum klein", uebergang: "keiner" },
			];
		},
	},

	// ------------------------------------------------------------ Leistungen
	{
		collection: "leistungen", slug: "beratung-strategie", quelle: "leistungen-beratung-strategie", datei: "src/pages/leistungen/beratung-strategie.astro",
		title: "Beratung & Strategie", wf_page: "650c00a7d7e78e49ce8916c4",
		abschnitte: (T) => [
			{ _type: "b_buehne", kicker: T.text(1), titel: T.text(2), text: T.pt(3) },
			{ _type: "b_bild", bild: T.img(4), format: "breit", abstand: "groß", uebergang: "nach unten" },
			{ _type: "b_leistungsliste", kicker: T.text(5), titel: T.text(6), text: T.pt(7), textbreite: "breit", punkte: punkte(T, 8, 4) },
			{ _type: "b_bild", bild: T.img(20), format: "zentriert", abstand: "normal", uebergang: "nach oben" },
			{ _type: "b_projekte", kicker: T.text(21), titel: T.text(22), auswahl: "beratung-strategie", button_text: T.text(23), button_link: "/projekte" },
			{ _type: "b_statement", bild: T.img(24), titel: T.text(25), button_text: T.text(26), button_link: "/kontakt", position: "links", wf_ids: "12611b82-b6e5-3000-0fe2-b704be152dda" },
			{ _type: "b_kundenlogos" },
		],
	},
	{
		collection: "leistungen", slug: "softwareentwicklung", quelle: "leistungen-softwareentwicklung", datei: "src/pages/leistungen/softwareentwicklung.astro",
		title: "Softwareentwicklung & Cloud", wf_page: "6512c0ca247b7737d8e04481",
		abschnitte: (T) => [
			{ _type: "b_buehne", kicker: T.text(1), titel: T.text(2), text: T.pt(3) },
			{ _type: "b_bild", bild: T.img(4), format: "breit", abstand: "klein", uebergang: "nach unten" },
			{ _type: "b_leistungsliste", kicker: T.text(5), titel: T.text(6), text: T.pt(7), textbreite: "schmal", punkte: punkte(T, 8, 4) },
			{ _type: "b_bildpaar", bild_klein: T.img(20), bild_gross: T.img(21) },
			{
				_type: "b_prozess", kicker: T.text(22), titel: T.text(23), text: T.pt(24), textbreite: "mittel",
				schritte: range(25, 37, 2).map((n) => ({ titel: T.text(n), text: T.text(n + 1) })),
				wf_ids: "398a592c-59af-1398-6644-41f1369f9ad3",
			},
			{ _type: "b_bild", bild: T.img(39), format: "zentriert", abstand: "mittel", uebergang: "nach unten" },
			{
				_type: "b_logos", kicker: T.text(40), titel: T.text(41),
				logos: [
					...[43, 44, 45, 46].map((n) => ({ gruppe: T.text(42), logo: T.img(n) })),
					...[48, 49, 50, 51].map((n) => ({ gruppe: T.text(47), logo: T.img(n) })),
					...[53, 54, 55].map((n) => ({ gruppe: T.text(52), logo: T.img(n) })),
					...[57, 58, 59, 60].map((n) => ({ gruppe: T.text(56), logo: T.img(n), gross: n === 59 || undefined })),
				],
			},
			{ _type: "b_projekte", kicker: T.text(61), titel: T.text(62), auswahl: "softwareentwicklung-cloud", button_text: T.text(63), button_link: "/projekte" },
			{ _type: "b_statement", bild: T.img(64), titel: T.text(65), button_text: T.text(66), button_link: "/kontakt", position: "rechts", wf_ids: "fa76f160-d805-c071-e2ce-9cf640793362" },
			{ _type: "b_kundenlogos" },
		],
	},
];
