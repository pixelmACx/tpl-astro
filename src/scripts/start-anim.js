/*
 * THE PEAK LAB – KI-Partikel-Animation (Webflow + GSAP)
 *
 * Erwartete Webflow-Struktur:
 *   div.start-anim [data-start-anim]                    ← Container (Seitenverhältnis per CSS)
 *     div.start-anim-cursor [data-start-anim-cursor]    ← eigener Cursor
 *       div.start-anim-cursor-mark
 *         div.start-anim-cursor-dot
 *         div.start-anim-cursor-pulse [data-start-anim-cursor-pulse]
 *         div.start-anim-cursor-ring
 *       div.start-anim-cursor-label [data-start-anim-cursor-label]
 *
 * Optionale Attribute am Container (im Designer pflegbar):
 *   data-label-1 / data-label-2 / data-label-3   ← Cursor-Texte pro Form
 *   data-particles                               ← Partikelzahl Desktop (Standard 1500)
 *
 * Nutzt Webflows GSAP, falls aktiviert; sonst wird GSAP per CDN nachgeladen.
 */
(function () {
  function boot() {
    var root = document.querySelector('[data-start-anim]');
    if (!root || !window.gsap) return;
    var gsap = window.gsap;
    // Canvas wird vom Script erzeugt, damit die Webflow-Struktur schlank bleibt
    var canvas = root.querySelector('canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'start-anim-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      root.insertBefore(canvas, root.firstChild);
    }
    // Transparentes Canvas: beim Leeren durch Größenänderung erscheint der Container-Hintergrund statt Schwarz
    var ctx = canvas.getContext('2d');
    gsap.set(canvas, { opacity: 0 });
    var cursor = root.querySelector('[data-start-anim-cursor]');
    var cursorLabel = root.querySelector('[data-start-anim-cursor-label]');
    var cursorPulse = root.querySelector('[data-start-anim-cursor-pulse]');
    var labels = {
      1: root.getAttribute('data-label-1') || 'Klick - Technologie',
      2: root.getAttribute('data-label-2') || 'Klick - Richtung',
      3: root.getAttribute('data-label-3') || 'Klick - thepeaklab'
    };
    var desktopCount = parseInt(root.getAttribute('data-particles'), 10) || 1500;
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    // Farben: Grundfarbe Pink, Hover-Farbe Blau (#5767F4)
    var BASE = [255, 106, 120];
    var HOVER = [87, 103, 244];
    var background = getComputedStyle(root).backgroundColor || '#ffffff';
    if (background === 'rgba(0, 0, 0, 0)' || background === 'transparent') background = '#ffffff';
    var INTERACT_RADIUS = 140;
    var HOVER_RADIUS = 150;
    var GOLDEN = Math.PI * (1 + Math.sqrt(5));
    var width = 0, height = 0, dpr = 1;
    var isSmall = false;
    var particleCount = 0;
    var particles = [];
    var mouseX = -10000, mouseY = -10000;
    var mouseNear = false;
    var touchTimeout = null;
    var running = false;
    var inView = true;
    // 1 = eine Kugel, 2 = drei Kugeln, 3 = Dreieck
    var mode = 1;
    var MORPH_DURATION = 0.9;
    var morph = { t: MORPH_DURATION * 1.5, from: 1 }; // t in Sekunden seit Beginn des Wechsels
    var morphEase = gsap.parseEase('power2.inOut');
    function Particle(index, index2) {
      this.i = index;
      this.i2 = index2;
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.z = (Math.random() - 0.5) * 500;
      this.vx = 0;
      this.vy = 0;
      this.baseRadius = Math.random() * 1.8 + 1.2;
      this.alpha = Math.random() > 0.9 ? 1 : Math.random() * 0.6 + 0.4;
      this.orbitOffset = Math.random() * Math.PI * 2;
      this.noiseSeed = Math.random() * 1000;
      this.randomOffset = (Math.random() - 0.5) * 30;
      this.layer = Math.random();
      this.triR1 = Math.random();
      this.triR2 = Math.random();
      this.morphOffset = (Math.random() - 0.5) * 0.4;
      this.morphSpeed = 0.8 + Math.random() * 0.4;
    }
    // Partikel, die in Form 2 nicht auf drei Gruppen aufgehen, werden ausgeblendet
    function hiddenIn(m, p) {
      return m === 2 && p.i2 >= Math.floor(particleCount / 3) * 3;
    }
    function layerRadius(p, r, outer, inner, mid) {
      if (p.layer > 0.8) return r + p.randomOffset * outer;
      if (p.layer < 0.2) return r - p.randomOffset * inner;
      return r + p.randomOffset * mid;
    }
    var out = { x: 0, y: 0, z: 0 };
    function target(p, m, time) {
      var cx = width / 2, cy = height / 2;
      var minSide = Math.min(width, height);
      if (m === 1) {
        var phi = Math.acos(1 - 2 * ((p.i + 0.5) / particleCount));
        var theta = GOLDEN * p.i - time * 0.0002 + p.orbitOffset;
        var r = layerRadius(p, minSide * 0.32, 2, 3, 0.5);
        out.x = cx + r * Math.sin(phi) * Math.cos(theta);
        out.y = cy + r * Math.cos(phi);
        out.z = r * Math.sin(phi) * Math.sin(theta);
      } else if (m === 2) {
        var perGroup = Math.floor(particleCount / 3);
        var group = Math.floor(p.i2 / perGroup);
        if (group >= 3) {
          out.x = cx; out.y = cy; out.z = 0;
          return out;
        }
        var inGroup = p.i2 % perGroup;
        var groupAngle = (group / 3) * Math.PI * 2 + time * 0.0004;
        var gx = cx + Math.cos(groupAngle) * minSide * 0.22;
        var gy = cy + Math.sin(groupAngle) * minSide * 0.22;
        var phi2 = Math.acos(1 - 2 * ((inGroup + 0.5) / perGroup));
        var theta2 = GOLDEN * inGroup - time * 0.0005 + p.orbitOffset;
        var r2 = layerRadius(p, minSide * 0.12, 0.8, 1.2, 0.3);
        out.x = gx + r2 * Math.sin(phi2) * Math.cos(theta2);
        out.y = gy + r2 * Math.cos(phi2);
        out.z = r2 * Math.sin(phi2) * Math.sin(theta2);
      } else {
        var size = minSide * 0.6;
        var off = -size / 12;
        var ax = -size / 2 + off, ay = size / 2 + off;
        var bx = size / 2 + off, by = size / 2 + off;
        var qx = size / 2 + off, qy = -size / 2 + off;
        var lx, ly;
        if (p.i % 20 < 2) {
          // Kanten leicht betonen
          var t = p.triR1, sx, sy, ex, ey;
          var edge = p.i % 3;
          if (edge === 0) { sx = ax; sy = ay; ex = bx; ey = by; }
          else if (edge === 1) { sx = bx; sy = by; ex = qx; ey = qy; }
          else { sx = qx; sy = qy; ex = ax; ey = ay; }
          lx = sx + (ex - sx) * t + (p.triR2 - 0.5) * 15;
          ly = sy + (ey - sy) * t + ((p.noiseSeed % 1) - 0.5) * 15;
        } else {
          var s = Math.sqrt(p.triR1);
          lx = (1 - s) * ax + s * (1 - p.triR2) * bx + s * p.triR2 * qx;
          ly = (1 - s) * ay + s * (1 - p.triR2) * by + s * p.triR2 * qy;
        }
        var lz = (p.layer - 0.5) * 25;
        var tiltX = Math.sin(time * 0.0005) * 0.1;
        var tiltY = Math.cos(time * 0.0004) * 0.1;
        var ry = ly * Math.cos(tiltX) - lz * Math.sin(tiltX);
        var rz = ly * Math.sin(tiltX) + lz * Math.cos(tiltX);
        out.x = cx + lx * Math.cos(tiltY) + rz * Math.sin(tiltY) + Math.sin(time * 0.0006 + p.noiseSeed) * 4;
        out.y = cy + ry + Math.cos(time * 0.0006 + p.noiseSeed) * 4;
        out.z = -lx * Math.sin(tiltY) + rz * Math.cos(tiltY);
      }
      return out;
    }
    function particleTarget(p, time) {
      var t = target(p, mode, time);
      var tx = t.x, ty = t.y, tz = t.z;
      if (morph.t < MORPH_DURATION * 1.5) {
        var progress = (morph.t - p.morphOffset * MORPH_DURATION) / (MORPH_DURATION * p.morphSpeed);
        if (progress < 1) {
          var e = morphEase(Math.max(0, progress));
          var prev = target(p, morph.from, time);
          tx = prev.x + (tx - prev.x) * e;
          ty = prev.y + (ty - prev.y) * e;
          tz = prev.z + (tz - prev.z) * e;
        }
      }
      out.x = tx; out.y = ty; out.z = tz;
      return out;
    }
    function setupParticles() {
      var count = isSmall ? Math.round(desktopCount * 0.7) : desktopCount;
      if (count === particleCount && particles.length) return;
      particleCount = count;
      var order = [];
      for (var i = 0; i < count; i++) order.push(i);
      for (var j = count - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var tmp = order[j]; order[j] = order[k]; order[k] = tmp;
      }
      particles = [];
      for (var n = 0; n < count; n++) particles.push(new Particle(n, order[n]));
    }
    function resize() {
      var rect = root.getBoundingClientRect();
      var w = Math.round(rect.width), h = Math.round(rect.height);
      if (!w || !h || (w === width && h === height)) return;
      var oldW = width, oldH = height;
      width = w; height = h;
      dpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2); // Handy: weniger Pixel, gleiche Optik
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      isSmall = w < 768;
      // Bestehende Partikel mitskalieren statt neu zu erzeugen → kein Sprung
      if (oldW && oldH && particles.length) {
        for (var i = 0; i < particles.length; i++) {
          particles[i].x *= w / oldW;
          particles[i].y *= h / oldH;
        }
      }
      setupParticles();
      // Sofort neu zeichnen, sonst bleibt das geleerte Canvas bis zum nächsten Tick sichtbar
      draw(gsap.ticker.time * 1000, 1, false);
    }
    function update(time, dr) {
      // Bildraten-unabhängig (gleiches Verhalten bei 60 Hz und 120 Hz)
      var track = 1 - Math.pow(0.85, dr);
      var friction = Math.pow(0.9, dr);
      var radiusSq = INTERACT_RADIUS * INTERACT_RADIUS;
      var near = false;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        var t = particleTarget(p, time);
        p.x += (t.x - p.x) * track;
        p.y += (t.y - p.y) * track;
        p.z += (t.z - p.z) * track;
        p.vx *= friction;
        p.vy *= friction;
        var dx = p.x - mouseX, dy = p.y - mouseY;
        var distSq = dx * dx + dy * dy;
        if (distSq < radiusSq) {
          if (!hiddenIn(mode, p)) near = true;
          var dist = Math.sqrt(distSq) || 1;
          var force = ((radiusSq - distSq) / radiusSq) * 0.5 * dr;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
        p.x += p.vx * dr;
        p.y += p.vy * dr;
      }
      mouseNear = near;
    }
    function draw(time, dr, animate) {
      if (animate) update(time, dr);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
      var sizeMod = isSmall ? 0.7 : 1;
      var hoverSq = HOVER_RADIUS * HOVER_RADIUS;
      var twoPi = Math.PI * 2;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (hiddenIn(mode, p)) continue;
        var scale = 800 / (800 + p.z);
        if (scale < 0) continue;
        var a = p.alpha * scale * (0.85 + Math.sin(time * 0.002 + p.noiseSeed) * 0.15);
        a = a < 0 ? 0 : a > 1 ? 1 : a;
        var r = BASE[0], g = BASE[1], b = BASE[2];
        var dx = p.x - mouseX, dy = p.y - mouseY;
        var distSq = dx * dx + dy * dy;
        if (distSq < hoverSq) {
          var w = (1 - Math.sqrt(distSq) / HOVER_RADIUS) * 0.85;
          r = Math.round(BASE[0] + (HOVER[0] - BASE[0]) * w);
          g = Math.round(BASE[1] + (HOVER[1] - BASE[1]) * w);
          b = Math.round(BASE[2] + (HOVER[2] - BASE[2]) * w);
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.1, p.baseRadius * scale * sizeMod), 0, twoPi);
        ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
        ctx.fill();
      }
      updateCursor();
    }
    function tick(time, deltaTime) {
      draw(time * 1000, Math.min(gsap.ticker.deltaRatio(60), 3), true);
    }
    // --- Cursor ---------------------------------------------------------
    var cursorX = cursor ? gsap.quickTo(cursor, 'x', { duration: 0.18, ease: 'power3.out' }) : null;
    var cursorY = cursor ? gsap.quickTo(cursor, 'y', { duration: 0.18, ease: 'power3.out' }) : null;
    var cursorVisible = false;
    var pulseTween = cursorPulse
      ? gsap.fromTo(cursorPulse, { scale: 0.8, opacity: 0.9 }, {
          scale: 1.15, opacity: 0.35, duration: 1.1, ease: 'sine.inOut', repeat: -1, yoyo: true, paused: true
        })
      : null;
    function setLabel() {
      if (cursorLabel) cursorLabel.textContent = labels[mode] || '';
    }
    function updateCursor() {
      var show = !!cursor && finePointer.matches && mouseNear;
      if (show === cursorVisible) return;
      cursorVisible = show;
      // Systemcursor nur ausblenden, wenn der eigene Cursor sichtbar ist
      root.classList.toggle('is-cursor-active', show);
      gsap.to(cursor, { autoAlpha: show ? 1 : 0, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
      if (pulseTween) show ? pulseTween.play() : pulseTween.pause();
    }
    // --- Eingabe --------------------------------------------------------
    function localPoint(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    root.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var pt = localPoint(e);
      mouseX = pt.x;
      mouseY = pt.y;
      if (cursorX) {
        cursorX(e.clientX - 20);
        cursorY(e.clientY - 20);
      }
    });
    root.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') return;
      mouseX = mouseY = -10000;
      mouseNear = false;
      if (!running) draw(gsap.ticker.time * 1000, 1, false);
    });
    root.addEventListener('click', function (e) {
      var touchLike = !finePointer.matches;
      if (touchLike) {
        // Touch: kurzer Impuls an der Tippstelle, dann zurück zur Ruhe
        var pt = localPoint(e);
        mouseX = pt.x;
        mouseY = pt.y;
        clearTimeout(touchTimeout);
        touchTimeout = setTimeout(function () { mouseX = mouseY = -10000; }, 250);
      } else if (!mouseNear) {
        return;
      }
      nextMode();
    });
    function nextMode() {
      if (morph.t < MORPH_DURATION * 1.5) return; // laufenden Wechsel nicht unterbrechen
      morph.from = mode;
      mode = mode === 3 ? 1 : mode + 1;
      setLabel();
      if (reducedMotion.matches) {
        snapToTargets();
        return;
      }
      gsap.fromTo(morph, { t: 0 }, { t: MORPH_DURATION * 1.5, duration: MORPH_DURATION * 1.5, ease: 'none' });
    }
    // --- Reduzierte Bewegung: ruhiges Standbild, Klick wechselt die Form --
    function snapToTargets() {
      morph.t = MORPH_DURATION * 1.5;
      for (var i = 0; i < particles.length; i++) {
        var t = target(particles[i], mode, 0);
        particles[i].x = t.x;
        particles[i].y = t.y;
        particles[i].z = t.z;
        particles[i].vx = particles[i].vy = 0;
      }
      draw(0, 1, false);
    }
    // --- Start / Pause --------------------------------------------------
    function start() {
      if (running || reducedMotion.matches || !inView) return;
      running = true;
      gsap.ticker.add(tick);
    }
    function stop() {
      if (!running) return;
      running = false;
      gsap.ticker.remove(tick);
    }
    function applyMotionPreference() {
      if (reducedMotion.matches) {
        stop();
        snapToTargets();
      } else {
        start();
      }
    }
    function setInView(visible) {
      inView = visible;
      inView ? start() : stop();
    }
    // Außerhalb des Sichtbereichs pausieren
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        setInView(entries[0].isIntersecting);
      }).observe(root);
    }
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', applyMotionPreference);
    new ResizeObserver(resize).observe(root);
    resize();
    setLabel();
    applyMotionPreference();
    gsap.to(canvas, { opacity: 1, duration: 0.8, ease: 'power2.out' });
  }
  // GSAP wiederverwenden, wenn Webflow es schon lädt; nur sonst per CDN nachladen
  function init() {
    if (window.gsap) return boot();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js';
    s.onload = boot;
    document.head.appendChild(s);
  }
  // Start, sobald die Seite geladen ist und der Browser Luft hat: erster Seitenaufbau bleibt frei (LCP/TBT)
  function later() { (window.requestIdleCallback || function (f) { setTimeout(f, 1); })(init, { timeout: 1200 }); }
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later);
})();
