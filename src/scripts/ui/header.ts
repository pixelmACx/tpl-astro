/**
 * Kopfbereich
 *  - Dropdown „Leistungen“: öffnet am Desktop beim Überfahren, mobil per Klick; Escape schließt
 *  - Mobilmenü (bis 991 px): fährt von rechts herein, sperrt das Scrollen der Seite
 *  - Beim Herunterscrollen blendet sich der Kopfbereich aus, beim Hochscrollen wieder ein
 */
const MENU_MAX_WIDTH = "(max-width: 991px)";
const MENU_DURATION = 500; // ms, wie --menu-duration in header.css

export function initHeader() {
	const header = document.querySelector<HTMLElement>(".site-header");
	if (!header) return;
	initDropdowns(header);
	initMobileMenu(header);
	initHideOnScroll(header);
}

function setOpen(dropdown: HTMLElement, open: boolean) {
	dropdown.classList.toggle("is-open", open);
	dropdown.querySelector(".dropdown-toggle")?.setAttribute("aria-expanded", String(open));
	dropdown.querySelector(".dropdown-list")?.classList.toggle("is-open", open);
}

function initDropdowns(header: HTMLElement) {
	header.querySelectorAll<HTMLElement>(".nav-dropdown").forEach((dropdown) => {
		const toggle = dropdown.querySelector<HTMLElement>(".dropdown-toggle");
		if (!toggle) return;
		const hover = dropdown.dataset.hover === "true";
		if (hover) {
			dropdown.addEventListener("mouseenter", () => setOpen(dropdown, true));
			dropdown.addEventListener("mouseleave", () => setOpen(dropdown, false));
		}
		toggle.addEventListener("click", () => setOpen(dropdown, !dropdown.classList.contains("is-open")));
		toggle.addEventListener("keydown", (e) => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				setOpen(dropdown, !dropdown.classList.contains("is-open"));
			}
		});
		dropdown.addEventListener("keydown", (e) => {
			if (e.key === "Escape") {
				setOpen(dropdown, false);
				toggle.focus();
			}
		});
		dropdown.addEventListener("focusout", (e) => {
			if (!dropdown.contains(e.relatedTarget as Node)) setOpen(dropdown, false);
		});
	});
}

function initMobileMenu(header: HTMLElement) {
	const button = header.querySelector<HTMLElement>(".menu-button");
	const menu = header.querySelector<HTMLElement>(".nav-menu");
	if (!button || !menu) return;
	let closing: number | undefined;

	const open = () => {
		window.clearTimeout(closing);
		header.classList.add("is-menu-open");
		button.classList.add("is-open");
		button.setAttribute("aria-expanded", "true");
		document.body.classList.add("overflow-hidden");
		menu.getBoundingClientRect(); // Startzustand übernehmen, damit die Einblendung animiert
		header.classList.add("is-menu-visible");
		header.dispatchEvent(new CustomEvent("menu:toggle", { detail: { open: true } }));
	};
	const close = () => {
		header.classList.remove("is-menu-visible");
		button.classList.remove("is-open");
		button.setAttribute("aria-expanded", "false");
		document.body.classList.remove("overflow-hidden");
		header.dispatchEvent(new CustomEvent("menu:toggle", { detail: { open: false } }));
		closing = window.setTimeout(() => header.classList.remove("is-menu-open"), MENU_DURATION);
	};
	const isOpen = () => header.classList.contains("is-menu-visible");

	button.addEventListener("click", () => (isOpen() ? close() : open()));
	button.addEventListener("keydown", (e) => {
		if (e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			button.click();
		}
	});
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && isOpen()) {
			close();
			button.focus();
		}
	});
	// Beim Wechsel auf Desktop-Breite das Menü zurücksetzen
	window.matchMedia(MENU_MAX_WIDTH).addEventListener("change", (e) => {
		if (!e.matches && isOpen()) close();
	});
}

function initHideOnScroll(header: HTMLElement) {
	let lastY = window.scrollY;
	let ticking = false;
	const update = () => {
		ticking = false;
		const y = window.scrollY;
		if (header.classList.contains("is-menu-visible")) return void (lastY = y);
		if (Math.abs(y - lastY) < 2) return;
		header.classList.toggle("is-offscreen", y > lastY && y > header.offsetHeight);
		lastY = y;
	};
	window.addEventListener(
		"scroll",
		() => {
			if (!ticking) {
				ticking = true;
				requestAnimationFrame(update);
			}
		},
		{ passive: true },
	);
}
