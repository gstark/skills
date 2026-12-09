// explain-branch deck behaviour. Inline into a <script> at the end of <body>.
// Expects: <main class="deck"> containing <section class="slide" id="..."> elements.
// Adds dot navigation, Prev/Next buttons, keyboard keys (arrows, PgUp/PgDn, Home/End),
// and an "in" class on each slide as it scrolls into view so [data-anim] children animate.
// Slides may define window.slideEnter[id] = (slideEl) => {} for bespoke animations.
(function () {
  const deck = document.querySelector(".deck");
  const slides = [...document.querySelectorAll(".slide")];
  if (!deck || !slides.length) return;
  window.slideEnter = window.slideEnter || {};

  const dots = document.createElement("nav");
  dots.className = "dots";
  slides.forEach((s, i) => {
    const a = document.createElement("a");
    a.href = "#" + (s.id || (s.id = "slide-" + (i + 1)));
    a.setAttribute("aria-label", "Slide " + (i + 1));
    dots.appendChild(a);
  });
  document.body.appendChild(dots);

  const controls = document.createElement("div");
  controls.className = "controls";
  controls.innerHTML = '<button type="button" data-d="-1">Prev</button><button type="button" data-d="1">Next</button>';
  document.body.appendChild(controls);

  let current = 0;
  const go = (i) => slides[Math.max(0, Math.min(slides.length - 1, i))].scrollIntoView({ behavior: "smooth" });
  controls.addEventListener("click", (e) => { const d = e.target.dataset.d; if (d) go(current + Number(d)); });
  document.addEventListener("keydown", (e) => {
    if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(current + 1); }
    if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(current - 1); }
    if (e.key === "Home") go(0);
    if (e.key === "End") go(slides.length - 1);
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const s = en.target;
      current = slides.indexOf(s);
      [...dots.children].forEach((d, i) => d.classList.toggle("on", i === current));
      if (!s.classList.contains("in")) {
        s.querySelectorAll("[data-anim]").forEach((el, i) => el.style.setProperty("--i", el.dataset.anim || i));
        s.classList.add("in");
        const fn = window.slideEnter[s.id];
        if (fn && !matchMedia("(prefers-reduced-motion: reduce)").matches) fn(s);
      }
    });
  }, { root: deck, threshold: 0.55 });
  slides.forEach((s) => io.observe(s));
})();
