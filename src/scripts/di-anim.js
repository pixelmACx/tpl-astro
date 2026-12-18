/*
 * THE PEAK LAB – Data-Intelligence-Hintergrund (Webflow + GSAP)
 *
 * Erwartete Webflow-Struktur:
 *   Eltern-Element (position: relative)
 *     div.di-anim [data-di-anim]    ← füllt das Eltern-Element absolut aus; Hintergrundfarbe per CSS
 *       Embed (dieses Script, ausgeblendet)
 * Mehrere Container pro Seite sind möglich.
 *
 * Optionale Attribute am Container:
 *   data-particles      ← Partikel im Dreieck, Desktop (Standard 1500)
 *   data-stars          ← Hintergrund-Sterne, Desktop (Standard 450)
 *   data-offset-top     ← freier Bereich oben, z. B. für die Navigation (Standard 144 px; "5%" = Anteil der Höhe)
 *   data-scale          ← Dreiecksgröße relativ zur Höhe darunter (Standard 0.55)
 *   data-offset-right   ← zusätzlicher Abstand nach rechts (Standard 48 px; "5%" = Anteil der Breite)
 *
 * Nutzt Webflows GSAP, falls aktiviert; sonst wird GSAP per CDN nachgeladen.
 */
(function () {
  function boot() {
    if (!window.gsap) return;
    var roots = document.querySelectorAll('[data-di-anim]');
    for (var i = 0; i < roots.length; i++) setup(roots[i]);
  }
  function num(root, name, fallback) {
    var v = parseFloat(root.getAttribute(name));
    return isNaN(v) ? fallback : v;
  }
  // Abstand in px oder als Prozentwert ("5%") relativ zu einer Bezugsgröße
  function length(root, name, fallback) {
    var raw = (root.getAttribute(name) || '').trim();
    var v = parseFloat(raw);
    if (isNaN(v)) return function () { return fallback; };
    if (raw.charAt(raw.length - 1) === '%') return function (base) { return base * v / 100; };
    return function () { return v; };
  }
  function setup(root) {
    if (root.hasAttribute('data-di-ready')) return; // schon gestartet (z. B. Script doppelt eingebunden)
    root.setAttribute('data-di-ready', '');
    var gsap = window.gsap;
    var canvas = root.querySelector('canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'di-anim-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      root.insertBefore(canvas, root.firstChild);
    }
    // Transparentes Canvas: beim Leeren durch Größenänderung erscheint der Container-Hintergrund statt Schwarz
    var ctx = canvas.getContext('2d');
    var triangleCount = num(root, 'data-particles', 1500);
    var starCount = num(root, 'data-stars', 450);
    var offsetTop = length(root, 'data-offset-top', 144);
    var scaleFactor = num(root, 'data-scale', 0.55);
    var offsetRight = length(root, 'data-offset-right', 48);
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var BG = getComputedStyle(root).backgroundColor;
    if (!BG || BG === 'rgba(0, 0, 0, 0)' || BG === 'transparent') BG = '#232729';
    var TEAL = '#13FFCB', BLUE = '#6A8BFF', WHITE = '#ffffff', CORAL = '#FF6A78';
    var HOVER_RADIUS = 80;
    var FADE_IN = 800;
    var width = 0, height = 0, dpr = 1;
    var isSmall = false;
    var particles = [];
    var stage = { cx: 0, cy: 0, size: 0 };
    var clicks = [];
    var clientX = -1e4, clientY = -1e4, hasPointer = false;
    var mouseX = -1e4, mouseY = -1e4;
    var lastTouch = 0;
    var bootTime = 0;
    var running = false;
    var inView = true;
    // --- Partikel -------------------------------------------------------
    function pickColor() {
      var r = Math.random();
      return r > 0.85 ? TEAL : r > 0.75 ? BLUE : WHITE;
    }
    function makeStar() {
      return {
        star: true,
        nx: Math.random(), ny: Math.random(), // relativ zur Fläche → passt sich Größenänderungen an
        z: (Math.random() - 0.5) * 1000,
        radius: Math.random() * 1.8 + 0.2,
        alpha: Math.random() * 0.25 + 0.1,
        color: pickColor(),
        seed: Math.random() * 1000,
        born: Math.random() * 500
      };
    }
    function makeTriangleParticle() {
      var p = { star: false, seed: Math.random() * 1000, born: Math.random() * 500 };
      var r = Math.random();
      var big = Math.pow(Math.random(), 3);
      if (r > 0.85) { p.color = TEAL; p.radius = big * 3.5 + 1.5; }
      else if (r > 0.75) { p.color = BLUE; p.radius = big * 4.5 + 1.8; }
      else { p.color = WHITE; p.radius = big * 4.5 + 1.0; }
      p.alpha = Math.random() * 0.75 + 0.25;
      // Position im Dreieck in Einheiten der Dreiecksgröße (−0.5 … 0.5), einmalig berechnet
      var ax = -0.5, ay = 0.5, bx = 0.5, by = 0.5, qx = 0.5, qy = -0.5;
      var placement = Math.random();
      if (placement < 0.6) {
        var s = Math.sqrt(Math.random()), t = Math.random();
        p.ux = (1 - s) * ax + s * (1 - t) * bx + s * t * qx;
        p.uy = (1 - s) * ay + s * (1 - t) * by + s * t * qy;
        p.scatterX = p.scatterY = 0;
      } else {
        var edge = Math.floor(Math.random() * 3), e = Math.random();
        var sx = [ax, bx, qx][edge], sy = [ay, by, qy][edge];
        var ex = [bx, qx, ax][edge], ey = [by, qy, ay][edge];
        p.ux = sx + (ex - sx) * e;
        p.uy = sy + (ey - sy) * e;
        p.scatterX = p.scatterY = 0;
        if (placement >= 0.98) {
          var mag = Math.pow(Math.random(), 3) * 8 + 1, ang = Math.random() * Math.PI * 2;
          p.scatterX = Math.cos(ang) * mag;
          p.scatterY = Math.sin(ang) * mag;
        }
      }
      p.lz = (Math.random() - 0.5) * 60;
      return p;
    }
    function setupParticles() {
      var factor = isSmall ? 0.7 : 1;
      var stars = Math.floor(starCount * factor), tris = Math.floor(triangleCount * factor);
      if (particles.length === stars + tris) return;
      particles = [];
      for (var i = 0; i < stars; i++) particles.push(makeStar());
      for (var j = 0; j < tris; j++) {
        var p = makeTriangleParticle();
        // Direkt an der Zielposition starten, damit nichts einfliegt
        p.x = stage.cx + p.ux * stage.size + p.scatterX;
        p.y = stage.cy + p.uy * stage.size + p.scatterY;
        p.z = p.lz;
        particles.push(p);
      }
      // Tiefe ändert sich durch die minimale Neigung kaum → einmal sortieren statt in jedem Bild
      particles.sort(function (a, b) { return a.z - b.z; });
    }
    // --- Layout ---------------------------------------------------------
    function updateStage() {
      // Rechtsbündig in der zentrierten, max. 1600px breiten Stage, freier Bereich oben (Standard 9rem)
      var stageRight = width > 1600 ? (width + 1600) / 2 : width;
      var padding = Math.min(width * 0.05, 80);
      var top = offsetTop(height);
      var avail = Math.max(0, height - top);
      stage.size = Math.min(width, avail) * scaleFactor;
      stage.cx = stageRight - padding - stage.size / 2 - offsetRight(width);
      stage.cy = top + avail * 0.5;
    }
    function resize() {
      var rect = root.getBoundingClientRect();
      var w = Math.round(rect.width), h = Math.round(rect.height);
      if (!w || !h || (w === width && h === height)) return;
      width = w; height = h;
      dpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2); // Handy: weniger Pixel, gleiche Optik
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      isSmall = w <= 767;
      // Kein Neustart: Dreieck gleitet an die neue Position, Sterne skalieren mit
      updateStage();
      setupParticles();
      draw(now(), 1, false);
    }
    // --- Rendering ------------------------------------------------------
    function now() {
      return gsap.ticker.time * 1000;
    }
    function updatePointer() {
      if (!hasPointer) { mouseX = mouseY = -1e4; return; }
      var rect = canvas.getBoundingClientRect(); // einmal pro Bild statt bei jeder Mausbewegung
      mouseX = clientX - rect.left;
      mouseY = clientY - rect.top;
    }
    function draw(time, dr, animate) {
      if (animate) updatePointer();
      clicks = clicks.filter(function (c) { return time - c.start < c.duration; });
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, width, height);
      var still = !animate;
      var easing = 1 - Math.pow(1 - 0.08, dr);
      var tiltX = still ? 0 : Math.sin(time * 0.0002) * 0.03;
      var tiltY = still ? 0 : Math.cos(time * 0.0001) * 0.03;
      var cosX = Math.cos(tiltX), sinX = Math.sin(tiltX), cosY = Math.cos(tiltY), sinY = Math.sin(tiltY);
      var hoverSq = HOVER_RADIUS * HOVER_RADIUS;
      var sizeMod = isSmall ? 0.5 : 1;
      var clickRadius = isSmall ? 40 : 250;
      var clickRadiusSq = clickRadius * clickRadius;
      var push = isSmall ? 6 : 40;
      var grid = isSmall ? 10 : 20;
      var twoPi = Math.PI * 2;
      var age = time - bootTime;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        var color = p.color;
        var x, y, z;
        if (p.star) {
          x = p.nx * width;
          y = p.ny * height;
          z = p.z;
        } else {
          if (animate) {
            var lx = p.ux * stage.size + p.scatterX + Math.sin(time * 0.0008 + p.seed) * 3;
            var ly = p.uy * stage.size + p.scatterY + Math.cos(time * 0.0008 + p.seed) * 3;
            var ry = ly * cosX - p.lz * sinX;
            var rz = ly * sinX + p.lz * cosX;
            var tx = stage.cx + lx * cosY + rz * sinY;
            var ty = stage.cy + ry;
            var tz = -lx * sinY + rz * cosY;
            // Maus schiebt Partikel sanft beiseite
            var dmx = tx - mouseX, dmy = ty - mouseY;
            var dm = dmx * dmx + dmy * dmy;
            if (dm < hoverSq) {
              var f = (hoverSq - dm) / hoverSq;
              tx += dmx * f * 1.2;
              ty += dmy * f * 1.2;
            }
            // Klick: Partikel rasten kurz in ein Raster ein und färben sich Koralle
            var pushX = 0, pushY = 0, intensity = 0;
            for (var c = 0; c < clicks.length; c++) {
              var k = clicks[c];
              var dcx = tx - k.x, dcy = ty - k.y;
              var dc = dcx * dcx + dcy * dcy;
              if (dc >= clickRadiusSq) continue;
              var fade = Math.max(0, 1 - (time - k.start) / k.duration);
              var strength = Math.pow(1 - Math.sqrt(dc) / clickRadius, 1.5) * fade;
              var ang = Math.atan2(dcy, dcx);
              var px = tx + Math.cos(ang) * push * strength;
              var py = ty + Math.sin(ang) * push * strength;
              pushX += (Math.round(px / grid) * grid - tx) * fade;
              pushY += (Math.round(py / grid) * grid - ty) * fade;
              if (strength > intensity) intensity = strength;
            }
            tx += pushX;
            ty += pushY;
            if (intensity > 0.2) color = CORAL;
            p.x += (tx - p.x) * easing;
            p.y += (ty - p.y) * easing;
            p.z += (tz - p.z) * easing;
          } else if (reducedMotion.matches) {
            // Standbild: direkt an der Zielposition (auch nach Größenänderung)
            p.x = stage.cx + p.ux * stage.size + p.scatterX;
            p.y = stage.cy + p.uy * stage.size + p.scatterY;
            p.z = p.lz;
          }
          x = p.x; y = p.y; z = p.z;
        }
        var scale = 800 / (800 + z);
        if (scale < 0) continue;
        var a = p.alpha * scale;
        a *= Math.min(1, Math.max(0, age - p.born) / FADE_IN); // Einblenden beim Start
        a *= still ? 0.6 : 0.6 + Math.sin(time * 0.002 + p.seed * 10) * 0.4; // Funkeln (Standbild: mittlere Helligkeit)
        if (color === CORAL && a < 0.8) a = 0.8;
        if (a <= 0) continue;
        ctx.globalAlpha = a > 1 ? 1 : a;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.1, p.radius * scale * sizeMod), 0, twoPi);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    function tick() {
      draw(now(), Math.min(gsap.ticker.deltaRatio(60), 3), true);
    }
    // --- Eingabe --------------------------------------------------------
    window.addEventListener('mousemove', function (e) {
      if (Date.now() - lastTouch < 1500) return; // von Touch erzeugte Mausereignisse ignorieren
      clientX = e.clientX; clientY = e.clientY; hasPointer = true;
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () {
      if (Date.now() - lastTouch < 1500) return;
      hasPointer = false;
    });
    function onTouch(e) {
      lastTouch = Date.now();
      if (e.touches && e.touches[0]) {
        clientX = e.touches[0].clientX; clientY = e.touches[0].clientY; hasPointer = true;
      }
    }
    function onTouchEnd() {
      lastTouch = Date.now();
      hasPointer = false;
    }
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('click', function (e) {
      if (!running) return;
      var t = now();
      if (t - bootTime < 1000) return; // Klicks direkt nach dem Laden ignorieren
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left, y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return; // nur Klicks im Bereich der Animation
      clicks.push({ x: x, y: y, start: t, duration: isSmall ? 250 : 1500 });
    });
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
        bootTime = now() - FADE_IN - 500; // Standbild ohne Einblenden
        draw(now(), 1, false);
      } else {
        start();
      }
    }
    // Außerhalb des Sichtbereichs pausieren
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        inView ? start() : stop();
      }).observe(root);
    }
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', applyMotionPreference);
    bootTime = now();
    new ResizeObserver(resize).observe(root);
    resize();
    applyMotionPreference();
  }
  // GSAP wiederverwenden, wenn Webflow es schon lädt; nur sonst per CDN nachladen
  function init() {
    if (window.gsap) return boot();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js';
    s.onload = boot;
    document.head.appendChild(s);
  }
  // Start nach dem DOM-Aufbau: Webflows GSAP-Script am Body-Ende ist dann geladen
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
