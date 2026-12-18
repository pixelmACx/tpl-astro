/**
 * Bilder-Slider (Team-Bühne)
 * Markup: [data-slider] > .slider-track > .slider-slide …, dazu .slider-prev, .slider-next, .slider-dots
 * Läuft automatisch weiter (data-autoplay = ms), endlos, per Wischen bedienbar.
 * Von vielen Punkten sind nur fünf sichtbar (um den aktiven herum), die äußeren etwas kleiner.
 */
const DOTS_VISIBLE = 5;
const DOTS_BEFORE_ACTIVE = 2;

export function initSlider() {
	document.querySelectorAll<HTMLElement>("[data-slider]").forEach(setup);
}

function setup(root: HTMLElement) {
	const track = root.querySelector<HTMLElement>(".slider-track");
	const slides = track ? [...track.querySelectorAll<HTMLElement>(":scope > .slider-slide")] : [];
	if (!track || slides.length < 2) return;
	const dotsBox = root.querySelector<HTMLElement>(".slider-dots");
	const delay = Number(root.dataset.autoplay) || 0;
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

	// Klon des ersten Bildes am Ende: so läuft der Übergang vom letzten zum ersten Bild nahtlos weiter
	const clone = slides[0].cloneNode(true) as HTMLElement;
	clone.setAttribute("aria-hidden", "true");
	clone.querySelectorAll("img").forEach((img) => (img.loading = "lazy"));
	track.appendChild(clone);

	let index = 0;
	let timer: number | undefined;

	const dots = slides.map((_, i) => {
		const dot = document.createElement("button");
		dot.type = "button";
		dot.className = "slider-dot";
		dot.setAttribute("aria-label", `Bild ${i + 1} von ${slides.length}`);
		dot.addEventListener("click", () => go(i));
		dotsBox?.appendChild(dot);
		return dot;
	});

	// wie bei einer Filmrolle: alle Bilder stehen nebeneinander und werden gemeinsam verschoben
	const frames = [...slides, clone];
	const position = (i: number, animate: boolean) => {
		for (const f of frames) {
			f.style.transition = animate && !reduced ? "transform 500ms ease" : "none";
			f.style.transform = `translateX(${-i * 100}%)`;
		}
	};

	const updateDots = () => {
		const active = index % slides.length;
		const total = dots.length;
		const start = total <= DOTS_VISIBLE ? 0 : Math.max(0, Math.min(active - DOTS_BEFORE_ACTIVE, total - DOTS_VISIBLE));
		const end = Math.min(total, start + DOTS_VISIBLE) - 1;
		dots.forEach((dot, i) => {
			dot.classList.toggle("is-active", i === active);
			dot.setAttribute("aria-current", String(i === active));
			dot.classList.toggle("is-dot-hidden", i < start || i > end);
			dot.classList.toggle("is-dot-edge", total > DOTS_VISIBLE && (i === start || i === end) && i !== active);
		});
		slides.forEach((s, i) => s.setAttribute("aria-hidden", String(i !== active)));
	};

	const go = (i: number) => {
		if (i < 0) {
			// rückwärts vom ersten Bild: ohne Animation auf den Klon springen, dann zurückgleiten
			position(slides.length, false);
			track.getBoundingClientRect();
			i = slides.length - 1;
		}
		index = i;
		position(index, true);
		updateDots();
		restart();
	};

	clone.addEventListener("transitionend", () => {
		if (index === slides.length) {
			index = 0;
			position(0, false);
		}
	});

	const restart = () => {
		window.clearTimeout(timer);
		if (delay) timer = window.setTimeout(() => go(index + 1), delay);
	};

	root.querySelector(".slider-prev")?.addEventListener("click", () => go(index - 1));
	root.querySelector(".slider-next")?.addEventListener("click", () => go(index + 1));
	root.addEventListener("keydown", (e) => {
		if (e.key === "ArrowLeft") go(index - 1);
		if (e.key === "ArrowRight") go(index + 1);
	});

	let startX: number | null = null;
	root.addEventListener("pointerdown", (e) => (startX = e.clientX));
	root.addEventListener("pointerup", (e) => {
		if (startX === null) return;
		const dx = e.clientX - startX;
		startX = null;
		if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
	});

	// Weitere Bilder erst nach dem Laden der Seite holen (das erste hat Vorrang)
	addEventListener("load", () => slides.slice(1).forEach((s) => s.querySelectorAll("img").forEach((img) => (img.loading = "eager"))), { once: true });

	position(0, false);
	updateDots();
	restart();
}
