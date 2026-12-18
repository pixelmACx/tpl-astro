/**
 * Prozess-Zeitleiste: Die Fortschrittslinie wächst mit dem Scrollen durch den Abschnitt.
 * Start: Oberkante des Abschnitts bei 75 % der Fensterhöhe; voll bei 85 % des Wegs bis zum Verlassen.
 */
const START = 0.75;
const FULL_AT = 0.85;
const MIN_HEIGHT = 2; // %

export function initTimeline() {
	const wraps = document.querySelectorAll<HTMLElement>(".timeline-grid-wrap");
	wraps.forEach((wrap) => {
		const bar = wrap.querySelector<HTMLElement>(".timeline-progress");
		if (!bar) return;
		let current = MIN_HEIGHT;
		let target = MIN_HEIGHT;
		let raf = 0;
		const measure = () => {
			const r = wrap.getBoundingClientRect();
			const vh = window.innerHeight;
			const p = Math.min(1, Math.max(0, (vh * START - r.top) / (vh * START + r.height)));
			target = MIN_HEIGHT + (100 - MIN_HEIGHT) * Math.min(1, p / FULL_AT);
			if (!raf) raf = requestAnimationFrame(step);
		};
		const step = () => {
			current += (target - current) * 0.2; // weich nachziehen
			if (Math.abs(target - current) < 0.05) current = target;
			bar.style.height = `${current}%`;
			raf = current === target ? 0 : requestAnimationFrame(step);
		};
		window.addEventListener("scroll", measure, { passive: true });
		window.addEventListener("resize", measure);
		measure();
	});
}
