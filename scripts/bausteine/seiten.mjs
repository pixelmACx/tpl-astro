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
	// ------------------------------------------------------------ weitere Seiten
	{
		collection: "pages", slug: "projekte", quelle: "projekte", datei: "src/pages/projekte.astro",
		title: "Projekte", wf_page: "64b6f43b7d860df2917ff7d3",
		abschnitte: (T) => [
			{ _type: "b_projekte", darstellung: "seitenanfang", titel: T.text(1), text: T.pt(2), auswahl: "alle" },
			{ _type: "b_kundenlogos" },
		],
	},
	{
		collection: "pages", slug: "leistungen", quelle: "leistungen", datei: "src/pages/leistungen.astro",
		title: "Leistungen", wf_page: "64b6f43b7d860df2917ff7d2",
		abschnitte: (T) => {
			const labels = (a, b) => range(a, b).map((n) => T.text(n)).join("\n");
			return [
				{ _type: "b_buehne", kicker: T.text(1), titel: T.text(2), text: T.pt(3), abstand: "mit Abstand unten" },
				{ _type: "b_leistung_teaser", kicker: T.text(4), titel: T.text(5), text: T.pt(6), schlagworte: labels(7, 10), button_text: T.text(11), button_link: "/leistungen/beratung-strategie", bild: T.img(12), bildseite: "rechts", bildlage: "nach oben versetzt", hintergrund: true },
				{ _type: "b_leistung_teaser", kicker: T.text(14), titel: T.text(15), text: T.pt(16), schlagworte: labels(17, 22), button_text: T.text(23), button_link: "/leistungen/ux-engineering", bild: T.img(13), bildseite: "links", bildlage: "normal" },
				{ _type: "b_leistung_teaser", kicker: T.text(24), titel: T.text(25), text: T.pt(26), schlagworte: labels(27, 39), button_text: T.text(40), button_link: "/leistungen/softwareentwicklung", bild: T.img(41), bildseite: "rechts", bildlage: "normal" },
				{ _type: "b_leistung_teaser", kicker: T.text(43), titel: T.text(44), text: T.pt(45), karte_titel: T.text(46), karte_button: T.text(47), karte_link: "/leistungen/data-intelligence-ki", schlagworte: labels(48, 52), button_text: T.text(53), button_link: "/leistungen/data-intelligence-ki", bild: T.img(42), bildseite: "links", bildlage: "nach unten versetzt", hintergrund: true },
				{ _type: "b_leistung_teaser", kicker: T.text(54), titel: T.text(55), text: T.pt(56), schlagworte: labels(57, 59), bild: T.img(60), bildseite: "rechts", bildlage: "normal" },
				{
					_type: "b_schritte_animiert", kicker: T.text(61), titel: T.text(62),
					schritte: [63, 65, 67, 69].map((n, i) => ({ titel: T.text(n), text: T.text(n + 1), animation: ["Analyse", "Konzept", "Umsetzung", "Betrieb"][i] })),
					wf_ids: "a99b6d60-6f01-4753-ddd6-ce19b04113ba, f225363b-61a3-d839-e63d-bf5a15a4b6c5, 46189a09-ca86-5441-5ded-b1148300d8a0, eff57ae1-1490-e81b-32f0-effff86d1c80",
				},
				{ _type: "b_kundenlogos" },
			];
		},
	},
	{
		collection: "leistungen", slug: "ux-engineering", quelle: "leistungen-ux-engineering", datei: "src/pages/leistungen/ux-engineering.astro",
		title: "UX Engineering", wf_page: "650d79c7a99cf98717846bf1",
		abschnitte: (T) => [
			{ _type: "b_buehne", kicker: T.text(1), titel: T.text(2), text: T.pt(3), abstand: "kompakt" },
			{ _type: "b_bild", bild: T.img(4), format: "breit", abstand: "normal", uebergang: "keiner" },
			{
				_type: "b_ux_ringe", kicker: T.text(5), titel: T.text(6), text: T.pt(7), mitte: T.text(8),
				ring1_titel: T.text(9), ring1_text: T.text(10), ring2_titel: T.text(11), ring2_text: T.text(12),
				liste1_titel: T.text(13), liste1: range(14, 19).map((n) => T.text(n)).join("\n"),
				liste2_titel: T.text(20), liste2: range(21, 26).map((n) => T.text(n)).join("\n"),
			},
			{ _type: "b_leistungsliste", bild: T.img(27), kicker: T.text(28), titel: T.text(29), text: T.pt(30), punkte: punkte(T, 31, 4) },
			{ _type: "b_bild", bild: T.img(43), format: "zentriert", abstand: "normal", uebergang: "keiner" },
			{ _type: "b_projekte", kicker: T.text(44), titel: T.text(45), auswahl: "ux-engineering", abstand: "normal", button_text: T.text(46), button_link: "/projekte" },
			{ _type: "b_statement", bild: T.img(47), titel: T.text(48), button_text: T.text(49), button_link: "/kontakt", position: "rechts", wf_ids: "23a99943-0a5f-3fd0-1e14-2133e6896a32" },
			{ _type: "b_kundenlogos" },
		],
	},
	{
		collection: "leistungen", slug: "data-intelligence-ki", quelle: "leistungen-data-intelligence-ki", datei: "src/pages/leistungen/data-intelligence-ki.astro",
		title: "Data Intelligence & KI", wf_page: "64b6f43b7d860df2917ff788", dunkel: true,
		// Abschnitt 21–24 (Text mit Bild) ist in Webflow ausgeblendet und wird nicht übernommen
		abschnitte: (T) => {
			const logos = (gruppen) => gruppen.flatMap(([g, nrs, gr = {}]) => nrs.map((n) => ({ gruppe: T.text(g), logo: T.img(n), groesse: gr[n] })));
			return [
				{ _type: "b_ki_buehne", kicker: T.text(1), titel: T.text(2), text: T.text(3), button_text: T.text(4), button_link: "#Leistung-Anker" },
				{ _type: "b_bild", bild: T.img(5), format: "rechts", abstand: "rundum sehr klein", uebergang: "nach unten" },
				{ _type: "b_leistungsliste", kicker: T.text(6), titel: T.text(7), text: T.pt(8), textbreite: "breit", punkte: punkte(T, 9, 4) },
				{
					_type: "b_daten_schritte", bild: T.img(25), kicker: T.text(26), titel: T.text(27), text: T.text(28),
					schritte: range(29, 35, 2).map((n) => ({ titel: T.text(n), text: T.text(n + 1) })),
					wf_ids: "5d60fe5d-7545-deff-9f8e-627025d35fec, 6c03409a-fbdd-bd3d-b4fd-8c0de04a5088, 7a7cef3f-f21f-d72b-8604-e487a0b16706, 59ed0be6-4490-2c19-b085-80bc92337e64",
				},
				{ _type: "b_bild", bild: T.img(37), format: "groß", abstand: "normal", uebergang: "nach unten (kurz)" },
				{ _type: "b_logo_kacheln", kicker: T.text(38), titel: T.text(39), logos: logos([[40, [41, 42]], [43, [44, 45]], [46, [47, 48, 49, 50]], [51, [52, 53, 54, 55]], [56, [57, 58]]]) },
				{ _type: "b_logo_kacheln", titel: T.text(59), text: T.text(60), logos: logos([[61, [62, 63], { 62: "groß", 63: "mittel" }]]), abstand: "groß" },
				{ _type: "b_projekte", kicker: T.text(64), titel: T.text(65), auswahl: "data-intelligence-ki" },
				{
					_type: "b_statement", bild: T.img(66), titel: T.text(67), person1_name: T.text(68), person1_rolle: T.text(69), person2_name: T.text(70), person2_rolle: T.text(71),
					button_text: T.text(72), button_link: "/kontakt", wf_ids: "c64cda49-10fa-e565-ec08-26c6c2201049",
				},
			];
		},
	},
	{
		collection: "pages", slug: "loesungen", quelle: "loesungen", datei: "src/pages/loesungen.astro",
		title: "Lösungen", wf_page: "6a159ab6c6ea457ac147ba84",
		abschnitte: (T) => {
			const gruppe = (kopf, eintraege) => ({
				_type: "b_loesungen", titel: T.text(kopf), text: T.text(kopf + 1),
				eintraege: eintraege.map(([n, link]) => ({ bild: T.img(n), kicker: T.text(n + 1), titel: T.text(n + 2), text: T.text(n + 3), button_text: T.text(n + 4), link: `/loesungen/${link}` })),
			});
			return [
				{ _type: "b_buehne", kicker: T.text(1), titel: T.text(2), text: T.pt(3) },
				gruppe(4, [[6, "predictive-maintenance"], [11, "data-lakehouse"], [16, "custom-llm"]]),
				gruppe(21, [[23, "barrierefreiheit"], [28, "rapid-prototyping"], [33, "designsysteme"]]),
				gruppe(38, [[40, "service-vertriebsplattformen"], [45, "vertriebs-praesentationsloesung"], [50, "servicedesk-und-support-management"]]),
			];
		},
	},
	{
		collection: "pages", slug: "team", quelle: "team", datei: "src/pages/team.astro",
		title: "Team", wf_page: "64b6f43b7d860df2917ff7d5",
		abschnitte: (T) => [
			{ _type: "b_team_buehne", titel: T.text(1), text: T.text(2), button_text: T.text(3), button_link: "/karriere" },
			{
				_type: "b_zahlen", kicker: T.text(4), titel: T.text(5), text: T.text(6), bild: T.img(15),
				zahlen: [{ zahl: T.text(7), text: T.text(8) }, { zahl: T.text(9), zusatz: T.text(10), text: T.text(11) }, { zahl: T.text(12), zusatz: T.text(13), text: T.text(14) }],
			},
			{ _type: "b_bilder_versetzt", bild_links: T.img(16), bild_rechts: T.img(17), hintergrund: true },
			{ _type: "b_text_bild", titel: T.text(19), text: T.text(20), bild: T.img(18), bildseite: "links", bildformat: "quer", abstand: "keiner", hintergrund: "keine" },
			{ _type: "b_bild", bild: T.img(21), format: "breit", abstand: "oben klein, unten groß", uebergang: "keiner" },
			{ _type: "b_abschnittskopf", kicker: T.text(22), titel: T.text(23), text: T.text(24) },
			{ _type: "b_text_bild", titel: T.text(26), text: T.text(27), bild: T.img(25), bildseite: "links außen", abstand: "keiner", hintergrund: "voll" },
			{ _type: "b_text_bild", titel: T.text(28), text: T.text(29), bild: T.img(30), bildseite: "rechts", bildformat: "quer", abstand: "normal", hintergrund: "90 %" },
			{ _type: "b_text_bild", titel: T.text(32), text: T.text(33), bild: T.img(31), bildseite: "links außen", abstand: "klein (Team)", hintergrund: "keine" },
			{ _type: "b_text_bild", titel: T.text(34), text: T.text(35), bild: T.img(36), bildseite: "rechts", bildformat: "quer breit", abstand: "klein", hintergrund: "keine" },
			{ _type: "b_text_bild", titel: T.text(38), text: T.text(39), bild: T.img(37), bildseite: "links außen", abstand: "klein, unten groß", hintergrund: "keine" },
		],
	},
	{
		collection: "pages", slug: "karriere", quelle: "karriere", datei: "src/pages/karriere.astro",
		title: "Karriere", wf_page: "64b6f43b7d860df2917ff7d0",
		abschnitte: (T) => [
			{ _type: "b_buehne", titel: T.text(1), text: T.pt(2), textbreite: "schmal", button_text: T.text(3), button_link: "#open-jobs" },
			{ _type: "b_bild", bild: T.img(4), format: "breit", abstand: "groß", uebergang: "keiner" },
			{ _type: "b_text_bild", titel: T.text(5), text: T.text(6), bild: T.img(7), bildseite: "rechts außen", abstand: "unten groß", hintergrund: "keine" },
			{ _type: "b_text_zweispaltig", titel: T.text(8), text_links: T.text(9), text_rechts: T.text(10), farbe: "koralle" },
			{
				_type: "b_schritte_scroll", titel: T.text(11), schritte: [12, 14, 16].map((n) => ({ titel: T.text(n), text: T.text(n + 1) })),
				wf_ids: "d292df7d-7af1-2574-e988-8d5f4ee0b4bf, d486c3f7-f19a-3dc7-812a-9b4c6a3ac236, 7e388a72-78c2-332b-f99c-630657d2071e",
			},
			{ _type: "b_zitat_bild", bild: T.img(18), zitat: T.text(19), name: T.text(20), rolle: T.text(21) },
			{ _type: "b_text_bild", titel: T.text(22), text: T.text(23), bild: T.img(24), bildseite: "rechts", bildformat: "quer breit", abstand: "klein", einzug: "keiner", hintergrund: "keine" },
			{ _type: "b_text_bild", titel: T.text(26), text: T.text(27), bild: T.img(25), bildseite: "links außen", abstand: "klein, unten groß", einzug: "breit", hintergrund: "keine" },
			{ _type: "b_benefits", titel: T.text(28) },
			{ _type: "b_stellen", kicker: T.text(29), titel: T.text(30), text: T.text(31) },
			{ _type: "b_punkte_raster", titel: T.text(32), punkte: [34, 36, 38, 40, 42].map((n) => ({ text: T.text(n) })) },
		],
	},
	{
		collection: "pages", slug: "startseite", quelle: "startseite", datei: "src/pages/index.astro",
		title: "Startseite", wf_page: "64b6f43b7d860df2917ff748",
		abschnitte: (T) => [
			{ _type: "b_start_buehne", titel: T.text(1), text: T.text(2), cursor_text: T.text(3) },
			{ _type: "b_showreel" },
			{ _type: "b_einleitung", text: T.text(4), button_text: T.text(5), button_link: "/projekte" },
			{ _type: "b_ki_teaser", bild: T.img(6), kicker: T.text(7), titel: T.text(8), button_text: T.text(9), button_text_mobil: T.text(10), button_link: "/leistungen/data-intelligence-ki" },
			{
				_type: "b_leistungen_akkordeon", kicker: T.text(11), titel: T.text(12), text: T.text(13),
				// Titel stehen heute mit Nummer im HTML ("01Beratung & Strategie"); die Nummer setzt jetzt der Baustein
				eintraege: [14, 17, 20, 23, 26].map((n) => ({ titel: T.text(n).replace(/^\d+\s*/, ""), bild: T.img(n + 1), text: T.text(n + 2) })),
			},
			{ _type: "b_projekte", darstellung: "startseite", auswahl: "startseite", kicker: T.text(29), titel: T.text(30), text: T.pt(31), button_text: T.text(32), button_link: "/projekte" },
			{ _type: "b_kundenlogos" },
			{
				_type: "b_ueber_uns", kicker: T.text(33), titel: T.text(34), text: T.text(35), bild: T.img(44),
				zahlen: [{ zahl: T.text(36), text: T.text(37) }, { zahl: T.text(38), zusatz: T.text(39), text: T.text(40) }, { zahl: T.text(41), zusatz: T.text(42), text: T.text(43) }],
				bild_links: T.img(45), bild_rechts: T.img(49), bild_breit: T.img(50),
				karte1_titel: T.text(46), karte1_text: T.text(47), karte1_button: T.text(48), karte1_link: "https://www.core-oldenburg.de/",
				karte2_titel: T.text(51), karte2_button: T.text(52), karte2_link: "/karriere",
			},
		],
	},
];
