(() => {
  if (window.U) return;                       // sudah berjalan (skrip tidak boleh dua kali)
  const C = window.CONTENT;
  const body = document.body;
  const KEY = "littleUniverse.visited";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };

  // State per halaman. Karena halaman berganti tanpa memuat ulang dokumen (agar musik tidak putus),
  // semuanya diisi ulang di mount() dan dibersihkan di cleanup().
  let root = "", id = "", idx = -1, visited = [];
  let ctrl = new AbortController();           // semua listener halaman memakai signal ini
  let leaveFns = [];

  function go(href, delay = 0) {
    setTimeout(() => {
      body.classList.add("leaving");
      setTimeout(() => {
        if (!(window.Router && window.Router.to(href))) location.href = href;   // cadangan: navigasi biasa
      }, reduce ? 0 : 350);
    }, delay);
  }

  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); body.append(t); }
    t.textContent = msg; t.classList.add("on");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 3200);
  }

  function observe() {
    const els = $$(".reveal:not(.in),.rise:not(.in)");
    if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("in")); return; }
    const io = new IntersectionObserver(es => {
      let n = 0;                                // elemen .rise yang muncul bersamaan masuk berurutan
      es.forEach(e => {
        if (!e.isIntersecting) return;
        if (e.target.classList.contains("rise")) e.target.style.setProperty("--d", (n++ * 0.09) + "s");
        e.target.classList.add("in"); io.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    els.forEach(e => io.observe(e));
    leaveFns.push(() => io.disconnect());
  }

  const unlocked = () => C.pages.slice(0, -1).every(p => visited.includes(p.id));

  function buildNav() {
    const nav = document.createElement("nav");
    nav.className = "nav";
    nav.setAttribute("aria-label", "Navigasi perjalanan");
    const items = C.pages.map((p, i) => {
      const done = visited.includes(p.id);
      const cur = i === idx ? ' aria-current="page"' : "";
      if (p.id === "garden" && !unlocked() && i !== idx)
        return `<li><span class="locked" aria-disabled="true" data-locked>${p.title} <small>terkunci</small></span></li>`;
      return `<li><a data-go href="${root}${p.file}"${cur}><span class="tick">${done ? "✓" : "○"}</span>${p.title}</a></li>`;
    }).join("");
    nav.innerHTML = `<button class="nav-btn" aria-expanded="false" aria-controls="nav-panel" aria-label="Buka menu"><span class="burger" aria-hidden="true"><i></i><i></i><i></i></span></button>
      <span class="prog" aria-live="polite"></span>
      <div id="nav-panel" class="nav-panel" hidden><ol>${items}</ol><button class="replay">↺ Ulangi dari awal</button></div>`;
    body.prepend(nav);
    const btn = $(".nav-btn", nav), panel = $("#nav-panel", nav);
    const count = C.pages.filter(p => visited.includes(p.id)).length;
    $(".prog", nav).textContent = `${count}/${C.pages.length} dijelajahi`;
    $$("li", panel).forEach((li, i) => li.style.setProperty("--i", i));
    let closeT;
    const isOpen = () => panel.classList.contains("open");
    const toggle = open => {
      if (!open && !isOpen()) return;
      clearTimeout(closeT);
      if (open) { panel.hidden = false; void panel.offsetWidth; panel.classList.add("open"); }
      else { panel.classList.remove("open"); closeT = setTimeout(() => { panel.hidden = true; }, reduce ? 0 : 260); }
      btn.setAttribute("aria-expanded", open);
      btn.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
    };
    leaveFns.push(() => clearTimeout(closeT));
    const sig = { signal: ctrl.signal };
    btn.onclick = () => toggle(!isOpen());
    document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) { toggle(false); btn.focus(); } }, sig);
    document.addEventListener("click", e => { if (!nav.contains(e.target)) toggle(false); }, sig);
    $$("[data-locked]", nav).forEach(l => l.onclick = () => toast("Jelajahi semua halaman dulu, ya."));
    $(".replay", nav).onclick = () => { write([]); go(root + "index.html"); };
  }

  function buildNext() {
    const box = $("#next");
    if (!box || idx < 0 || idx >= C.pages.length - 1) return;
    const n = C.pages[idx + 1];
    const label = n.id === "garden" ? "Menuju taman terakhir" : "Lanjut";
    box.innerHTML = `<a class="btn" data-go href="${root}${n.file}">${label} →</a>`;
  }

  // Dipanggil setiap kali sebuah halaman tampil (pertama kali & setiap navigasi).
  function mount() {
    root = body.dataset.root || "";
    id = body.dataset.page;
    visited = read();
    if (!visited.includes(id)) { visited.push(id); write(visited); }
    idx = C.pages.findIndex(p => p.id === id);
    buildNav();
    buildNext();
    if (U.pages[id]) U.pages[id]();
    observe();
  }

  // Dipanggil sebelum halaman diganti: hentikan timer, rAF, observer, dan listener milik halaman lama.
  function cleanup() {
    ctrl.abort(); ctrl = new AbortController();
    leaveFns.splice(0).forEach(fn => { try { fn(); } catch (e) {} });
  }

  // Link internal bertanda data-go: pindah halaman tanpa memuat ulang dokumen (lihat router.js).
  document.addEventListener("click", e => {
    const a = e.target.closest("a[data-go]");
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); if (!body.classList.contains("leaving")) go(a.href); }
  });
  addEventListener("pageshow", e => { if (e.persisted) body.classList.remove("leaving"); });
  // Setelah fade-in selesai, lepas animasi supaya efek "leaving" (fade-out) benar-benar terlihat.
  body.addEventListener("animationend", e => { if (e.target === body && e.animationName === "pin") body.style.animation = "none"; });

  // Ripple: satu listener untuk seluruh situs; elemen ripple dibuang sendiri setelah animasinya selesai.
  const RIP = ".btn,.ghost,.nav-btn,.tabs button,.replay,.note button,.zoom,.lb-x";
  const motionOK = matchMedia("(prefers-reduced-motion: no-preference)");
  document.addEventListener("pointerdown", e => {
    if (!motionOK.matches || e.button > 0) return;
    const t = e.target.closest && e.target.closest(RIP);
    if (!t || t.disabled || t.getAttribute("aria-disabled") === "true") return;
    const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    const s = document.createElement("span");
    s.className = "rip"; s.setAttribute("aria-hidden", "true");
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    t.append(s);
    s.addEventListener("animationend", () => s.remove(), { once: true });
  }, { passive: true });

  const U = window.U = {
    reduce, go, toast, observe, $, $$, mount, cleanup,
    get root() { return root; },
    get signal() { return ctrl.signal; },
    onLeave: fn => { leaveFns.push(fn); },
    pages: {}
  };

  const boot = () => { if (!(window.Router && window.Router.init())) mount(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
