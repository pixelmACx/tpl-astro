/**
 * GSAP genau einmal bereitstellen – egal, in welcher Reihenfolge die Scripte laufen.
 *  - schon geladen            -> sofort
 *  - <script src=gsap> im DOM -> auf dessen load warten (Seiten mit <WebflowScripts gsap />)
 *  - sonst                    -> lokal nachladen (ein gemeinsamer Request für alle Animationen)
 */
const SRC = "/vendor/gsap-3.15.0.min.js";
let pending;

export function withGsap(cb) {
	if (window.gsap) return void cb(window.gsap);
	if (!pending) {
		pending = new Promise((resolve, reject) => {
			let s = document.querySelector(`script[src^="${SRC}"]`);
			if (!s) {
				s = document.createElement("script");
				s.src = SRC;
				s.async = true;
				document.head.appendChild(s);
			}
			s.addEventListener("load", () => (window.gsap ? resolve(window.gsap) : reject()));
			s.addEventListener("error", reject);
		});
	}
	pending.then(cb, () => {});
}
