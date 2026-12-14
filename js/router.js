/* Navigasi di dalam satu dokumen supaya musik tidak terputus.
   - URL asli tetap dipakai (index.html, pages/museum.html, ...) lewat history.pushState,
     jadi refresh, link langsung, dan tombol back/forward tetap bekerja.
   - Isi halaman diambil dari js/shell-pages.js (dibuat otomatis oleh build.py), bukan fetch,
     jadi tidak ada request tambahan dan tidak ada halaman setengah termuat.
   - Kalau sesuatu tidak memungkinkan (mis. file:// atau URL tak dikenal), semua link
     jatuh kembali ke navigasi biasa — situs tetap berfungsi, hanya musiknya tidak menyambung. */
(() => {
  "use strict";
  if (window.Router) return;

  const here = (document.currentScript && document.currentScript.src) || [...document.scripts].map(s => s.src).find(s => /\/js\/router\.js/.test(s));
  const BASE = new URL("../", here || location.href).href;
  const BASE_PATH = new URL(BASE).pathname;
  const T = window.PAGE_TEMPLATES || {};
  const FRAME_HASH = "#kejutan";                  // flower.html#kejutan = "Lanjutkan kejutan"
  const FRAME_PAGE = "flower.html";
  const FRAME_SRC = BASE + "yeaaaa/flowers-for-someone/index.html";

  const canSPA = !!(history.pushState && window.PAGE_TEMPLATES && location.protocol !== "file:");
  const loaded = new Set([...document.scripts].map(s => s.src).filter(Boolean));
  let current = null;                             // kunci template yang sedang tampil
  let inFrame = false;
  let seq = 0;                                    // menandai render terbaru (anti balapan)
  let booted = false;

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  /* ---------- util ---------- */
  function parse(href) {
    let u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    if (u.protocol !== location.protocol || u.host !== location.host) return null;
    if (!u.pathname.startsWith(BASE_PATH)) return null;
    let rel = decodeURIComponent(u.pathname.slice(BASE_PATH.length));
    if (!rel || rel.endsWith("/")) rel += "index.html";
    if (!T[rel] && T[rel + ".html"]) rel += ".html";   // hosting dengan "pretty URL"
    return { rel, hash: u.hash, url: u.href };
  }

  function loadScript(name) {
    const src = BASE + "js/" + name;
    if (loaded.has(src)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => { loaded.add(src); resolve(); };
      s.onerror = () => reject(new Error("gagal memuat " + name));
      document.body.append(s);
    });
  }

  function replay() {                             // ulang fade-in halaman, seperti saat memuat dokumen baru
    const b = document.body;
    b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
  }

  function swap(tpl) {
    const b = document.body;
    [...b.childNodes].forEach(n => { if (n.nodeName !== "SCRIPT") n.remove(); });
    b.className = tpl.cls;
    b.dataset.page = tpl.id;
    b.dataset.root = tpl.root;
    const t = document.createElement("template");
    t.innerHTML = tpl.html;
    b.insertBefore(t.content, b.firstChild);
    document.title = tpl.title;
    replay();
  }

  const saveScroll = () => {
    try { history.replaceState(Object.assign({}, history.state, { y: scrollY }), ""); } catch (e) { /* abaikan */ }
  };

  function focusMain() {
    const m = document.getElementById("main");
    if (m) { m.setAttribute("tabindex", "-1"); m.focus({ preventScroll: true }); }
  }

  function closeFrame() {
    inFrame = false;
    if (window.Music) { Music.setFrame(false); Music.setAway(false); }
  }

  /* ---------- tampil halaman ---------- */
  async function render(rel, y) {
    const tpl = T[rel], my = ++seq;
    window.U.cleanup();
    closeFrame();
    try { await Promise.all(tpl.scripts.map(loadScript)); }
    catch (e) { location.href = BASE + rel; return; }       // skrip gagal: navigasi biasa
    if (my !== seq) return;
    swap(tpl);
    current = rel;
    window.U.mount();
    const de = document.documentElement;            // html memakai scroll-behavior:smooth; pindah halaman harus instan
    de.style.scrollBehavior = "auto"; scrollTo(0, y || 0); de.style.scrollBehavior = "";
    focusMain();
  }

  function openFrame() {
    ++seq;
    window.U.cleanup();
    inFrame = true; current = FRAME_PAGE;
    swap({ id: "frame", root: "", cls: "dark has-frame", title: "Kejutan terakhir · A Little Universe", html: "" });
    const f = document.createElement("iframe");
    f.className = "ext-frame";
    f.title = "Kejutan terakhir";
    f.src = FRAME_SRC;
    f.setAttribute("allow", "fullscreen; camera");
    document.body.insertBefore(f, document.body.firstChild);
    if (window.Music) Music.setFrame(true);
  }

  /* ---------- API ---------- */
  function to(href) {
    if (!canSPA) return false;
    const t = parse(href);
    if (!t) return false;
    const toFrame = t.rel.startsWith("yeaaaa/") || (t.rel === FRAME_PAGE && t.hash === FRAME_HASH);
    if (!toFrame && !T[t.rel]) return false;
    if (!toFrame && !inFrame && t.rel === current) { document.body.classList.remove("leaving"); return true; }   // sudah di sana
    const url = toFrame ? BASE + FRAME_PAGE + FRAME_HASH : t.url;
    saveScroll();
    try { history.pushState({ k: toFrame ? FRAME_PAGE + FRAME_HASH : t.rel }, "", url); }
    catch (e) { return false; }
    if (toFrame) openFrame(); else render(t.rel, 0);
    return true;
  }

  function route(replace) {
    const t = parse(location.href);
    if (!t || !T[t.rel]) return false;
    if (t.rel === FRAME_PAGE && t.hash === FRAME_HASH) { openFrame(); return true; }
    if (replace) return false;
    render(t.rel, (history.state && history.state.y) || 0);
    return true;
  }

  function init() {
    if (booted || !canSPA) return false;
    booted = true;
    const t = parse(location.href);
    current = t && T[t.rel] ? t.rel : null;
    try { history.replaceState(Object.assign({ k: current }, history.state), ""); } catch (e) { /* abaikan */ }

    addEventListener("popstate", () => {
      const n = parse(location.href);
      if (!n || !T[n.rel]) { location.reload(); return; }
      const wantFrame = n.rel === FRAME_PAGE && n.hash === FRAME_HASH;
      // Perubahan #fragment biasa (mis. "Lewati ke konten") bukan pindah halaman.
      if (!inFrame && !wantFrame && n.rel === current) return;
      if (wantFrame) { if (!inFrame) openFrame(); }
      else render(n.rel, (history.state && history.state.y) || 0);
    });

    // Modal kartu kenangan di dalam iframe memberi tahu kita agar tombol musik tidak menutupi tombol tutupnya.
    addEventListener("message", e => {
      const f = document.querySelector(".ext-frame");
      if (!f || e.source !== f.contentWindow || !e.data || e.data.type !== "mm-modal") return;
      if (window.Music) Music.setAway(!!e.data.open);
    });

    return route(true);                            // true bila langsung masuk ke #kejutan
  }

  window.Router = { to, init, get inFrame() { return inFrame; } };
})();
