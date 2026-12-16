document.addEventListener("DOMContentLoaded", function() {
    const video = document.querySelector('#hero-background-video video');
    // Attach click event listeners to popup-toggle elements
    document.querySelectorAll(".popup-toggle").forEach((element) => {
        element.addEventListener("click", () => {
            document.body.classList.add("overflow-hidden");
            // Pause the background video
            video.pause();
            // Enable autoplay for popup-video-group iframes
            document.querySelectorAll(".popup-video-group iframe").forEach((iframe) => {
                const src = new URL(iframe.src);
                src.searchParams.set("autoplay", "1");
                iframe.src = src.href;
            });
        });
    });
    // Attach click event listeners to popup-close and popup-background elements
    document.querySelectorAll(".popup-close, .popup-background").forEach((element) => {
        element.addEventListener("click", () => {
            // Disable autoplay and reset start time for popup-video-group iframes
            document.querySelectorAll(".popup-video-group iframe").forEach((iframe) => {
                const src = new URL(iframe.src);
                src.searchParams.set("autoplay", "0");
                src.searchParams.set("start", "0");
                iframe.src = src.href;
            });
            document.body.classList.remove("overflow-hidden");
            // Play the background video
            video.play();
        });
    });
});
