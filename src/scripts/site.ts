/**
 * Einstieg für alle Seiten. Jedes Modul prüft selbst, ob seine Elemente auf der
 * Seite vorkommen; schwere Bibliotheken (Lottie, GSAP) werden erst bei Bedarf geladen.
 */
import { initHeader } from "./ui/header";
import { initReveal } from "./ui/reveal";
import { initLottie } from "./ui/lottie";
import { initChatBubble } from "./ui/chat-bubble";
import { initMedia } from "./ui/media";
import { initSlider } from "./ui/slider";
import { initTimeline } from "./ui/timeline";

function boot() {
	initHeader();
	initReveal();
	initLottie();
	initChatBubble();
	initMedia();
	initSlider();
	initTimeline();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
