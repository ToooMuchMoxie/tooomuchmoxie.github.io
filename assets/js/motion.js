// Tooo Much Moxie: night and day, and the motion layer.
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

  // ---- Smooth scroll on desktop ---------------------------------------------
  var mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
  var saveData = navigator.connection && navigator.connection.saveData;
  var lowEnd = (mem && mem < 4) || (cores && cores < 4) || saveData;
  var desktop = !matchMedia("(pointer: coarse)").matches && innerWidth >= 900;
  if (!desktop || lowEnd || !window.Lenis) return;
  var headerH = (document.querySelector("header") || {}).offsetHeight || 56;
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
})();
