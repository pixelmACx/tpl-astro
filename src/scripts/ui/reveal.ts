/**
 * Einblenden beim Scrollen: Elemente gleiten beim ersten Erscheinen von unten herein.
 * Welche Elemente das betrifft, steht hier an einer Stelle (gilt auch für Inhalte aus dem CMS).
 * Die Startwerte (Abstand, Dauer) setzt reveal.css über data-reveal; vor dem Laden des Scripts
 * blendet die Klasse .js am <html> die Elemente aus, damit nichts flackert.
 */
export const REVEAL_TARGETS: Array<[selector: string, variant?: "short" | "far" | "kicker"]> = [
	[".heading-h1", "short"],
	[".heading-h2"],
	[".p2-base-light.coral", "kicker"],
	[".p3-large-light.padding-r1rem"],
	[".scroll-text-box"],
	[".wrapper.maxw55"],
	[".flex.end.data"],
	[".howwework-item"],
	[".clientwall-grid > *", "far"],
	[".solutions-list-img-wrapper", "far"],
];

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initReveal() {
	const els: HTMLElement[] = [];
	for (const [selector, variant] of REVEAL_TARGETS) {
		document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
			if (el.dataset.reveal !== undefined) return;
			el.dataset.reveal = variant ?? "";
			els.push(el);
		});
	}
	document.documentElement.classList.add("reveal-ready");
	if (reduced() || !("IntersectionObserver" in window)) {
		els.forEach((el) => el.classList.add("is-revealed"));
		return;
	}
	const io = new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				e.target.classList.add("is-revealed");
				io.unobserve(e.target);
			}
		},
		// Auslösen, sobald das Element ein Stück (10 %) im Bild ist
		{ rootMargin: "0px 0px -10% 0px" },
	);
	els.forEach((el) => io.observe(el));
}
