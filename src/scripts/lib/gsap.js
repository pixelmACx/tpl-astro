/**
 * GSAP bei Bedarf laden (eigener Chunk, wird nur von Seiten mit Animationen geholt).
 * Mehrere Aufrufe teilen sich denselben Import.
 */
let pending;

export function withGsap(cb) {
	pending ??= import("gsap").then((m) => m.gsap);
	pending.then(cb, () => {});
}
