// Tooo Much Moxie: night and day, the motion layer, and the record that turns into the Table.
// Every part is optional. If a library is missing, the page still works as plain HTML.
(function () {
  var html = document.documentElement;

  // ---- Night and day ------------------------------------------------------
  // Night is the default. A visitor's pick is remembered on their device.
  var themeBtn = document.querySelector(".theme-btn");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  function theme() { return html.getAttribute("data-theme") === "day" ? "day" : "night"; }
  function showTheme() {
    if (!themeBtn) return;
    var day = theme() === "day";
    themeBtn.setAttribute("aria-pressed", day ? "true" : "false");
    themeBtn.setAttribute("aria-label", day ? "Switch to night mode" : "Switch to day mode");
  }
  showTheme();
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var next = theme() === "day" ? "night" : "day";
    if (next === "day") html.setAttribute("data-theme", "day"); else html.removeAttribute("data-theme");
    if (themeMeta) themeMeta.setAttribute("content", next === "day" ? "#f5efe2" : "#0c0b09");
    try { localStorage.setItem("tmm-theme", next); } catch (e) {}
    showTheme();
    document.dispatchEvent(new CustomEvent("tmm:theme", { detail: next }));
  });

  // ---- Who gets what --------------------------------------------------------
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  // Reduced motion: the CSS gives a still page with gentle fades. Nothing else runs.
  if (reduce || !gsap || !ST) return;
  gsap.registerPlugin(ST);
  if (window.SplitText) gsap.registerPlugin(window.SplitText);
  html.classList.add("gsap");

  var debug = location.hash === "#gl-debug";
  function note(msg) { if (debug) document.title = "3D: " + msg; }

  // ---- Section entrances ----------------------------------------------------
  // Headlines rise line by line; the cards under them rise one after another.
  document.querySelectorAll("section.door h2").forEach(function (h) {
    if (!window.SplitText) {
      gsap.from(h, { y: 40, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: h, start: "top 90%", once: true } });
      return;
    }
    window.SplitText.create(h, {
      type: "lines", mask: "lines", linesClass: "split-line", autoSplit: true,
      onSplit: function (self) {
        return gsap.from(self.lines, { yPercent: 110, duration: 1, ease: "power3.out", stagger: 0.08,
          scrollTrigger: { trigger: h, start: "top 90%", once: true } });
      }
    });
  });
  document.querySelectorAll(".reveal").forEach(function (el) {
    var kids = Array.prototype.filter.call(el.children, function (c) { return c.tagName !== "SCRIPT"; });
    var targets = kids.length > 1 ? kids : [el];
    gsap.from(targets, { y: 40, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, clearProps: "transform,opacity",
      scrollTrigger: { trigger: el, start: "top 88%", once: true } });
  });

  // ---- The 3D Table ---------------------------------------------------------
  var hero = document.querySelector(".hero");
  var photo = document.querySelector(".hero-photo");
  if (!hero) return;

  var mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
  var saveData = navigator.connection && navigator.connection.saveData;
  var lowEnd = (mem && mem < 4) || (cores && cores < 4) || saveData;
  var coarse = matchMedia("(pointer: coarse)").matches;
  var desktop = !coarse && innerWidth >= 900;

  function hasGL() {
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) || c.getContext("webgl", { failIfMajorPerformanceCaveat: true });
      if (!gl) return false;
      var lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      return true;
    } catch (e) { return false; }
  }
  if (lowEnd) { note("low-end device, photo hero"); return; }
  if (!hasGL()) { note("no webgl"); return; }

  // Where the words end, so the Table sits in the space beside them.
  function textRight() {
    var r = hero.getBoundingClientRect(), right = 0;
    hero.querySelectorAll(".hero-inner h1, .tagline, .stats, .cta").forEach(function (el) {
      var b = el.getBoundingClientRect();
      if (el.classList.contains("cta")) {
        Array.prototype.forEach.call(el.children, function (k) { right = Math.max(right, k.getBoundingClientRect().right); });
      } else if (el.tagName === "H1") {
        el.querySelectorAll(".w").forEach(function (k) { right = Math.max(right, k.getBoundingClientRect().right); });
      } else { right = Math.max(right, b.right); }
    });
    return r.width ? (right - r.left) / r.width : 0.56;
  }

  var started = false;
  function load() {
    if (started) return;
    started = true;
    note("loading");
    var url = new URL("assets/js/table-scene.js", document.baseURI).href;
    import(url).then(function (mod) {
      var canvas = document.createElement("canvas");
      canvas.className = "hero-gl";
      canvas.setAttribute("aria-hidden", "true");
      hero.insertBefore(canvas, hero.querySelector(".hero-inner"));
      var scene;
      try { scene = mod.start(canvas, { theme: theme(), textRight: textRight() }); }
      catch (e) { canvas.remove(); note("could not start, photo hero"); return; }
      html.classList.add("gl");
      note("running");
      run(scene, canvas);
    }).catch(function () { note("could not load, photo hero"); });
  }

  function run(scene, canvas) {
    var state = { p: 0 };
    function apply() { scene.setProgress(state.p); }
    gsap.to(canvas, { opacity: 1, duration: 1.4, ease: "expo.out" });

    document.addEventListener("tmm:theme", function (e) { scene.setTheme(e.detail); });
    addEventListener("resize", function () { scene.setTextRight(textRight()); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { scene.setTextRight(textRight()); });

    // Tap or click the hero to spin the record.
    hero.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a, button")) return;
      scene.kick();
    });

    // One loop for everything: GSAP's ticker drives the smooth scroll and the 3D frame.
    var visible = true;
    function frame(time, dtMs) { if (visible) scene.tick((dtMs || 16) / 1000); }
    gsap.ticker.add(frame);
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }, { threshold: 0 }).observe(hero);

    var headerH = (document.querySelector("header") || {}).offsetHeight || 56;
    var atTop = scrollY < 40;
    if (!atTop) {
      // Opened part way down the page: show the finished Table, no pinning.
      scene.jump(1);
      if (photo) photo.style.opacity = "0.22";
      return;
    }
    if (desktop && window.Lenis) {
      // Desktop: smooth scroll on the same loop.
      var lenis = new window.Lenis({ autoRaf: false, lerp: 0.1, smoothWheel: true });
      lenis.on("scroll", ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      document.addEventListener("click", function (e) {
        var a = e.target.closest('a[href^="#"]');
        if (!a) return;
        var id = a.getAttribute("href");
        var target = id === "#top" ? 0 : document.querySelector(id);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -(headerH + 8), duration: 1.2 });
        if (history.pushState) history.pushState(null, "", id);
      });
    }
    // The hero holds still while the record turns into the Table. Scroll back and it turns back.
    if (!desktop) ST.config({ ignoreMobileResize: true });
    var tl = gsap.timeline({
      scrollTrigger: { trigger: hero, start: "top top+=" + headerH, end: "+=" + (desktop ? 1400 : 900), pin: true, scrub: desktop ? 1.2 : 0.8, anticipatePin: 1 }
    });
    tl.to(state, { p: 1, duration: 1, ease: "none", onUpdate: apply }, 0);
    if (photo) tl.to(photo, { opacity: 0.22, duration: 0.35, ease: "none" }, 0);
  }

  // The 3D loads after the page has painted, and only when the hero is on screen.
  function whenReady() {
    var io = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      io.disconnect();
      (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(load, { timeout: 1500 });
    });
    io.observe(hero);
  }
  if (document.readyState === "complete") whenReady(); else addEventListener("load", whenReady);
})();
