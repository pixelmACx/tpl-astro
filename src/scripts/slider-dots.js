(function () {
  var DOTS_VISIBLE = 5;
  var LEFT_OFFSET = 2;
  function initSliderPagination(slider) {
    try {
      function update() {
        var nav = slider.querySelector('.w-slider-nav');
        if (!nav) return;
        var dots = Array.prototype.slice.call(nav.querySelectorAll('.w-slider-dot'));
        var total = dots.length;
        if (total === 0) return;
        var visibleStart, visibleEnd;
        if (total <= DOTS_VISIBLE) {
          visibleStart = 0;
          visibleEnd = total - 1;
          dots.forEach(function (d) { d.classList.remove('wf-dot-hidden'); });
        } else {
          var activeIndex = dots.findIndex(function (d) { return d.classList.contains('w-active'); });
          if (activeIndex === -1) activeIndex = 0;
          var windowStart = activeIndex - LEFT_OFFSET;
          windowStart = Math.max(0, Math.min(windowStart, total - DOTS_VISIBLE));
          var windowEnd = windowStart + DOTS_VISIBLE - 1;
          dots.forEach(function (dot, i) {
            if (i >= windowStart && i <= windowEnd) {
              dot.classList.remove('wf-dot-hidden');
            } else {
              dot.classList.add('wf-dot-hidden');
            }
          });
          visibleStart = windowStart;
          visibleEnd = windowEnd;
        }
        // Ersten und letzten sichtbaren Dot markieren (für die 30%-kleinere Größe)
        dots.forEach(function (dot, i) {
          if (total > 1 && (i === visibleStart || i === visibleEnd)) {
            dot.classList.add('wf-dot-edge');
          } else {
            dot.classList.remove('wf-dot-edge');
          }
        });
      }
      var observer = new MutationObserver(function () {
        window.requestAnimationFrame(update);
      });
      observer.observe(slider, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
      update();
      var attempts = 0;
      var poll = setInterval(function () {
        update();
        attempts++;
        if (attempts > 10) clearInterval(poll);
      }, 500);
    } catch (e) {
      console.error('Slider Pagination Fehler:', e);
    }
  }
  function boot() {
    try {
      var scriptTag = document.currentScript;
      var parentSlider = scriptTag ? scriptTag.closest('.w-slider') : null;
      if (parentSlider) {
        initSliderPagination(parentSlider);
      } else {
        document.querySelectorAll('.w-slider').forEach(initSliderPagination);
      }
    } catch (e) {
      console.error('Slider Pagination Boot Fehler:', e);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
