/**
 * „Hi!“-Bubble unten rechts: öffnet per Klick eine kleine Kontaktkarte.
 * Sobald der Footer ins Bild kommt, rückt die Bubble nach oben, damit sie ihn nicht verdeckt.
 */
const EASE_OUT_CUBIC = "cubic-bezier(0.215, 0.61, 0.355, 1)";
const EASE_IN_CUBIC = "cubic-bezier(0.55, 0.055, 0.675, 0.19)";
const EASE_BACK_OUT = "cubic-bezier(0.175, 0.885, 0.32, 1.275)";

export function initChatBubble() {
	const stage = document.querySelector<HTMLElement>(".hi-stage");
	if (!stage) return;
	const bubble = stage.querySelector<HTMLElement>(".hi-bubble-wrapper");
	const card = stage.querySelector<HTMLElement>(".hi-card");
	const close = stage.querySelector<HTMLElement>(".hi-x-btn");
	const footer = document.querySelector(".section-footer");
	if (!bubble || !card) return;

	if (footer && "IntersectionObserver" in window) {
		new IntersectionObserver((entries) => stage.classList.toggle("is-raised", entries[0].isIntersecting)).observe(footer);
	}

	const opts = (duration: number, easing: string): KeyframeAnimationOptions => ({ duration, easing, fill: "forwards" });

	const open = async () => {
		card.style.display = "block";
		card.animate([{ transform: "translateX(120%)" }], opts(0, "linear"));
		bubble.setAttribute("aria-expanded", "true");
		await bubble.animate([{ opacity: 0, transform: "translateX(160%)" }], opts(200, EASE_OUT_CUBIC)).finished;
		card.animate([{ transform: "translateX(0)" }], opts(200, EASE_BACK_OUT));
		close?.focus();
	};
	const hide = async () => {
		await card.animate([{ transform: "translateX(120%)" }], opts(200, EASE_OUT_CUBIC)).finished;
		card.style.display = "none";
		bubble.setAttribute("aria-expanded", "false");
		bubble.animate([{ opacity: 1, transform: "translateX(0)" }], opts(200, EASE_IN_CUBIC));
		bubble.focus();
	};

	bubble.addEventListener("click", open);
	close?.addEventListener("click", hide);
	for (const [el, fn] of [[bubble, open], [close, hide]] as const) {
		el?.addEventListener("keydown", (e) => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				fn();
			}
		});
	}

	// kleines Wackeln beim Überfahren
	bubble.addEventListener("mouseenter", () => {
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const frames = Array.from({ length: 10 }, (_, i) => ({ transform: `rotate(${i % 2 ? 5 : -5}deg)` }));
		bubble.firstElementChild?.animate([...frames, { transform: "rotate(0)" }], { duration: 1100, easing: "ease" });
	});
}
