// Mobilmenü: Seite hinter dem offenen Menü nicht scrollen lassen
document.querySelectorAll(".menu__btn").forEach((btn) => {
	btn.addEventListener("click", () => document.body.classList.toggle("overflow-hidden"));
});
