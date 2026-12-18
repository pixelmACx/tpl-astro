/**
 * Lottie-Animationen. Markup: <div data-lottie="/animations/name.json" data-lottie-play="…">
 *   loop   – läuft endlos, sobald sichtbar
 *   view   – spielt einmal, wenn das Element ins Bild kommt
 *   hover  – folgt dem Überfahren des nächsten Links/Containers (Plus-Symbol der Projektkacheln)
 *   menu   – Menü-Symbol, folgt dem Öffnen/Schließen des Mobilmenüs
 * Der Player wird erst geladen, wenn die erste Animation sichtbar wird.
 */
import type { AnimationItem, LottiePlayer } from "lottie-web";

type Mode = "loop" | "view" | "hover" | "menu";

let player: Promise<LottiePlayer> | undefined;
const loadPlayer = () => (player ??= import("lottie-web/build/player/lottie_svg").then((m) => m.default as unknown as LottiePlayer));

/** Fortschritt (0–1) weich auf einen Zielwert bewegen */
function tween(anim: AnimationItem, to: number, ms: number) {
	const state = anim as AnimationItem & { _raf?: number; _progress?: number };
	if (state._raf) cancelAnimationFrame(state._raf);
	const from = state._progress ?? 0;
	const last = anim.totalFrames - 1;
	const start = performance.now();
	const step = (now: number) => {
		const t = Math.min(1, (now - start) / ms);
		state._progress = from + (to - from) * t;
		anim.goToAndStop(state._progress * last, true);
		if (t < 1) state._raf = requestAnimationFrame(step);
	};
	state._raf = requestAnimationFrame(step);
}

async function mount(el: HTMLElement) {
	const lottie = await loadPlayer();
	const mode = (el.dataset.lottiePlay ?? "view") as Mode;
	const anim = lottie.loadAnimation({
		container: el,
		renderer: "svg",
		loop: mode === "loop",
		autoplay: mode === "loop",
		path: el.dataset.lottie,
		rendererSettings: { preserveAspectRatio: el.dataset.lottieFit === "cover" ? "xMidYMid slice" : "xMidYMid meet" },
	});
	const ready = new Promise<void>((resolve) => anim.addEventListener("DOMLoaded", () => resolve()));

	if (mode === "view") {
		await ready;
		anim.goToAndStop(0, true);
		const io = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				io.disconnect();
				anim.play();
			},
			{ rootMargin: "0px 0px -20% 0px" },
		);
		io.observe(el);
	} else if (mode === "hover") {
		await ready;
		const trigger = el.closest<HTMLElement>(el.dataset.lottieTrigger ?? "a") ?? el;
		const rest = 0.01;
		tween(anim, rest, 1);
		trigger.addEventListener("mouseenter", () => tween(anim, 0.98, 300));
		trigger.addEventListener("mouseleave", () => tween(anim, rest, 300));
	} else if (mode === "menu") {
		await ready;
		anim.goToAndStop(0, true);
		el.closest(".site-header")?.addEventListener("menu:toggle", (e) => {
			const open = (e as CustomEvent<{ open: boolean }>).detail.open;
			tween(anim, open ? 1 : 0, open ? 400 : 300);
		});
	}
}

export function initLottie() {
	const els = document.querySelectorAll<HTMLElement>("[data-lottie]");
	if (!els.length) return;
	const io = new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				io.unobserve(e.target);
				mount(e.target as HTMLElement);
			}
		},
		{ rootMargin: "200px 0px" },
	);
	els.forEach((el) => io.observe(el));
}
