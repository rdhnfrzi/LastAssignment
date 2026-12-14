/* Pemutar musik global.
   - Satu elemen <audio> untuk seluruh perjalanan (dibuat sekali, tidak pernah dibuat ulang).
   - Dimuat sekali per sesi; router.js menjaga dokumen tetap hidup saat pindah halaman,
     jadi lagu tidak terputus dan tidak mengulang dari awal.
   - Tidak ada autoplay: lagu hanya mulai setelah pengunjung menekan sesuatu. */
(() => {
  "use strict";
  if (window.Music) return;                       // jangan pernah membuat pemutar kedua

  const C = window.CONTENT || {};
  const S = C.song || {};
  const L = Object.assign({
    play: "Putar musik", pause: "Jeda musik", loading: "Memuat lagu…",
    error: "Lagunya belum bisa dimuat. Ketuk tombol musik untuk mencoba lagi.",
    blocked: "Browser menahan pemutaran. Ketuk tombol musik untuk memulai."
  }, C.music);

  const here = document.currentScript && document.currentScript.src;
  const BASE = here ? new URL("../", here).href : new URL("./", location.href).href;
  const SRC = new URL(S.src || "assets/music/backsound.mp3", BASE).href;

  /* ---------- elemen audio (satu-satunya) ---------- */
  const audio = new Audio();
  audio.preload = "none";                         // tidak mengunduh apa pun sebelum diminta
  audio.src = SRC;

  let failed = false;                             // true setelah error pemuatan nyata
  let pending = null;                             // play() yang sedang berjalan (anti double-tap)
  let msgTimer = 0;

  /* ---------- tombol mengambang ---------- */
  const el = document.createElement("div");
  el.className = "mu";
  el.innerHTML =
    '<button type="button" class="mu-btn" aria-label="' + L.play + '">' +
      '<span class="mu-disc" aria-hidden="true"></span>' +
      '<span class="mu-icon" aria-hidden="true">' +
        '<svg class="i-play" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>' +
        '<svg class="i-pause" viewBox="0 0 24 24"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>' +
      '</span>' +
    '</button>' +
    '<p class="mu-msg" role="status" aria-live="polite" hidden></p>';
  // Ditaruh setelah <body> (bukan di dalam) supaya tidak ikut terhapus saat isi halaman berganti.
  document.documentElement.append(el);
  const btn = el.querySelector(".mu-btn");
  const msg = el.querySelector(".mu-msg");

  const isPlaying = () => !audio.paused && !audio.ended && !failed;

  function showMsg(text, ms) {
    clearTimeout(msgTimer);
    msg.textContent = text;
    msg.hidden = !text;
    if (text && ms) msgTimer = setTimeout(() => { msg.hidden = true; }, ms);
  }

  function sync() {
    const on = isPlaying();
    const loading = on && audio.readyState < 3;   // diminta main, tapi data belum cukup
    el.classList.toggle("is-playing", on && !loading);
    el.classList.toggle("is-loading", loading);
    el.classList.toggle("is-error", failed);
    btn.setAttribute("aria-label", on ? L.pause : L.play);
    btn.setAttribute("aria-busy", loading ? "true" : "false");
    btn.title = on ? L.pause : L.play;
  }

  function fail() {
    failed = true;
    audio.pause();                                // pastikan state "paused" tidak berbohong
    showMsg(L.error, 9000);
    sync();
  }

  /* ---------- kontrol ---------- */
  function play() {
    if (pending) return pending;
    if (failed) { failed = false; showMsg(""); audio.load(); }   // coba lagi atas permintaan pengunjung
    const p = audio.play().then(() => {
      showMsg("");
      return true;
    }).catch(err => {
      if (err && err.name === "AbortError") return false;        // dijeda saat memuat: bukan error
      if (err && err.name === "NotAllowedError") { audio.pause(); showMsg(L.blocked, 7000); }
      else fail();
      return false;
    }).finally(() => { if (pending === p) pending = null; sync(); });
    pending = p;
    sync();
    return p;
  }

  function pause() { pending = null; audio.pause(); }
  function toggle() { return isPlaying() ? (pause(), Promise.resolve(false)) : play(); }

  btn.addEventListener("click", toggle);

  /* ---------- state selalu mengikuti audio yang sebenarnya ---------- */
  ["play", "playing", "pause", "waiting", "stalled", "canplay", "emptied"].forEach(t => audio.addEventListener(t, sync));
  audio.addEventListener("ended", () => { sync(); });
  audio.addEventListener("error", () => { if (audio.error) fail(); });

  /* ---------- kontrol di layar kunci / headset (HP) ---------- */
  if ("mediaSession" in navigator && window.MediaMetadata) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: S.title || "", artist: S.artist || "" });
      navigator.mediaSession.setActionHandler("play", () => { play(); });
      navigator.mediaSession.setActionHandler("pause", pause);
    } catch (e) { /* tidak didukung: abaikan */ }
  }

  /* ---------- dipakai router ---------- */
  window.Music = {
    el: audio,
    src: SRC,
    play, pause, toggle, isPlaying,
    setFrame: on => el.classList.toggle("in-frame", !!on),   // sedang di dalam "kejutan" (iframe)
    setAway: on => el.classList.toggle("is-away", !!on)      // sembunyi sementara (modal di iframe)
  };
  sync();
})();
