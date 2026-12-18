/*
 * THE PEAK LAB – Data-Science-Teaser (Webflow + GSAP)
 *
 * Variante der Data-Intelligence-Animation für den Teaser auf der Startseite:
 * Das Dreieck steht ruhig; laufend lösen sich einzelne Partikel und fliegen in
 * Richtung Kamera (oder in die Tiefe). Echte Perspektive und eine leicht schwebende
 * Kamera erzeugen Tiefe im Bild. Mit der Maus über dem Dreieck werden die Partikel
 * etwas größer (20 %) und weichen leicht aus (nur Geräte mit Maus).
 *
 * Erwartete Webflow-Struktur:
 *   Eltern-Element (position: relative)
 *     div.ds-anim [data-ds-anim]    ← füllt das Eltern-Element absolut aus; Hintergrundfarbe per CSS
 *       Embed (dieses Script, ausgeblendet)
 *
 * Optionale Attribute am Container:
 *   data-particles      ← Partikel im Dreieck, Desktop (Standard 1500)
 *   data-stars          ← kleine, langsam driftende Hintergrund-Sterne, Desktop (Standard 450)
 *   data-fly-rate       ← sich lösende Partikel pro Sekunde (Standard 7)
 *   data-offset-top     ← freier Bereich oben (Standard 144 px; "5%" = Anteil der Höhe)
 *   data-scale          ← Dreiecksgröße relativ zur Höhe darunter (Standard 0.55)
 *   data-offset-right   ← zusätzlicher Abstand nach rechts (Standard 48 px; "5%" = Anteil der Breite)
 *
 * Nutzt Webflows GSAP, falls aktiviert; sonst wird GSAP per CDN nachgeladen.
 */
(function () {
  function boot() {
    if (!window.gsap) return;
    var roots = document.querySelectorAll('[data-ds-anim]');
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
    if (root.hasAttribute('data-ds-ready')) return; // schon gestartet
    root.setAttribute('data-ds-ready', '');
    var gsap = window.gsap;
    var canvas = root.querySelector('canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'ds-anim-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      root.insertBefore(canvas, root.firstChild);
    }
    var ctx = canvas.getContext('2d');
    var triangleCount = num(root, 'data-particles', 1500);
    var starCount = num(root, 'data-stars', 450);
    var flyRate = num(root, 'data-fly-rate', 7);
    var offsetTop = length(root, 'data-offset-top', 144);
    var scaleFactor = num(root, 'data-scale', 0.55);
    var offsetRight = length(root, 'data-offset-right', 48);
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var BG = getComputedStyle(root).backgroundColor;
    if (!BG || BG === 'rgba(0, 0, 0, 0)' || BG === 'transparent') BG = '#232729';
    var TEAL = '#13FFCB', BLUE = '#6A8BFF', WHITE = '#ffffff';
    var FOCAL = 800;          // Brennweite der Kamera: kleiner = stärkere Perspektive
    var FADE_IN = 800;
    var RETURN_FADE = 900;    // zurückkehrende Partikel blenden am Dreieck wieder ein
    var HOVER_RADIUS = 120;   // Wirkungsradius der Maus in px
    var HOVER_PUSH = 14;      // maximales Ausweichen in px
    var HOVER_GROW = 0.2;     // Vergrößerung direkt unter der Maus
    var width = 0, height = 0, dpr = 1;
    var isSmall = false;
    var triangle = [];        // ruhende Partikel, einmal nach Tiefe sortiert
    var stars = [];
    var flyers = [];          // gerade fliegende Partikel
    var stage = { cx: 0, cy: 0, size: 0 };
    var cam = { x: 0, y: 0 };
    var spawnDebt = 0;
    var lastTime = 0;
    var bootTime = 0;
    var running = false;
    var inView = true;
    var hoverCapable = window.matchMedia('(hover: hover) and (pointer: fine)');
    var pointer = { cx: 0, cy: 0, inside: false, x: 0, y: 0 };
    function pickColor() {
      var r = Math.random();
      return r > 0.85 ? TEAL : r > 0.75 ? BLUE : WHITE;
    }
    // --- Partikel -------------------------------------------------------
    function makeStar() {
      // Kleine Sterne wie in der Data-Intelligence-Animation, die langsam umherdriften.
      // Leicht unterschiedliche Tiefe: tiefere driften langsamer und verschieben sich bei Kamerabewegung weniger (Parallaxe)
      var ang = Math.random() * Math.PI * 2;
      var speed = (0.3 + Math.random() * 0.7) * 0.000008; // Anteil der Fläche pro ms (~3–10 px/s)
      return {
        nx: Math.random() * 1.1 - 0.05, ny: Math.random() * 1.1 - 0.05,
        vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        z: Math.random() * 500,
        radius: Math.random() * 1.8 + 0.6,
        alpha: Math.random() * 0.25 + 0.1,
        color: pickColor(),
        seed: Math.random() * 1000,
        born: Math.random() * 500
      };
    }
    function driftStars(dt) {
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var depth = FOCAL / (FOCAL + st.z);
        st.nx += st.vx * dt * depth;
        st.ny += st.vy * dt * depth;
        // am Rand auf der Gegenseite wieder hereinkommen
        if (st.nx < -0.05) st.nx += 1.1; else if (st.nx > 1.05) st.nx -= 1.1;
        if (st.ny < -0.05) st.ny += 1.1; else if (st.ny > 1.05) st.ny -= 1.1;
      }
    }
    function makeTriangleParticle() {
      var p = { seed: Math.random() * 1000, born: Math.random() * 500, flying: false, back: 0, hx: 0, hy: 0, hg: 0 };
      var r = Math.random();
      var big = Math.pow(Math.random(), 3);
      if (r > 0.85) { p.color = TEAL; p.radius = big * 3.5 + 1.5; }
      else if (r > 0.75) { p.color = BLUE; p.radius = big * 4.5 + 1.8; }
      else { p.color = WHITE; p.radius = big * 4.5 + 1.0; }
      p.alpha = Math.random() * 0.75 + 0.25;
      var ax = -0.5, ay = 0.5, bx = 0.5, by = 0.5, qx = 0.5, qy = -0.5;
      var placement = Math.random();
      p.scatterX = p.scatterY = 0;
      if (placement < 0.6) {
        var s = Math.sqrt(Math.random()), t = Math.random();
        p.ux = (1 - s) * ax + s * (1 - t) * bx + s * t * qx;
        p.uy = (1 - s) * ay + s * (1 - t) * by + s * t * qy;
      } else {
        var edge = Math.floor(Math.random() * 3), e = Math.random();
        var sx = [ax, bx, qx][edge], sy = [ay, by, qy][edge];
        var ex = [bx, qx, ax][edge], ey = [by, qy, ay][edge];
        p.ux = sx + (ex - sx) * e;
        p.uy = sy + (ey - sy) * e;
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
      var s = Math.floor(starCount * factor), t = Math.floor(triangleCount * factor);
      if (stars.length === s && triangle.length === t) return;
      stars = [];
      for (var i = 0; i < s; i++) stars.push(makeStar());
      stars.sort(function (a, b) { return b.z - a.z; }); // hinten zuerst zeichnen (Tiefe bleibt fest)
      triangle = [];
      for (var j = 0; j < t; j++) triangle.push(makeTriangleParticle());
      triangle.sort(function (a, b) { return b.lz - a.lz; });
      flyers = [];
    }
    // --- Layout ---------------------------------------------------------
    function updateStage() {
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
      updateStage();
      setupParticles();
      draw(now(), 16, false);
    }
    // --- Kamera ---------------------------------------------------------
    // Fluchtpunkt = Mitte des Dreiecks. Die Ebene des Dreiecks (z = 0) bleibt unverändert an Ort und Stelle;
    // näheres wird größer und wandert nach außen, tieferes rückt zusammen.
    function project(x, y, z, out) {
      var s = FOCAL / (FOCAL + z);
      out.s = s;
      out.x = stage.cx + (x - stage.cx) * s + cam.x * (1 - s);
      out.y = stage.cy + (y - stage.cy) * s + cam.y * (1 - s);
      return out;
    }
    // --- Flug -----------------------------------------------------------
    function launch(time) {
      // ein zufälliges ruhendes Partikel ablösen
      for (var tries = 0; tries < 6; tries++) {
        var p = triangle[(Math.random() * triangle.length) | 0];
        if (!p || p.flying || time < p.back) continue;
        var hx = stage.cx + p.ux * stage.size + p.scatterX;
        var hy = stage.cy + p.uy * stage.size + p.scatterY;
        // Richtung: vom Dreieckszentrum weg, mit Streuung
        var ang = Math.atan2(hy - stage.cy, hx - stage.cx) + (Math.random() - 0.5) * 1.6;
        var toCamera = Math.random() < 0.75; // meist Richtung Kamera, manche in die Tiefe
        var speed = 0.008 + Math.random() * 0.025;
        p.flying = true;
        hx += p.hx; hy += p.hy; // vom aktuellen (ggf. ausgewichenen) Platz starten
        p.hx = p.hy = p.hg = 0;
        flyers.push({
          p: p,
          x: hx, y: hy, z: p.lz,
          vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed - 0.01,
          vz: toCamera ? -(0.07 + Math.random() * 0.12) : (0.06 + Math.random() * 0.1),
          start: time,
          px: null, py: null
        });
        return;
      }
    }
    function updateFlyers(time, dt) {
      var rate = isSmall ? flyRate * 0.6 : flyRate;
      spawnDebt += rate * dt / 1000;
      var maxFlyers = isSmall ? 30 : 70;
      while (spawnDebt >= 1) {
        spawnDebt -= 1;
        if (flyers.length < maxFlyers) launch(time);
      }
      for (var i = flyers.length - 1; i >= 0; i--) {
        var f = flyers[i];
        var age = time - f.start;
        // langsam lösen, dann beschleunigen
        var accel = Math.min(1, age / 1600);
        accel = accel * accel;
        f.x += f.vx * dt * (0.3 + accel);
        f.y += f.vy * dt * (0.3 + accel);
        f.z += f.vz * dt * accel;
        var gone = f.z < -FOCAL * 0.9 || f.z > 2400 || age > 16000;
        if (gone) {
          f.p.flying = false;
          f.p.back = time + 400 + Math.random() * 1200; // kurze Pause, dann blendet es am Dreieck wieder ein
          f.p.returnAt = f.p.back;
          flyers.splice(i, 1);
        }
      }
    }
    // --- Rendering ------------------------------------------------------
    function now() {
      return gsap.ticker.time * 1000;
    }
    var pt = { x: 0, y: 0, s: 1 };
    function draw(time, dt, animate) {
      if (animate) {
        cam.x = Math.sin(time * 0.00021) * 26;
        cam.y = Math.cos(time * 0.00017) * 14;
        updateFlyers(time, dt);
        driftStars(dt);
      }
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, width, height);
      var still = !animate;
      var age = time - bootTime;
      var sizeMod = isSmall ? 0.5 : 1;
      var twoPi = Math.PI * 2;
      var a, i, p;
      // 1) Kleine Sterne im Hintergrund (Helligkeit und Funkeln wie in der Data-Intelligence-Animation)
      for (i = 0; i < stars.length; i++) {
        p = stars[i];
        project(p.nx * width, p.ny * height, p.z, pt);
        if (pt.s <= 0) continue;
        a = p.alpha * Math.min(1, Math.max(0, age - p.born) / FADE_IN);
        a *= still ? 0.6 : 0.6 + Math.sin(time * 0.002 + p.seed * 10) * 0.4;
        if (a <= 0.01) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.4, p.radius * (0.75 + 0.25 * pt.s) * sizeMod), 0, twoPi);
        ctx.fill();
      }
      // 2) Ruhendes Dreieck (minimales Schweben; unter der Maus größer und leicht ausweichend)
      var hovering = false;
      if (!still && pointer.inside && hoverCapable.matches) {
        var rect = root.getBoundingClientRect(); // jedes Bild neu, damit Scrollen ohne Mausbewegung stimmt
        pointer.x = pointer.cx - rect.left;
        pointer.y = pointer.cy - rect.top;
        hovering = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= width && pointer.y <= height;
      }
      var ease = Math.min(1, dt * 0.008); // weiches Hinein- und Zurückgleiten
      var hr2 = HOVER_RADIUS * HOVER_RADIUS;
      for (i = 0; i < triangle.length; i++) {
        p = triangle[i];
        if (p.flying) continue;
        var fx = still ? 0 : Math.sin(time * 0.0008 + p.seed) * 2;
        var fy = still ? 0 : Math.cos(time * 0.0008 + p.seed) * 2;
        project(stage.cx + p.ux * stage.size + p.scatterX + fx, stage.cy + p.uy * stage.size + p.scatterY + fy, p.lz, pt);
        var tx = 0, ty = 0, tg = 0;
        if (hovering) {
          var mdx = pt.x - pointer.x, mdy = pt.y - pointer.y, md2 = mdx * mdx + mdy * mdy;
          if (md2 < hr2) {
            var md = Math.sqrt(md2) || 1;
            var k = 1 - md / HOVER_RADIUS;
            k = k * k * (3 - 2 * k); // weicher Rand
            tg = k;
            tx = mdx / md * HOVER_PUSH * k;
            ty = mdy / md * HOVER_PUSH * k;
          }
        }
        if (!still) {
          p.hx += (tx - p.hx) * ease;
          p.hy += (ty - p.hy) * ease;
          p.hg += (tg - p.hg) * ease;
        }
        pt.x += p.hx; pt.y += p.hy;
        a = p.alpha * pt.s * Math.min(1, Math.max(0, age - p.born) / FADE_IN);
        if (p.returnAt) a *= Math.min(1, Math.max(0, time - p.returnAt) / RETURN_FADE);
        a *= still ? 0.6 : 0.6 + Math.sin(time * 0.002 + p.seed * 10) * 0.4;
        if (a <= 0.01) continue;
        ctx.globalAlpha = a > 1 ? 1 : a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.1, p.radius * pt.s * sizeMod * (1 + HOVER_GROW * p.hg)), 0, twoPi);
        ctx.fill();
      }
      // 3) Fliegende Partikel: hinten zuerst, nahe mit Bewegungsspur
      if (flyers.length) {
        flyers.sort(function (m, n) { return n.z - m.z; });
        ctx.lineCap = 'round';
        for (i = 0; i < flyers.length; i++) {
          var f = flyers[i];
          p = f.p;
          project(f.x, f.y, f.z, pt);
          if (pt.s <= 0) continue;
          var r = Math.max(0.2, p.radius * pt.s * sizeMod);
          // nahe der Kamera ausblenden, in der Tiefe verblassen
          var nearFade = pt.s > 2.5 ? Math.max(0, 1 - (pt.s - 2.5) / 4) : 1;
          var farFade = pt.s < 1 ? Math.max(0, (pt.s - 0.3) / 0.7) : 1;
          a = Math.max(p.alpha, 0.5) * nearFade * farFade;
          a *= 0.75 + Math.sin(time * 0.002 + p.seed * 10) * 0.25;
          if (a > 0.01) {
            ctx.globalAlpha = a > 1 ? 1 : a;
            if (f.px !== null && pt.s > 1.15) {
              // Bewegungsspur: verstärkt den Eindruck von Geschwindigkeit und Tiefe
              ctx.strokeStyle = p.color;
              ctx.lineWidth = r * 1.6;
              ctx.beginPath();
              ctx.moveTo(f.px, f.py);
              ctx.lineTo(pt.x, pt.y);
              ctx.stroke();
            }
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r, 0, twoPi);
            ctx.fill();
          }
          f.px = pt.x; f.py = pt.y;
        }
      }
      ctx.globalAlpha = 1;
    }
    function tick() {
      var time = now();
      var dt = lastTime ? Math.min(time - lastTime, 50) : 16;
      lastTime = time;
      draw(time, dt, true);
    }
    // --- Start / Pause --------------------------------------------------
    function start() {
      if (running || reducedMotion.matches || !inView) return;
      running = true;
      lastTime = 0;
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
        flyers.forEach(function (f) { f.p.flying = false; });
        flyers = [];
        bootTime = now() - FADE_IN - 500; // Standbild ohne Einblenden
        draw(now(), 16, false);
      } else {
        start();
      }
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[0].isIntersecting;
        inView ? start() : stop();
      }).observe(root);
    }
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', applyMotionPreference);
    // Maus auf Fensterebene verfolgen: der Teaser-Text liegt über dem Canvas und würde Events abfangen
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      pointer.cx = e.clientX; pointer.cy = e.clientY; pointer.inside = true;
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () { pointer.inside = false; });
    bootTime = now();
    new ResizeObserver(resize).observe(root);
    resize();
    applyMotionPreference();
  }
  function init() {
    if (window.gsap) return boot();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js';
    s.onload = boot;
    document.head.appendChild(s);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
