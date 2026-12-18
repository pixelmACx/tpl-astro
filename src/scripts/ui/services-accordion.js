/* Section Services – Accordion mit Bildbühne (GSAP)
   Markup: [data-svc] > [data-svc-stage] + [data-svc-item] > .svc-trigger / .svc-panel > .svc-panel-inner
   Jedes Item trägt sein eigenes Bild (.svc-panel-img); die Desktop-Bühne wird daraus erzeugt. */
import { withGsap } from "../lib/gsap.js";

(function () {
  var gsap; // wird beim Start geladen
  var EASE_PANEL = 'power3.inOut';
  function init(root) {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var d = function (s) { return reduce ? 0 : s; };
    var stage = root.querySelector('[data-svc-stage]');
    var mobile = window.matchMedia('(max-width: 767px)');
    var parts = Array.prototype.map.call(root.querySelectorAll('[data-svc-item]'), function (item, i) {
      var btn = item.querySelector('.svc-trigger');
      var panel = item.querySelector('.svc-panel');
      var inner = item.querySelector('.svc-panel-inner');
      var src = item.querySelector('.svc-panel-img');
      var uid = 'svc-' + i;
      btn.id = uid + '-btn';
      panel.id = uid + '-panel';
      btn.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', btn.id);
      var img = null;
      if (stage && src) {
        img = src.cloneNode(true);
        img.className = 'svc-stage-img';
        img.loading = i === 0 ? 'eager' : 'lazy';
        img.setAttribute('aria-hidden', 'true');
        stage.appendChild(img);
      }
      return { item: item, btn: btn, panel: panel, inner: inner, img: img };
    });
    if (!parts.length) return;
    var current = parts.findIndex(function (p) { return p.item.classList.contains('is-open'); });
    if (current < 0) current = 0;
    parts.forEach(function (p, i) {
      var open = i === current;
      p.item.classList.toggle('is-open', open);
      p.btn.setAttribute('aria-expanded', open);
      gsap.set(p.panel, { height: open ? 'auto' : 0 });
      gsap.set(p.inner, { autoAlpha: open ? 1 : 0 });
      if (p.img) gsap.set(p.img, { autoAlpha: open ? 1 : 0, zIndex: open ? 1 : 0 });
    });
    // restliche Bühnenbilder vorladen, sobald die Section in Sichtweite kommt
    if (stage && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        parts.forEach(function (p) { if (p.img) p.img.loading = 'eager'; });
        io.disconnect();
      }, { rootMargin: '400px' });
      io.observe(root);
    }
    function swapImage(from, to) {
      if (!to.img) return;
      parts.forEach(function (p) {
        if (p.img && p !== from && p !== to) gsap.set(p.img, { autoAlpha: 0, zIndex: 0 });
      });
      gsap.killTweensOf([to.img, from.img]);
      gsap.set(from.img, { zIndex: 1 });
      gsap.set(to.img, { zIndex: 2 });
      // neues Bild blendet weich über das alte, das alte geht erst danach weg (kein Grau-Loch)
      if (gsap.getProperty(to.img, 'opacity') === 0) gsap.set(to.img, { scale: 1.04 });
      gsap.to(to.img, { autoAlpha: 1, scale: 1, duration: d(1.1), ease: 'power2.out' });
      gsap.to(from.img, { autoAlpha: 0, duration: d(0.4), delay: d(0.6), ease: 'none' });
    }
    function show(i) {
      if (i === current) return;
      var from = parts[current];
      var to = parts[i];
      current = i;
      gsap.killTweensOf([from.panel, from.inner, to.panel, to.inner]);
      from.item.classList.remove('is-open');
      from.btn.setAttribute('aria-expanded', 'false');
      gsap.to(from.inner, { autoAlpha: 0, duration: d(0.25), ease: 'power1.out' });
      gsap.to(from.panel, { height: 0, duration: d(0.6), ease: EASE_PANEL });
      to.item.classList.add('is-open');
      to.btn.setAttribute('aria-expanded', 'true');
      gsap.to(to.panel, {
        height: 'auto',
        duration: d(0.6),
        ease: EASE_PANEL,
        onComplete: function () {
          // mobil: wenn das obere Item zuklappt, rutscht der Titel evtl. aus dem Bild
          if (mobile.matches && to.btn.getBoundingClientRect().top < 0) {
            to.btn.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          }
        }
      });
      if (gsap.getProperty(to.inner, 'opacity') === 0) gsap.set(to.inner, { y: 8 });
      gsap.to(to.inner, { autoAlpha: 1, y: 0, duration: d(0.5), delay: d(0.15), ease: 'power2.out' });
      swapImage(from, to);
    }
    parts.forEach(function (p, i) {
      p.btn.addEventListener('click', function () { show(i); });
      p.btn.addEventListener('keydown', function (e) {
        var n = parts.length;
        var next = { ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        parts[next].btn.focus();
      });
    });
  }
  function boot() {
    var roots = document.querySelectorAll('[data-svc]');
    if (roots.length) withGsap(function (g) { gsap = g; roots.forEach(init); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
