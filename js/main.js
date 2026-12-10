/* William Sorg — site script. No dependencies, no tracking. */

/* ── 1. Hero figures ──────────────────────────────────────────
   One is picked at random on each visit (never the same twice in a row).
   To add a figure: put an SVG in art/ and add an entry here.
   Every figure is shown centered in the same square frame.
   `init` runs once the SVG is inlined (e.g. a scripted entrance).
   `fit: false` keeps the SVG's own viewBox (for drawings already cropped
   tight, where the 2-unit trim padding would be a wide margin).
   `srcDark` is a separately drawn dark version, shown instead of `src`
   in dark mode (and swapped in when the theme switch is flipped), so the
   dark-theme recolor rules in style.css don't apply to it.
   Force one with ?fig=<id>, e.g. ?fig=bogota.                      */
const FIGURES = [
  { id: "hill",   src: "art/boston-marathon-map.svg", caption: "Boston Marathon Course", cls: "boston-art", init: drawBoston },
  { id: "bogota", src: "art/bogota-jobs.svg",     caption: "Job density in Bogotá.", cls: "map-art" },
  { id: "all22",  src: "art/bite-b.svg",          caption: "Linebacker Bite", cls: "loop-art", fit: false },
  { id: "transfers", src: "art/transfers-web-light.svg", srcDark: "art/transfers-web-dark.svg", caption: "European Transfer Network", cls: "loop-art" },
];

/* ── 2. Game day ──────────────────────────────────────────────
   On Saturdays in football season every M becomes a scarlet X.
   Preview any day with ?gameday=1 ; turn it off with ?gameday=0.   */
function isGameDay(now = new Date()) {
  const q = new URLSearchParams(location.search).get("gameday");
  if (q !== null) return q === "1";
  const m = now.getMonth(), d = now.getDate();           // 0 = Jan
  const inSeason = m >= 8 || (m === 0 && d <= 20);       // Sep – Dec, plus bowls & playoff into mid-Jan
  return now.getDay() === 6 && inSeason;
}

function storage(key, value) {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    sessionStorage.setItem(key, value);
  } catch { return null; }
}

/* Trim each figure's built-in margins and center it in the fixed frame.  */
function fitToFrame(svg) {
  if (!svg) return;
  svg.classList.add("measuring");                 // measure the finished drawing, not the first animation frame
  const vb = svg.viewBox.baseVal;                 // leave out a background rect that covers the whole canvas
  const bg = [...svg.querySelectorAll(":scope > rect")].filter(r => vb && vb.width &&
    r.width.baseVal.value >= vb.width && r.height.baseVal.value >= vb.height);
  bg.forEach(r => r.style.display = "none");
  const b = svg.getBBox(), pad = 2;
  bg.forEach(r => r.style.display = "");
  svg.classList.remove("measuring");
  if (!b.width || !b.height) return;
  svg.setAttribute("viewBox", `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
}

/* Hang the caption a fixed distance under the drawing's real bottom edge,
   wherever that falls inside the frame (the frame itself never moves).    */
function placeCaption() {
  const fig = document.querySelector(".hero-art");
  const art = document.getElementById("art");
  const svg = art && art.querySelector("svg");
  if (!fig || !svg || !svg.viewBox.baseVal || !svg.viewBox.baseVal.width) return;
  const vb = svg.viewBox.baseVal, W = art.clientWidth, H = art.clientHeight;
  const s = Math.min(W / vb.width, H / vb.height);
  const dw = vb.width * s, dh = vb.height * s;     // size of the drawing as shown
  fig.style.setProperty("--cap-top", `${art.offsetTop + (H + dh) / 2}px`);
  fig.style.setProperty("--cap-right", `${fig.clientWidth - (art.offsetLeft + (W + dw) / 2)}px`);
  fig.style.setProperty("--cap-width", `${dw}px`);
}
addEventListener("resize", placeCaption);

async function loadFigure() {
  const host = document.getElementById("art");
  const cap = document.getElementById("caption");
  if (!host) return;
  const last = storage("fig");
  const pool = FIGURES.length > 1 ? FIGURES.filter(f => f.src !== last) : FIGURES;
  const forced = FIGURES.find(f => f.id === new URLSearchParams(location.search).get("fig"));
  const fig = forced || pool[Math.floor(Math.random() * pool.length)];
  storage("fig", fig.src);
  cap.textContent = fig.caption;
  if (fig.cls) host.classList.add(fig.cls);
  const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";
  const srcFor = dark => (dark && fig.srcDark) || fig.src;
  let shown = null;
  const show = async src => {
    shown = src;
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(res.status);
      const text = await res.text();
      if (src !== shown) return;                     // theme flipped again while this one loaded
      host.innerHTML = text;                         // inline so the load animation can run (fresh nodes, so loops start at 0)
      if (fig.fit !== false) fitToFrame(host.querySelector("svg"));
      placeCaption();
      const svg = host.querySelector("svg");
      if (fig.init && svg) fig.init(svg);
    } catch {
      if (src === shown) host.innerHTML = `<img src="${src}" alt="">`; // e.g. opened from file:// — still shows, just no animation
    }
  };
  if (fig.srcDark) {                                 // swap light/dark files when the theme switch is flipped
    new MutationObserver(() => {
      const src = srcFor(isDark());
      if (src !== shown) show(src);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  await show(srcFor(isDark()));
}

/* Boston course map: tracts fade in, then the course draws itself
   Hopkinton → hills → Boylston as one line, then the labels fade in
   (the fades and the hidden start state are CSS: .boston-art).
   The ink .route holds two subpaths, before and after the hills; it is
   split into two <path>s (path data copied as is) so each can be dashed
   on its own, the same way in every browser.                        */
function drawBoston(svg) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const route = svg.querySelector(".route"), hills = svg.querySelector(".hills");
  if (!route || !hills) return;
  const [before, after] = route.getAttribute("d").split(/(?=M)/).map(s => s.trim()).filter(Boolean);
  const pieces = [route, hills];
  if (after) {
    const rest = route.cloneNode();
    route.setAttribute("d", before);
    rest.setAttribute("d", after);
    route.after(rest);                              // keeps the paint order: ink under the scarlet hills
    pieces.push(rest);
  }
  const lens = pieces.map(p => p.getTotalLength());
  const total = lens.reduce((a, b) => a + b, 0);
  const DELAY = 400, DUR = 2200;                    // keep in step with .boston-art in css/style.css
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const t0 = performance.now();
  const frame = now => {
    const t = Math.min(Math.max((now - t0 - DELAY) / DUR, 0), 1);
    let at = ease(t) * total;                       // distance drawn along the whole course
    pieces.forEach((p, i) => {
      const f = Math.min(Math.max(at / lens[i], 0), 1);
      at -= lens[i];
      p.style.strokeDashoffset = 1 - f;
      p.style.opacity = f > 0 ? 1 : 0;              // no stray round cap before a piece starts
    });
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function crossOutMs(root = document.body) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || p.closest("script,style,svg,noscript,.sr-only,.no-x") || !/m/i.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const wrap = document.createElement("span");
    const sr = Object.assign(document.createElement("span"), { className: "sr-only", textContent: n.nodeValue });
    const vis = document.createElement("span");
    vis.setAttribute("aria-hidden", "true");
    // keep each word with an X in one unbreakable piece, so the X never strands on the line above
    for (const word of n.nodeValue.split(/(\s+)/)) {
      if (!/m/i.test(word)) { if (word) vis.append(word); continue; }
      const w = Object.assign(document.createElement("span"), { className: "ox-w" });
      for (const part of word.split(/([mM])/)) {
        if (part === "M" || part === "m") {
          w.append(Object.assign(document.createElement("span"), { className: "ox" }));  // drawn in CSS as a bold scarlet ❌
        } else if (part) w.append(part);
      }
      vis.append(w);
    }
    wrap.append(sr, vis);
    n.replaceWith(wrap);
  }
  document.title = document.title.replace(/m/gi, "X");
}

/* ── 3. Index of work ─────────────────────────────────────────
   Numbers entries (№ 001/006). */
function setupIndex() {
  const list = document.querySelector(".projects");
  if (!list) return;
  const items = [...list.children];
  const pad = n => String(n).padStart(3, "0");
  // pinned projects first (keeping their order), then the rest newest first, as written in the HTML
  items.filter(li => li.hasAttribute("data-pinned")).reverse().forEach(li => list.prepend(li));
  [...list.children].forEach((li, i) => {
    const code = li.querySelector(".code");
    code.textContent = `№ ${pad(i + 1)}`;
    if (li.hasAttribute("data-pinned")) code.insertAdjacentHTML("beforeend", '<svg class="pin" viewBox="0 0 16 16" role="img" aria-label="Pinned"><title>Pinned</title><path d="M5.5 1.5h5l-.9 1.6v3.3l2.4 2.3v1.4H4V8.7l2.4-2.3V3.1z"/><path d="M8 10.1v4.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>');
  });
  const label = document.querySelector(".count-label");
  if (label) label.textContent = `${String(items.length).padStart(2, "0")} entries`;
}

/* ── 4. Photo carousel ────────────────────────────────────────
   Native horizontal scroll with snap; arrows, counter, and mouse drag.
   Loops seamlessly: a copy of the photos sits on each side of the real
   set, and once scrolling stops we jump (invisibly) back to the same
   photo in the middle set, so the first photo always follows the last. */
function setupCarousel() {
  const track = document.querySelector(".carousel");
  if (!track) return;
  const real = [...track.children];
  const n = real.length;
  const pos = document.querySelector(".off .pos");
  const prev = document.querySelector(".off .prev");
  const next = document.querySelector(".off .next");
  const pad = n => String(n).padStart(2, "0");

  // copies for the loop, hidden from screen readers (nothing in them is focusable)
  const copy = () => real.map(f => {
    const c = f.cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    return c;
  });
  // pin each photo's size before copying, so copies match their originals exactly
  real.forEach((f, i) => { if (i % 3) f.classList.add(i % 3 === 1 ? "short" : "medium"); });
  track.prepend(...copy());
  track.append(...copy());
  track.classList.add("looped");
  const figs = [...track.children];                       // copies, real set, copies
  const x = i => figs[i].offsetLeft - figs[0].offsetLeft;  // scroll position of photo i
  const setWidth = () => x(n);                             // width of one full set

  const current = () => {
    const left = track.scrollLeft + 1;
    let idx = 0;
    figs.forEach((f, i) => { if (x(i) <= left) idx = i; });
    return idx;
  };
  // jump to the same photo in the middle set without animating
  const recenter = () => {
    const i = current();
    if (i >= n && i < 2 * n) return;
    const w = setWidth();
    track.scrollLeft += i < n ? w : -w;
  };
  const update = () => { pos.textContent = `${pad(current() % n + 1)} / ${pad(n)}`; };
  const go = d => {
    recenter();
    track.scrollTo({ left: x(current() + d), behavior: "smooth" });
  };
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  track.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });

  // recenter once scrolling settles (scrollend where supported, else a short pause)
  let settle;
  const settled = () => { if (!dragging) recenter(); };
  track.addEventListener("scroll", () => {
    requestAnimationFrame(update);
    clearTimeout(settle);
    if (!("onscrollend" in window)) settle = setTimeout(settled, 150);
  }, { passive: true });
  track.addEventListener("scrollend", settled);

  // start on the first real photo; keep it there as images load or the window resizes
  const home = () => { track.scrollLeft = x(n + current() % n); update(); };
  track.scrollLeft = setWidth();
  addEventListener("load", home);
  addEventListener("resize", home);

  // drag to scroll with a mouse (touch already scrolls natively).
  // The drag only starts once the mouse has moved a few px, so a plain click still opens the photo.
  let startX = 0, startLeft = 0, down = false, dragging = false;
  track.addEventListener("pointerdown", e => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    down = true; startX = e.clientX; startLeft = track.scrollLeft;
  });
  track.addEventListener("pointermove", e => {
    if (!down) return;
    if (!(e.buttons & 1)) { down = false; return; }       // released outside the window
    if (!dragging && Math.abs(e.clientX - startX) > 5) {
      dragging = true;
      track.classList.add("dragging"); track.setPointerCapture(e.pointerId);  // captured, so no click lands on a photo
    }
    if (dragging) track.scrollLeft = startLeft - (e.clientX - startX);
  });
  const end = () => {
    down = false;
    if (!dragging) return;
    dragging = false; track.classList.remove("dragging");
    go(0);  // settle onto the nearest photo
  };

  // click (or Enter on) a photo to enlarge it; closing leaves the carousel on the last photo viewed
  const box = setupLightbox(real, i => track.scrollTo({ left: x(n + i), behavior: "smooth" }));
  real.forEach(f => {
    const img = f.querySelector("img");
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-haspopup", "dialog");
  });
  track.addEventListener("click", e => {
    const f = e.target.closest("figure");
    if (f && track.contains(f)) box.open(figs.indexOf(f) % n);
  });
  track.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("img")) {
      e.preventDefault();
      box.open(figs.indexOf(e.target.closest("figure")) % n);
    }
  });
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);
  update();
}

/* Lightbox: one photo at a time, full screen, caption below.
   ← → (buttons, arrow keys, or a swipe) cycle and wrap around; Esc, Close,
   or a click on the empty space closes it. Built on <dialog>, so focus is
   trapped while open and returns to the photo afterwards.           */
function setupLightbox(photos, onClose) {
  const n = photos.length;
  const pad = k => String(k).padStart(2, "0");
  const dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.setAttribute("aria-label", "Photo viewer");
  dlg.innerHTML = `
    <div class="lb-bar"><span class="lb-pos"></span><button type="button" class="lb-close">Close</button></div>
    <button type="button" class="lb-prev" aria-label="Previous photo">←</button>
    <figure class="lb-fig"><img alt=""><figcaption></figcaption></figure>
    <button type="button" class="lb-next" aria-label="Next photo">→</button>`;
  document.body.append(dlg);
  const img = dlg.querySelector(".lb-fig img"), cap = dlg.querySelector("figcaption"), pos = dlg.querySelector(".lb-pos");
  const fig = dlg.querySelector(".lb-fig");
  let i = 0;

  const show = k => {
    i = (k + n) % n;
    const src = photos[i].querySelector("img"), text = photos[i].querySelector("figcaption");
    img.src = src.currentSrc || src.src;
    img.alt = src.alt;
    cap.innerHTML = text ? text.innerHTML : "";      // copies the caption as shown (game-day Xs included)
    pos.textContent = `${pad(i + 1)} / ${pad(n)}`;
    [i - 1, i + 1].forEach(j => { new Image().src = photos[(j + n) % n].querySelector("img").src; });  // preload neighbours
  };
  const open = k => { show(k); if (!dlg.open) dlg.showModal(); };

  dlg.querySelector(".lb-prev").addEventListener("click", () => show(i - 1));
  dlg.querySelector(".lb-next").addEventListener("click", () => show(i + 1));
  dlg.querySelector(".lb-close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg || e.target === fig) dlg.close(); });
  dlg.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); show(i - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); show(i + 1); }
  });
  // swipe on touch screens
  let sx = null;
  dlg.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") sx = e.clientX; });
  dlg.addEventListener("pointerup", e => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1));
  });
  dlg.addEventListener("close", () => onClose(i));
  return { open };
}


/* ── Light/dark switch ────────────────────────────────────────
   Light is the default; a visitor's choice is remembered.         */
function setupThemeSwitch() {
  const btn = document.querySelector(".theme-switch");
  if (!btn) return;
  const meta = document.querySelector('meta[name="theme-color"]');
  const apply = dark => {
    document.documentElement.toggleAttribute("data-theme", false);
    if (dark) document.documentElement.setAttribute("data-theme", "dark");
    btn.setAttribute("aria-checked", String(dark));
    if (meta) meta.content = dark ? "#161616" : "#fafaf7";
  };
  apply(document.documentElement.getAttribute("data-theme") === "dark");
  btn.addEventListener("click", () => {
    const dark = document.documentElement.getAttribute("data-theme") !== "dark";
    apply(dark);
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
  });
}

/* ── Coin flip on the portrait: hover on desktop, tap on touch ── */
function setupCoin() {
  const coin = document.querySelector(".coin");
  if (!coin) return;
  coin.addEventListener("click", () => coin.classList.toggle("flipped"));
}


/* ── Poster viewer: links with data-lightbox open their image full-screen.
   Click/tap zooms in at that spot, drag (or swipe) pans, Esc or ✕ closes.
   Links sharing a data-gallery value page with ← → (buttons or arrow keys).
   Separate from setupLightbox (the carousel photo viewer).          */
function setupPosterViewer() {
  const links = [...document.querySelectorAll("a[data-lightbox]")];
  if (!links.length) return;
  const pad = k => String(k).padStart(2, "0");
  let pv, stage, img, opener, set = [], idx = 0;
  const build = () => {
    pv = document.createElement("div");
    pv.className = "pv";
    pv.setAttribute("role", "dialog");
    pv.setAttribute("aria-modal", "true");
    pv.innerHTML = `<div class="pv-bar"><span class="pv-title"></span><nav>
        <span class="pv-pager"><button type="button" class="pv-prev" aria-label="Previous">←</button><span class="pv-pos"></span><button type="button" class="pv-next" aria-label="Next">→</button></span>
        <a class="pv-pdf" download>Download PDF ↓</a>
        <button type="button" class="pv-close" aria-label="Close">✕</button></nav></div>
      <div class="pv-stage"><img alt=""></div>
      <div class="pv-hint">Click to zoom · Esc to close</div>`;
    document.body.append(pv);
    stage = pv.querySelector(".pv-stage");
    img = stage.querySelector("img");
    pv.querySelector(".pv-close").addEventListener("click", close);
    pv.querySelector(".pv-prev").addEventListener("click", () => go(-1));
    pv.querySelector(".pv-next").addEventListener("click", () => go(1));

    // click to zoom in at the clicked point, click again to zoom out; drag to pan
    let down = null, moved = false;
    stage.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse") return;
      down = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }; moved = false;
    });
    stage.addEventListener("pointermove", e => {
      if (!down || !pv.classList.contains("zoomed")) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) { moved = true; stage.classList.add("dragging"); }
      stage.scrollLeft = down.l - dx; stage.scrollTop = down.t - dy;
    });
    addEventListener("pointerup", () => { down = null; stage && stage.classList.remove("dragging"); });
    // when not zoomed, the wheel or trackpad pages: down/right = next, up/left = previous.
    // Deltas add up and there's a short pause after each turn, so one trackpad flick turns one page.
    let wheelSum = 0, wheelLock = 0, wheelIdle;
    pv.addEventListener("wheel", e => {
      if (pv.classList.contains("zoomed") || set.length < 2) return;
      e.preventDefault();
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(() => { wheelSum = 0; }, 200);
      if (Date.now() < wheelLock) return;
      wheelSum += e.deltaMode ? d * 40 : d;          // line-mode wheels report lines, not pixels
      if (Math.abs(wheelSum) < 50) return;
      go(wheelSum > 0 ? 1 : -1);
      wheelSum = 0; wheelLock = Date.now() + 450;
    }, { passive: false });
    stage.addEventListener("click", e => {
      if (moved) { moved = false; return; }
      if (!pv.classList.contains("zoomed")) {
        if (e.target !== img) { close(); return; }          // click on the dark backdrop closes
        const r = img.getBoundingClientRect();
        const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
        pv.classList.add("zoomed");
        stage.scrollLeft = fx * img.offsetWidth - stage.clientWidth / 2;
        stage.scrollTop = fy * img.offsetHeight - stage.clientHeight / 2;
      } else {
        pv.classList.remove("zoomed");
      }
    });
  };
  const show = k => {
    idx = (k + set.length) % set.length;
    const a = set[idx];
    img.src = a.getAttribute("href");
    img.alt = a.querySelector("img")?.alt || "";
    pv.querySelector(".pv-title").textContent = a.dataset.title || "";
    const pdf = pv.querySelector(".pv-pdf");
    pdf.hidden = !a.dataset.pdf;
    if (a.dataset.pdf) pdf.href = a.dataset.pdf;
    pv.querySelector(".pv-pager").hidden = set.length < 2;
    pv.querySelector(".pv-pos").textContent = `${pad(idx + 1)} / ${pad(set.length)}`;
    pv.classList.remove("zoomed");
    [idx - 1, idx + 1].forEach(j => { if (set.length > 1) new Image().src = set[(j + set.length) % set.length].getAttribute("href"); });
  };
  const go = d => { if (set.length > 1) show(idx + d); };
  const open = a => {
    if (!pv) build();
    opener = a;
    set = a.dataset.gallery ? links.filter(l => l.dataset.gallery === a.dataset.gallery) : [a];
    show(set.indexOf(a));
    document.body.classList.add("pv-lock");
    requestAnimationFrame(() => pv.classList.add("open"));
    pv.querySelector(".pv-close").focus();
  };
  function close() {
    pv.classList.remove("open", "zoomed");
    document.body.classList.remove("pv-lock");
    const done = pv;
    setTimeout(() => { if (!done.classList.contains("open")) { done.remove(); if (pv === done) pv = null; } }, 220);
    // return focus to the current item (e.g. after paging through slides)
    (set[idx] || opener)?.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent("posterviewer:close", { detail: { link: set[idx] } }));
  }
  document.addEventListener("keydown", e => {
    if (!pv || !pv.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft" && !pv.classList.contains("zoomed")) { e.preventDefault(); go(-1); }
    if (e.key === "ArrowRight" && !pv.classList.contains("zoomed")) { e.preventDefault(); go(1); }
  });
  links.forEach(a => a.addEventListener("click", e => { e.preventDefault(); open(a); }));
}

/* ── Slide deck on project pages: one slide at a time, ← → buttons,
   arrow keys and swipe; clicking a slide opens it in the poster viewer. */
function setupDeck() {
  const deck = document.querySelector(".deck");
  if (!deck) return;
  const track = deck.querySelector(".deck-track");
  const slides = [...track.children];
  const pos = deck.querySelector(".deck-pos");
  const pad = k => String(k).padStart(2, "0");
  const current = () => Math.round(track.scrollLeft / track.clientWidth);
  const update = () => {
    const i = current();
    pos.textContent = `${pad(i + 1)} / ${pad(slides.length)}`;
    deck.querySelector(".deck-prev").disabled = i === 0;
    deck.querySelector(".deck-next").disabled = i === slides.length - 1;
  };
  const go = i => track.scrollTo({ left: Math.max(0, Math.min(slides.length - 1, i)) * track.clientWidth, behavior: "smooth" });
  deck.querySelector(".deck-prev").addEventListener("click", () => go(current() - 1));
  deck.querySelector(".deck-next").addEventListener("click", () => go(current() + 1));
  track.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(current() + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(current() - 1); }
  });
  track.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
  addEventListener("resize", () => { track.scrollLeft = current() * track.clientWidth; });
  // after paging in the full-screen viewer, keep the deck on the same slide
  document.addEventListener("posterviewer:close", e => {
    const i = slides.indexOf(e.detail.link?.closest(".deck-track > *"));
    if (i >= 0) track.scrollTo({ left: i * track.clientWidth });
  });
  update();
}


/* ── Recently run & watched (Fig. 3) ──────────────────────────
   data/runs.json: from the Garmin Personal API via tools/update_runs.py (never Strava's API: its terms forbid public display).
   data/films.json: from Letterboxd via tools/update_films.py. Both are refreshed every 6 hours by .github/workflows/activity.yml.
   Items are spaced evenly in date order, not by real time, so the line never bunches up.
   .no-x keeps the numbers out of the game-day M → X swap. */
async function setupLog() {
  const fig = document.getElementById("log");
  if (!fig) return;
  // either file may be missing or empty; show whatever is there
  const load = u => fetch(u, { cache: "no-cache" }).then(r => (r.ok ? r.json() : [])).catch(() => []);
  let [runs, films] = await Promise.all([load("data/runs.json"), load("data/films.json")]);
  const last3 = a => a.slice().sort((x, y) => x.date.localeCompare(y.date)).slice(-3);
  runs = last3(runs); films = last3(films);
  if (!runs.length && !films.length) { fig.hidden = true; return; }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const day = d => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const stars = r => (r ? "★".repeat(Math.floor(r)) + (r % 1 ? "½" : "") : "");
  const mi = m => (+m).toFixed(1);
  const runHTML = r => `<div class="n">${mi(r.miles)} mi</div><div class="s">${day(r.date)} · ${r.pace}/mi${r.note ? " · " + esc(r.note) : ""}</div>`;
  const filmHTML = f => `<div class="n"><a href="${esc(f.url)}">${esc(f.title)}</a></div><div class="s">${day(f.date)}${f.rating ? ` · <span class="stars">${stars(f.rating)}</span>` : ""}</div>`;

  const items = [...runs.map(r => ({ kind: "run", d: r })), ...films.map(f => ({ kind: "film", d: f }))]
    .sort((a, b) => a.d.date.localeCompare(b.d.date) || (a.kind === "run" ? -1 : 1));
  const tl = fig.querySelector(".log-tl");
  tl.style.gridTemplateColumns = `repeat(${items.length}, minmax(0,1fr))`;
  tl.innerHTML = `<span class="rail"></span>` + items.map((it, i) =>
    `<div class="ev ${it.kind}" style="grid-column:${i + 1}">${it.kind === "run" ? runHTML(it.d) : filmHTML(it.d)}</div>` +
    `<span class="dot ${it.kind === "run" ? "r" : "f"}" style="grid-column:${i + 1}"></span>`).join("");

  // phones: two plain lists, newest first
  const li = (n, s) => `<li><span class="n">${n}</span><span class="s">${s}</span></li>`;
  fig.querySelector(".log-lists").innerHTML =
    (runs.length ? `<div><h3>Recently run</h3><ol>${runs.slice().reverse().map(r => li(`${mi(r.miles)} mi`, `${day(r.date)} · ${r.pace}/mi`)).join("")}</ol></div>` : "") +
    (films.length ? `<div><h3>Recently watched</h3><ol>${films.slice().reverse().map(f => li(`<i><a href="${esc(f.url)}">${esc(f.title)}</a></i>`, f.rating ? `<span class="stars">${stars(f.rating)}</span>` : day(f.date))).join("")}</ol></div>` : "");
  fig.classList.toggle("no-runs", !runs.length);
}

document.addEventListener("DOMContentLoaded", async () => {
  setupPosterViewer();
  setupDeck();
  setupCoin();
  setupThemeSwitch();
  setupIndex();
  setupCarousel();
  await Promise.all([loadFigure(), setupLog()]);
  if (isGameDay()) crossOutMs();
});
