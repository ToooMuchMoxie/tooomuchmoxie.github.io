// Gold dust wherever someone taps, clicks or drags a finger.
// A light 2D overlay, so it works on every phone and computer,
// with or without the 3D scene.
(function () {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var c = document.createElement("canvas");
  c.id = "sparkle";
  c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  var g = c.getContext("2d");
  if (!g) return;

  var dpr = 1, W = 0, H = 0;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  addEventListener("resize", size);

  // One soft gold glow, drawn once and stamped for every grain.
  var sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  var sg = sprite.getContext("2d");
  var grad = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,246,214,1)");
  grad.addColorStop(0.18, "rgba(240,201,102,.95)");
  grad.addColorStop(0.45, "rgba(201,162,39,.45)");
  grad.addColorStop(1, "rgba(201,162,39,0)");
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 64, 64);
  // Day mode: a deeper gold that still shows on a light page.
  var daySprite = document.createElement("canvas");
  daySprite.width = daySprite.height = 64;
  var dg = daySprite.getContext("2d");
  var dgrad = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  dgrad.addColorStop(0, "rgba(255,236,170,1)");
  dgrad.addColorStop(0.2, "rgba(201,150,30,.95)");
  dgrad.addColorStop(0.5, "rgba(150,104,40,.4)");
  dgrad.addColorStop(1, "rgba(150,104,40,0)");
  dg.fillStyle = dgrad;
  dg.fillRect(0, 0, 64, 64);
  function isDay() { return document.documentElement.getAttribute("data-theme") === "day"; }

  var MAX = 900, parts = [], running = false, last = 0;
  var small = Math.min(innerWidth, innerHeight) < 700;

  function burst(x, y, n, power) {
    for (var i = 0; i < n; i++) {
      if (parts.length >= MAX) parts.shift();
      var a = Math.random() * Math.PI * 2;
      var sp = (0.6 + Math.random() * 3.4) * power;
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2 * power,
        life: 0, max: 0.7 + Math.random() * 0.9,
        s: 3 + Math.random() * (small ? 9 : 12),
        tw: Math.random() * 6.28
      });
    }
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  }

  function tick(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    g.clearRect(0, 0, W, H);
    var day = isDay(), img = day ? daySprite : sprite;
    g.globalCompositeOperation = day ? "source-over" : "lighter";
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vx *= 0.965; p.vy = p.vy * 0.965 + 6 * dt; // slows down, then drifts down like dust
      p.x += p.vx * 60 * dt; p.y += p.vy * 60 * dt;
      var k = 1 - p.life / p.max;
      var flicker = 0.7 + 0.3 * Math.sin(now / 70 + p.tw);
      var s = p.s * (0.4 + 0.6 * k);
      g.globalAlpha = k * k * flicker;
      g.drawImage(img, p.x - s, p.y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; g.clearRect(0, 0, W, H); }
  }

  // Every tap or click: a burst.
  addEventListener("pointerdown", function (e) {
    burst(e.clientX, e.clientY, small ? 38 : 56, 1);
  }, { passive: true });

  // Dragging a finger (or the mouse with the button down) leaves a trail.
  var lastTrail = 0;
  function trail(x, y) {
    var t = performance.now();
    if (t - lastTrail < 28) return;
    lastTrail = t;
    burst(x, y, small ? 5 : 7, 0.45);
  }
  addEventListener("touchmove", function (e) {
    var t = e.touches && e.touches[0];
    if (t) trail(t.clientX, t.clientY);
  }, { passive: true });
  addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse" && e.buttons) trail(e.clientX, e.clientY);
  }, { passive: true });
})();
