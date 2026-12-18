/**
 * Videos
 *  - <video data-lazy-video> lädt erst kurz bevor es sichtbar wird und läuft nur, solange es im Bild ist
 *  - Showreel-Popup (.popup-video-group): öffnet per Klick, das Vimeo-Video (iframe[data-src])
 *    wird erst dann geladen und beim Schließen wieder entladen
 */
const EASE_OUT_QUART = "cubic-bezier(0.165, 0.84, 0.44, 1)";

type LazyVideo = HTMLVideoElement & { dataset: DOMStringMap };

function load(video: LazyVideo) {
	if (video.dataset.loaded) return;
	video.dataset.loaded = "1";
	if (video.dataset.src) {
		video.src = video.dataset.src;
		video.removeAttribute("data-src");
	}
	video.querySelectorAll<HTMLSourceElement>("source[data-src]").forEach((s) => {
		s.src = s.dataset.src!;
		s.removeAttribute("data-src");
	});
	video.load();
}

const play = (video: HTMLVideoElement) => video.play().catch(() => {});

function initVideos() {
	const videos = document.querySelectorAll<LazyVideo>("video[data-lazy-video]");
	if (!videos.length) return;
	if (!("IntersectionObserver" in window)) {
		videos.forEach((v) => (load(v), play(v)));
		return;
	}
	const near = new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				load(e.target as LazyVideo);
				near.unobserve(e.target);
			}
		},
		{ rootMargin: "100% 0px" },
	);
	const visible = new IntersectionObserver((entries) => {
		for (const e of entries) {
			const v = e.target as LazyVideo;
			v.dataset.inView = e.isIntersecting ? "1" : "";
			if (e.isIntersecting && !v.dataset.paused) {
				load(v);
				play(v);
			} else v.pause();
		}
	});
	videos.forEach((v) => {
		near.observe(v);
		visible.observe(v);
	});
}

function initPopups() {
	document.querySelectorAll<HTMLElement>(".popup-video-group").forEach((group) => {
		const wrapper = group.querySelector<HTMLElement>(".popup-wrapper");
		const content = group.querySelector<HTMLElement>(".popup-content-wrapper");
		const inner = group.querySelector<HTMLElement>(".popup-inner");
		const background = group.querySelector<LazyVideo>("video");
		const frames = group.querySelectorAll<HTMLIFrameElement>("iframe[data-src]");
		if (!wrapper) return;
		const closers = group.querySelectorAll(".popup-close, .popup-background");
		// Popup an <body> hängen: Eltern mit eigenem z-index (z. B. .content-wrapper) würden es sonst unter den fixierten Header legen
		document.body.appendChild(wrapper);

		const open = () => {
			document.body.classList.add("overflow-hidden");
			if (background) {
				background.dataset.paused = "1";
				background.pause();
			}
			frames.forEach((f) => {
				const src = new URL(f.dataset.src!, location.href);
				src.searchParams.set("autoplay", "1");
				f.src = src.href;
			});
			wrapper.style.display = "block";
			content?.animate([{ transform: "translateY(3rem)" }, { transform: "translateY(0)" }], { duration: 500, easing: EASE_OUT_QUART, fill: "forwards" });
			inner?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: "ease", fill: "forwards" });
			group.querySelector<HTMLElement>(".popup-close")?.focus();
		};
		const close = async () => {
			content?.animate([{ transform: "translateY(3rem)" }], { duration: 500, easing: EASE_OUT_QUART, fill: "forwards" });
			await inner?.animate([{ opacity: 0 }], { duration: 500, easing: "ease", fill: "forwards" }).finished;
			wrapper.style.display = "none";
			frames.forEach((f) => f.removeAttribute("src"));
			document.body.classList.remove("overflow-hidden");
			if (background) {
				background.dataset.paused = "";
				if (background.dataset.inView) play(background);
			}
		};

		group.querySelectorAll(".popup-toggle").forEach((el) =>
			el.addEventListener("click", (e) => {
				e.preventDefault();
				open();
			}),
		);
		closers.forEach((el) => el.addEventListener("click", close));
		document.addEventListener("keydown", (e) => {
			if (e.key === "Escape" && wrapper.style.display === "block") close();
		});
	});
}

export function initMedia() {
	initVideos();
	initPopups();
}
