/*
 * site.js: replaces the Webflow runtime (jQuery + webflow.js + IX3 interactions).
 *
 * Every animation below is a 1:1 port of the Webflow IX3 config that was published
 * on wouterboon.webflow.io (timings, eases, triggers). Webflow's numeric eases map to:
 *   0 none, 1 power1.in, 3 power1.inOut, 7 power3.in, 15 back.inOut, 28 sine.in
 * Requires: gsap, ScrollTrigger, SplitText (and lottie_light on the home page).
 */
(function () {
  "use strict";
  var gsap = window.gsap;
  var root = document.documentElement;
  if (!gsap) { root.classList.add("anim-ready"); return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canHover = window.matchMedia("(hover: hover)").matches;

  function split(el, type, opts) {
    var s = new SplitText(el, Object.assign({ type: type }, opts || {}));
    return type.indexOf("chars") > -1 ? s.chars : type.indexOf("words") > -1 ? s.words : s.lines;
  }

  /* ------------------------------------------------------------------ *
   * Global (every page)
   * ------------------------------------------------------------------ */

  // Animated gradient balls inside every button (t-c7f07c44 / t-7e01d91b), looping.
  function buttonBalls() {
    var b1 = $$(".button_gradient-ball.ball-1");
    var b2 = $$(".button_gradient-ball.ball-2");
    if (b1.length) {
      gsap.timeline({ repeat: -1 })
        .fromTo(b1, { xPercent: 0 }, { xPercent: 100, duration: 3, ease: "none" }, 0)
        .to(b1, { xPercent: 100, yPercent: -100, scale: 1.5, duration: 3, ease: "none" }, 3)
        .to(b1, { xPercent: 0, yPercent: -100, duration: 3, ease: "none" }, 6)
        .to(b1, { xPercent: 0, yPercent: 0, scale: 1, duration: 3, ease: "none" }, 9);
    }
    if (b2.length) {
      gsap.timeline({ repeat: -1 })
        .fromTo(b2, { xPercent: 0 }, { xPercent: -100, duration: 4, ease: "none" }, 0)
        .to(b2, { xPercent: -100, yPercent: -100, duration: 4, ease: "none" }, 4)
        .to(b2, { xPercent: -100, yPercent: 0, duration: 4, ease: "none" }, 8)
        .to(b2, { xPercent: 0, yPercent: 0, duration: 4, ease: "none" }, 12);
    }
  }

  // Button hover: gradient fades in, glow to 25%. Leave = reverse at 2x (t-91f21c21).
  function buttonHover() {
    $$(".button").forEach(function (btn) {
      var g = $$(".button_gradient", btn), glow = $$(".button_gradient-glow", btn);
      var tl = gsap.timeline({ paused: true })
        .fromTo(g, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power1.in" }, 0)
        .fromTo(glow, { opacity: 0 }, { opacity: 0.25, duration: 0.3, ease: "power1.in" }, 0);
      btn.addEventListener("mouseenter", function () { tl.timeScale(1).play(); });
      btn.addEventListener("mouseleave", function () { tl.timeScale(2).reverse(); });
    });
  }

  // Navbar link hover: letters roll up, the copy underneath rolls in (t-c95577cd).
  function navLinkHover() {
    $$(".navbar_link").forEach(function (link) {
      var t1 = $(".navbar_link-text._1", link), t2 = $(".navbar_link-text._2", link);
      if (!t1 || !t2) return;
      var c1 = split(t1, "chars"), c2 = split(t2, "chars");
      var tl = gsap.timeline({ paused: true })
        .fromTo(c1, { yPercent: 0 }, { yPercent: -100, duration: 0.2, stagger: 0.03, ease: "power1.in" }, 0)
        .fromTo(c2, { yPercent: 0 }, { yPercent: -100, duration: 0.2, stagger: 0.03, ease: "power1.in" }, 0);
      // text _2 sits at top:100% (CSS), so moving it -100% puts it exactly where _1 was.
      link.addEventListener("mouseenter", function () { tl.restart(); });
    });
  }

  // Mobile menu: hamburger toggles the links panel (t-d9022fc1, togglePlayReverse).
  function hamburger() {
    var wrap = $(".navbar_hamburger-wrap"), panel = $(".navbar_links-wrap");
    if (!wrap || !panel) return;
    var open = false, tl;
    var build = function () {
      tl = gsap.timeline({ paused: true })
        .set(panel, { display: "flex" }, 0)
        .fromTo(panel, { opacity: 0 }, { opacity: 1, duration: 0.33, ease: "power1.in", immediateRender: false }, 0)
        .fromTo(".navbar_hamburger-line._1", { y: 0 }, { y: 4, duration: 0.33, ease: "power1.in", immediateRender: false }, 0)
        .fromTo(".navbar_hamburger-line._2", { y: 0 }, { y: -4, duration: 0.33, ease: "power1.in", immediateRender: false }, 0);
    };
    build();
    wrap.style.cursor = "pointer";
    wrap.setAttribute("role", "button");
    wrap.setAttribute("aria-label", "Menu");
    wrap.setAttribute("tabindex", "0");
    var toggle = function () {
      open = !open;
      wrap.setAttribute("aria-expanded", String(open));
      open ? tl.play() : tl.reverse();
    };
    wrap.addEventListener("click", toggle);
    wrap.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    // Desktop never shows the hamburger; clear inline styles when crossing the breakpoint.
    var mq = window.matchMedia("(max-width: 991px)");
    var reset = function () {
      tl.pause(0); open = false;
      gsap.set([panel, ".navbar_hamburger-line"], { clearProps: "all" });
      build();
    };
    mq.addEventListener ? mq.addEventListener("change", reset) : mq.addListener(reset);
  }

  // Footer "Wouter™": letters rise when it scrolls into view (t-047f01ac).
  function footerBrand() {
    $$(".footer_brand").forEach(function (el) {
      var chars = split(el, "chars");
      var tl = gsap.timeline({ paused: true })
        .fromTo(chars, { opacity: 0, y: "5vw" }, { opacity: 1, y: "0vw", duration: 0.5, stagger: 0.05, ease: "back.inOut" });
      ScrollTrigger.create({
        trigger: el, start: "center bottom", end: "bottom top",
        onEnter: function () { tl.restart(); }, onEnterBack: function () { tl.restart(); },
        onLeave: function () { tl.reverse(); }, onLeaveBack: function () { tl.reverse(); }
      });
    });
  }

  // Images with [animation="scale"] zoom 1 -> 1.15 while scrolling past (t-a84f001b).
  function scrollScale() {
    $$('[animation="scale"]').forEach(function (img) {
      gsap.fromTo(img, { scale: 1 }, {
        scale: 1.15, ease: "power1.in",
        scrollTrigger: { trigger: img, start: "top bottom", end: "bottom top", scrub: 0.8 }
      });
    });
  }

  // FAQ accordions (t-8bc2d02d): click toggles answer height + plus/minus.
  function faq() {
    $$(".faq_accordion").forEach(function (acc) {
      var ans = $(".faq_answer-wrap", acc), line = $(".faq_button-line.is-second", acc);
      var tl = gsap.timeline({ paused: true });
      if (ans) tl.fromTo(ans, { height: 0 }, { height: "auto", duration: 0.33, ease: "power1.inOut" }, 0);
      if (line) tl.fromTo(line, { rotation: 90 }, { rotation: 0, duration: 0.33, ease: "power1.in" }, 0);
      var open = false;
      acc.addEventListener("click", function () { open = !open; open ? tl.play() : tl.reverse(); });
    });
  }

  // Blog cards / newsletter buttons (hover zoom / darken). Not on the current pages,
  // but kept so the template components keep working if they are added later.
  function misc() {
    $$(".blog-list_block").forEach(function (b) {
      var img = $(".blog-list_img", b);
      if (!img) return;
      var tl = gsap.timeline({ paused: true }).fromTo(img, { scale: 1 }, { scale: 1.1, duration: 0.33, ease: "none" });
      b.addEventListener("mouseenter", function () { tl.timeScale(1).play(); });
      b.addEventListener("mouseleave", function () { tl.timeScale(1.5).reverse(); });
    });
    $$(".newsletter_button").forEach(function (b) {
      var w = $(".newsletter_btn-wrap", b);
      if (!w) return;
      var tl = gsap.timeline({ paused: true }).fromTo(w, { backgroundColor: "rgba(0,0,0,0.5)" }, { backgroundColor: "rgba(0,0,0,0.6)", duration: 0.33, ease: "power1.in" });
      b.addEventListener("mouseenter", function () { tl.timeScale(1).play(); });
      b.addEventListener("mouseleave", function () { tl.timeScale(2).reverse(); });
    });
  }

  /* ------------------------------------------------------------------ *
   * Home
   * ------------------------------------------------------------------ */

  function homeHeader() {
    var headings = $(".home-header_headings");
    if (!headings) return;

    // Intro: images ring, headings, text and button scale/fade in (t-17e1464e).
    gsap.fromTo([".home-header_imgs-wrap", ".home-header_headings", ".home-header_text", ".home-header_button"].filter(function (s) { return $(s); }),
      { scale: 0.95, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.75, stagger: { each: 0.15, ease: "power3.in" }, ease: "power3.in" });

    // Rotating ring of photos; each photo counter-rotates so it stays upright (t-906cac83).
    if ($(".home-header_imgs-wrap")) {
      gsap.fromTo(".home-header_imgs-wrap", { rotation: 0 }, { rotation: 360, duration: 220, ease: "none", repeat: -1 });
      gsap.fromTo(".home-header_img-wrap", { rotation: 0 }, { rotation: -360, duration: 220, ease: "none", repeat: -1 });
    }

    // Photo flip loop, starts after 3s (t-0eb1e01b).
    if ($(".home-header_img")) {
      gsap.timeline({ repeat: -1, delay: 3 })
        .fromTo(".home-header_img", { rotationY: 0, transformPerspective: 600 }, { rotationY: 180, transformPerspective: 600, duration: 2, stagger: 0.3, ease: "power1.in" }, 0)
        .fromTo(".home-header_img", { rotationY: 180, transformPerspective: 600 }, { rotationY: 360, transformPerspective: 600, duration: 2, stagger: 0.3, ease: "power1.inOut", immediateRender: false }, 9);
    }

    // Headline cycle: three headings fade up word by word, then out (t-3e28db2b).
    var h = [1, 2, 3].map(function (n) { return $(".home-header_heading._" + n); });
    if (h[0] && h[1] && h[2]) {
      var w = h.map(function (el) { return split(el, "words"); });
      var inn = { opacity: 1, y: "0rem", duration: 1, stagger: 0.1, ease: "back.inOut" };
      var out = { opacity: 0, y: "-2rem", duration: 1, stagger: 0.1, ease: "back.inOut", immediateRender: false };
      gsap.set(w.flat ? w.flat() : [].concat.apply([], w), { opacity: 0, y: "2rem" });
      gsap.set([h[1], h[2]], { display: "block" });
      gsap.timeline({ repeat: -1, delay: 0.25 })
        .fromTo(w[0], { opacity: 0, y: "2rem" }, Object.assign({}, inn), 0)
        .fromTo(w[0], { opacity: 1, y: "0rem" }, Object.assign({}, out), 2)
        .fromTo(w[1], { opacity: 0, y: "2rem" }, Object.assign({ immediateRender: false }, inn), 3)
        .fromTo(w[1], { opacity: 1, y: "0rem" }, Object.assign({}, out), 5)
        .fromTo(w[2], { opacity: 0, y: "2rem" }, Object.assign({ immediateRender: false }, inn), 6)
        .add(function () { h[2].classList.add("remove-blur"); }, 6)
        .fromTo(w[2], { opacity: 1, y: "0rem" }, Object.assign({}, out), 8);
    }

    // Globe lottie next to "Netherlands".
    var globe = $('[data-animation-type="lottie"]');
    if (globe && window.lottie && globe.dataset.src) {
      window.lottie.loadAnimation({
        container: globe, renderer: "svg", loop: true, autoplay: true, path: globe.dataset.src,
        rendererSettings: { preserveAspectRatio: "xMidYMid meet" }
      });
    }
  }

  // Artist/brand logo marquee (t-4c79c67e). The list is duplicated so it loops seamlessly.
  function brandsMarquee() {
    var section = $(".section_brands");
    if (!section) return;
    var tweens = $$(".brands_list", section).map(function (list) {
      var clone = list.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      clone.classList.add("is-clone");
      list.parentNode.appendChild(clone);
      return gsap.fromTo([list, clone], { xPercent: 0 }, { xPercent: -100, duration: 46.76, ease: "none", repeat: -1, paused: true });
    });
    ScrollTrigger.create({ trigger: section, start: "top bottom", once: true, onEnter: function () { tweens.forEach(function (t) { t.play(); }); } });
  }

  // "Keep scrolling" label types in (t-9ec72e05).
  function scrollNote() {
    var el = $(".scroll-note_text");
    if (!el) return;
    var chars = split(el, "chars");
    gsap.fromTo(chars, { opacity: 0, y: "0.5rem" }, {
      opacity: 1, y: "0rem", duration: 0.33, stagger: 0.05, ease: "power1.in",
      scrollTrigger: { trigger: el, start: "top 70%", once: true }
    });
  }

  // "I live [image] in social media": image grows to full screen while scrolling (t-64c92f8f).
  function homeAbout() {
    var wrapper = $(".home-about_wrapper");
    if (!wrapper) return;
    var comp = $(".home-about_component"), imgWrap = $(".home-about_img-wrap");
    var toggled = false;
    var setToggle = function (on) {
      if (on === toggled) return;
      toggled = on;
      imgWrap.classList.toggle("animation-scroll-border", on);
      comp.classList.toggle("animation-scroll-padding", on);
    };
    var tl = gsap.timeline({
      scrollTrigger: { trigger: wrapper, start: "top top", end: "bottom bottom", scrub: 0.8 },
      onUpdate: function () { setToggle(tl.time() >= 0.11); }
    })
      .fromTo(comp, { width: "12vw", height: "10vh" }, { width: "100vw", height: "100vh", duration: 0.33, ease: "power1.in" }, 0)
      .fromTo(".home-about_img", { scale: 1.4 }, { scale: 1, duration: 0.41, ease: "sine.in" }, 0)
      .fromTo(".home-about_img-text", { opacity: 0, y: "1.5rem" }, { opacity: 1, y: "0rem", duration: 0.12, ease: "power1.in" }, 0.11);
  }

  /* ------------------------------------------------------------------ *
   * About
   * ------------------------------------------------------------------ */

  function aboutHeader() {
    var targets = $$(".section_about-header .text-style-label, .section_about-header h1");
    if (targets.length) {
      var words = [];
      targets.forEach(function (t) { words = words.concat(split(t, "words")); });
      gsap.fromTo(words, { opacity: 0, y: "1.5rem" }, { opacity: 1, y: "0rem", duration: 0.33, stagger: 0.05, ease: "power1.in" });
    }
    // Spinning 3D cube of work (t-5b566abd).
    if ($(".about-header_cube")) {
      gsap.fromTo(".about-header_cube", { rotationY: 0 }, { rotationY: 360, duration: 16, ease: "none", repeat: -1 });
    }
  }

  // Values: sticky image swaps while the three text blocks scroll by (t-41b7ff40).
  function aboutValues() {
    $$(".section_values").forEach(function (sec) {
      var q = function (s) { return $$(s, sec); };
      gsap.set(q(".about-values_img-wrap._2, .about-values_img-wrap._3"), { opacity: 0, scale: 1.1 });
      gsap.timeline({ scrollTrigger: { trigger: sec, start: "top top", end: "bottom 120%", scrub: 0.8 } })
        .set({}, {}, 0)
        .fromTo(q(".about-values_img-wrap._2"), { opacity: 0, scale: 1.1 }, { opacity: 1, scale: 1, duration: 0.05, ease: "power1.inOut" }, 0.5)
        .fromTo(q(".about-values_img-wrap._3"), { opacity: 0, scale: 1.1 }, { opacity: 1, scale: 1, duration: 0.05, ease: "power1.inOut" }, 1.2)
        .fromTo(q(".about-values_block-content._1"), { opacity: 1 }, { opacity: 0.2, duration: 0.2, ease: "power1.out" }, 0.5)
        .fromTo(q(".about-values_block-content._2"), { opacity: 0.2 }, { opacity: 1, duration: 0.2, ease: "power1.out" }, 0.5)
        .to(q(".about-values_block-content._2"), { opacity: 0.2, duration: 0.2, ease: "power1.out" }, 1.2)
        .fromTo(q(".about-values_block-content._3"), { opacity: 0.2 }, { opacity: 1, duration: 0.2, ease: "power1.out" }, 1.2);
    });
  }

  // Services headings colour in word by word (t-0b456643).
  function services() {
    $$(".services_component").forEach(function (comp) {
      var words = [];
      $$(".heading-style-h3", comp.closest(".section_services") || comp).forEach(function (h) { words = words.concat(split(h, "words")); });
      if (!words.length) return;
      gsap.fromTo(words, { color: "#737373" }, {
        color: "#000", duration: 2, stagger: 1, ease: "power1.in",
        scrollTrigger: { trigger: comp, start: "top top", end: "bottom 50%", scrub: 0.8 }
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * Contact form: Webflow's form backend is gone (see README). Until a form
   * service is configured in data-action, open the visitor's mail app.
   * ------------------------------------------------------------------ */
  function contactForm() {
    $$("form.contact_form").forEach(function (form) {
      var block = form.closest(".w-form");
      var done = block && $(".w-form-done", block), fail = block && $(".w-form-fail", block);
      var btn = $('[type="submit"]', form);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var action = form.getAttribute("data-action");
        var data = new FormData(form);
        var show = function (ok) {
          if (ok) { form.style.display = "none"; if (done) done.style.display = "block"; }
          else if (fail) fail.style.display = "block";
          if (btn) btn.value = btn.getAttribute("data-label") || btn.value;
        };
        if (action) {
          if (btn) { btn.setAttribute("data-label", btn.value); btn.value = btn.getAttribute("data-wait") || "Please wait..."; }
          fetch(action, { method: "POST", body: data, headers: { Accept: "application/json" } })
            .then(function (r) { show(r.ok); }).catch(function () { show(false); });
          return;
        }
        var to = form.getAttribute("data-mailto") || "";
        var body = (data.get("Message") || "") + "\n\n" + (data.get("name") || "") + "\n" + (data.get("Email") || "");
        window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent(data.get("Subject") || "Contact") +
          "&body=" + encodeURIComponent(body);
        show(true);
      });
    });
  }

  /* ------------------------------------------------------------------ */
  function init() {
    if (reduceMotion) {
      // Respect the OS setting: show everything statically, keep only interactions.
      root.classList.add("anim-ready");
      hamburger(); faq(); contactForm();
      var globe = $('[data-animation-type="lottie"]');
      if (globe && window.lottie) window.lottie.loadAnimation({ container: globe, renderer: "svg", loop: false, autoplay: false, path: globe.dataset.src });
      return;
    }
    var steps = [buttonBalls, buttonHover, navLinkHover, hamburger, footerBrand, scrollScale, faq, misc,
      homeHeader, brandsMarquee, scrollNote, homeAbout, aboutHeader, aboutValues, services, contactForm];
    steps.forEach(function (fn) {
      try { fn(); } catch (err) { if (window.console) console.error(fn.name, err); }
    });
    if (!canHover) { /* touch devices: hover timelines are harmless but never fire */ }
    root.classList.add("anim-ready");
    // Images load lazily; recompute trigger positions once they're in.
    window.addEventListener("load", function () { ScrollTrigger.refresh(); });
  }

  if (document.fonts && document.fonts.ready) {
    // SplitText needs final font metrics; don't wait longer than 1s.
    Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1000); })]).then(init);
  } else {
    init();
  }
})();
