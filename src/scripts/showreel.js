/**
 * Showreel & Hintergrundvideos – performant geladen
 *  - <video data-lazy-video> lädt erst, wenn es in die Nähe des Sichtbereichs kommt
 *    (spart ~10 MB beim Seitenaufruf), spielt dann stumm in Schleife wie bisher
 *    und pausiert außerhalb des Sichtbereichs.
 *  - Das Vimeo-Video im Overlay (iframe[data-src]) wird erst beim Klick geladen
 *    (spart den kompletten Vimeo-Player beim Seitenaufruf).
 */
(function () {
  function loadVideo(video) {
    if (video.dataset.loaded) return;
    video.dataset.loaded = '1';
    if (video.dataset.src) { video.src = video.dataset.src; video.removeAttribute('data-src'); }
    video.querySelectorAll('source[data-src]').forEach(function (s) {
      s.src = s.dataset.src;
      s.removeAttribute('data-src');
    });
    video.load();
  }
  function play(video) {
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }

  function initVideos() {
    var videos = document.querySelectorAll('video[data-lazy-video]');
    if (!videos.length) return;
    if (!('IntersectionObserver' in window)) {
      videos.forEach(function (v) { loadVideo(v); play(v); });
      return;
    }
    // Vorladen, sobald das Video weniger als ca. eine Bildschirmhöhe entfernt ist
    var near = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        loadVideo(e.target);
        near.unobserve(e.target);
      });
    }, { rootMargin: '100% 0px' });
    // Abspielen nur, solange es sichtbar ist (und kein Overlay offen ist)
    var visible = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        v.dataset.inView = e.isIntersecting ? '1' : '';
        if (e.isIntersecting && !v.dataset.paused) { loadVideo(v); play(v); }
        else v.pause();
      });
    });
    videos.forEach(function (v) { near.observe(v); visible.observe(v); });
  }

  function initPopup() {
    document.querySelectorAll('.popup-video-group').forEach(function (group) {
      var bg = group.querySelector('video');
      var frames = group.querySelectorAll('iframe[data-src]');
      group.querySelectorAll('.popup-toggle').forEach(function (el) {
        el.addEventListener('click', function () {
          document.body.classList.add('overflow-hidden');
          if (bg) { bg.dataset.paused = '1'; bg.pause(); }
          frames.forEach(function (f) {
            var src = new URL(f.dataset.src, location.href);
            src.searchParams.set('autoplay', '1');
            f.src = src.href;
          });
        });
      });
      group.querySelectorAll('.popup-close, .popup-background').forEach(function (el) {
        el.addEventListener('click', function () {
          // Video beenden und Player entladen
          frames.forEach(function (f) { f.removeAttribute('src'); });
          document.body.classList.remove('overflow-hidden');
          if (bg) {
            bg.dataset.paused = '';
            if (bg.dataset.inView) play(bg);
          }
        });
      });
    });
  }

  function boot() { initVideos(); initPopup(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
