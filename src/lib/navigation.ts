/** Menüpunkte der Hauptnavigation */
export interface NavItem {
	href: string;
	label: string;
}

export const LEISTUNGEN: NavItem[] = [
	{ href: "/leistungen", label: "Übersicht" },
	{ href: "/leistungen/beratung-strategie", label: "Beratung & Strategie" },
	{ href: "/leistungen/ux-engineering", label: "UX Engineering" },
	{ href: "/leistungen/softwareentwicklung", label: "Softwareentwicklung & Cloud" },
	{ href: "/leistungen/data-intelligence-ki", label: "Data Intelligence & KI" },
];

/** Hauptmenü nach dem Dropdown „Leistungen“; vor dem letzten Punkt steht ein Trenner */
export const HAUPTMENUE: NavItem[] = [
	{ href: "/loesungen", label: "Lösungen" },
	{ href: "/projekte", label: "Projekte" },
	{ href: "/team", label: "Team" },
	{ href: "/karriere", label: "Karriere" },
	{ href: "/kontakt", label: "Kontakt" },
];

const normalize = (p: string) => p.replace(/\/+$/, "") || "/";

/** Zeigt der Link auf die aktuelle Seite? */
export const isCurrent = (href: string, pathname: string) => normalize(href) === normalize(pathname);
