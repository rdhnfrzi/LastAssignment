/* ==========================================================================
   Live Photobooth — vintage modern photobooth (vanilla JS, semua di Canvas, lokal).
   Namespace: .pb-  |  Tidak ada upload, tidak ada penyimpanan persisten (foto hanya di memori sesi).
   Bergantung pada: photobooth-frames.js (window.PB_FRAMES). Sticker dimuat malas.
   ========================================================================== */
(function () {
  'use strict';
  var FRAMES = window.PB_FRAMES || [];
  if (!FRAMES.length) { return; }

  var N = 6, CAP_W = 1280, CAP_H = 960, PREV_W = 640, PREV_H = 480, BLEED = 3;
  var SERIF = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
  var MONO = '"Courier New", Courier, monospace';
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------- filters */
  var FILTERS = [
    { id: 'natural', label: 'Natural' },
    { id: 'warm', label: 'Warm', gain: [1.07, 1.0, 0.89], sat: 1.08, bri: 0.01 },
    { id: 'cool', label: 'Cool', gain: [0.91, 1.0, 1.09], sat: 1.03 },
    { id: 'mono', label: 'Mono', sat: 0, con: 1.06 },
    { id: 'noir', label: 'Noir', sat: 0, con: 1.5, bri: -0.07, vig: 0.5 },
    { id: 'vintage', label: 'Vintage', gain: [1.07, 1.0, 0.85], sat: 0.78, con: 0.92, fade: 0.07, vig: 0.32 },
    { id: 'soft', label: 'Soft', con: 0.86, bri: 0.04, sat: 0.94, fade: 0.04, bloom: 0.38 },
    { id: 'vivid', label: 'Vivid', sat: 1.42, con: 1.14 }
  ];
  function filterById(id) { for (var i = 0; i < FILTERS.length; i++) { if (FILTERS[i].id === id) { return FILTERS[i]; } } return FILTERS[0]; }

  var lutCache = {};
  function getLut(f) {
    var key = f.id;
    if (lutCache[key]) { return lutCache[key]; }
    var gain = f.gain || [1, 1, 1], con = f.con == null ? 1 : f.con, bri = f.bri || 0, fade = f.fade || 0;
    var luts = [];
    for (var c = 0; c < 3; c++) {
      var t = new Uint8ClampedArray(256);
      for (var i = 0; i < 256; i++) {
        var v = i / 255 * gain[c];
        v = (v - 0.5) * con + 0.5 + bri;
        v = fade + v * (1 - fade);
        t[i] = Math.max(0, Math.min(1, v)) * 255 + 0.5;
      }
      luts.push(t);
    }
    return (lutCache[key] = luts);
  }

  var blurTmp;
  /* Satu-satunya pipeline filter: dipakai preview langsung, capture, editor dan export. k = intensitas 0..1 */
  function filterCtx(ctx, w, h, id, k) {
    var f = filterById(id);
    if (f.id === 'natural' || k <= 0) { return; }
    var img = ctx.getImageData(0, 0, w, h), d = img.data, lut = getLut(f);
    var sat = f.sat == null ? 1 : f.sat, vig = f.vig || 0;
    var Lr = lut[0], Lg = lut[1], Lb = lut[2];
    var vx = null;
    if (vig) { vx = new Float32Array(w); for (var xx = 0; xx < w; xx++) { var nx = (xx / (w - 1)) * 2 - 1; vx[xx] = nx * nx; } }
    var needSat = sat !== 1, kk = k;
    for (var y = 0, p = 0; y < h; y++) {
      var vy = 0;
      if (vig) { var ny = (y / (h - 1)) * 2 - 1; vy = ny * ny; }
      for (var x = 0; x < w; x++, p += 4) {
        var r = d[p], g = d[p + 1], b = d[p + 2], or = r, og = g, ob = b;
        if (needSat) {
          var l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
          r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
        }
        r = Lr[r | 0]; g = Lg[g | 0]; b = Lb[b | 0];
        if (vig) { var m = 1 - vig * 0.55 * (vx[x] + vy); r *= m; g *= m; b *= m; }
        d[p] = or + (r - or) * kk; d[p + 1] = og + (g - og) * kk; d[p + 2] = ob + (b - ob) * kk;
      }
    }
    ctx.putImageData(img, 0, 0);
    if (f.bloom) {   // glow lembut: salinan diperkecil lalu di-"screen" kembali (proporsional terhadap ukuran)
      var sw = Math.max(8, Math.round(w / 10)), sh = Math.max(8, Math.round(h / 10));
      blurTmp = blurTmp || document.createElement('canvas');
      blurTmp.width = sw; blurTmp.height = sh;
      var bc = blurTmp.getContext('2d'); bc.imageSmoothingQuality = 'high';
      bc.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sw, sh);
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = f.bloom * k; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(blurTmp, 0, 0, sw, sh, 0, 0, w, h); ctx.restore();
    }
  }

  /* ---------------------------------------------------------------- helpers */
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) { n.className = cls; } if (html != null) { n.innerHTML = html; } return n; }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function cloneCanvas(src) { var c = mkCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c; }
  function uid() { return 'i' + Math.random().toString(36).slice(2, 8); }

  var imgCache = {};
  function loadImg(src) {
    if (imgCache[src]) { return imgCache[src]; }
    return (imgCache[src] = new Promise(function (res, rej) {
      var i = new Image(); i.decoding = 'async';
      i.onload = function () { res(i); }; i.onerror = function () { delete imgCache[src]; rej(new Error('load ' + src)); };
      i.src = src;
    }));
  }

  /* ---------------------------------------------------------------- state */
  var S, els = {}, rafPrev = 0, stream = null, video = null, lastPrevT = 0, toastT = 0;
  var sess = { running: false, paused: false, cancel: false, gen: 0 };

  function freshState() {
    return {
      step: 'frame', frame: null, filter: 'natural', k: 1, facing: 'user', mode: 'auto',
      source: 'camera', cam: 'idle', camMsg: '', photos: [], retake: -1, picks: [],
      assign: [], tf: {}, items: [], texts: {}, sel: null, hist: [], redo: [], tab: 'foto',
      outTab: 'frame', dirty: false, camCount: 0
    };
  }
  function resetSession() { stopCamera(); S = freshState(); S.photos = new Array(N); for (var i = 0; i < N; i++) { S.photos[i] = null; } }
  function photoCount() { var n = 0; for (var i = 0; i < N; i++) { if (S.photos[i]) { n++; } } return n; }

  /* ---------------------------------------------------------------- camera */
  function stopCamera() {
    sess.cancel = true; sess.running = false; sess.paused = false; sess.gen++;
    cancelAnimationFrame(rafPrev); rafPrev = 0;
    if (stream) { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* abaikan */ } }); stream = null; }
    if (video) { try { video.pause(); } catch (e) { /* abaikan */ } video.srcObject = null; video = null; }
    if (S) { S.cam = 'idle'; }
  }

  function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      S.cam = 'error'; S.camMsg = 'Kamera tidak tersedia di perangkat atau browser ini.'; renderStep(); return;
    }
    stopCamera(); S.cam = 'starting'; renderStep();
    var gen = sess.gen;
    var constraints = { audio: false, video: { facingMode: { ideal: S.facing }, width: { ideal: 1280 }, height: { ideal: 960 } } };
    navigator.mediaDevices.getUserMedia(constraints).then(function (st) {
      if (gen !== sess.gen || !els.modal.classList.contains('is-open') || S.step !== 'camera') { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = st; sess.cancel = false;
      video = document.createElement('video');
      video.setAttribute('playsinline', ''); video.muted = true; video.srcObject = st;
      return video.play().then(function () {
        S.cam = 'live';
        return navigator.mediaDevices.enumerateDevices().then(function (ds) {
          S.camCount = ds.filter(function (d) { return d.kind === 'videoinput'; }).length;
        }, function () { S.camCount = 2; });
      }).then(function () { renderStep(); loopPreview(); });
    }).catch(function (err) {
      if (gen !== sess.gen) { return; }
      var n = err && err.name;
      S.cam = 'error';
      S.camMsg = (n === 'NotAllowedError' || n === 'SecurityError') ? 'Izin kamera ditolak.'
        : (n === 'NotFoundError' || n === 'OverconstrainedError') ? 'Kamera tidak ditemukan.' : 'Kamera gagal dijalankan.';
      renderStep();
    });
  }

  function isMirrored() { return S.facing === 'user'; }

  /* gambar frame video ke kanvas w×h dengan crop 4:3 "cover"; mirror hanya untuk preview */
  function drawVideoTo(c, w, h, mirror) {
    var vw = video.videoWidth, vh = video.videoHeight; if (!vw || !vh) { return false; }
    var sw = vw, sh = vw * h / w; if (sh > vh) { sh = vh; sw = vh * w / h; }
    var sx = (vw - sw) / 2, sy = (vh - sh) / 2, x = c.getContext('2d', { willReadFrequently: true });
    x.save(); if (mirror) { x.translate(w, 0); x.scale(-1, 1); }
    x.drawImage(video, sx, sy, sw, sh, 0, 0, w, h); x.restore();
    return true;
  }

  function loopPreview() {
    cancelAnimationFrame(rafPrev);
    function frame(t) {
      rafPrev = requestAnimationFrame(frame);
      if (!video || S.cam !== 'live' || !els.prev) { return; }
      if (t - lastPrevT < 32) { return; }
      lastPrevT = t;
      if (drawVideoTo(els.prev, PREV_W, PREV_H, isMirrored())) {
        filterCtx(els.prev.getContext('2d', { willReadFrequently: true }), PREV_W, PREV_H, S.filter, S.k);
      }
    }
    rafPrev = requestAnimationFrame(frame);
  }

  function captureNow() {
    if (!video) { return null; }
    var vw = video.videoWidth, vh = video.videoHeight; if (!vw || !vh) { return null; }
    var w = CAP_W, h = CAP_H;
    var c = mkCanvas(w, h);
    if (!drawVideoTo(c, w, h, false)) { return null; }          // hasil capture TIDAK mirror
    filterCtx(c.getContext('2d', { willReadFrequently: true }), w, h, S.filter, S.k);
    return c;
  }

  function flash() {
    if (RM || !els.flash) { return; }
    els.flash.classList.remove('is-on'); void els.flash.offsetWidth; els.flash.classList.add('is-on');
  }

  function nextEmpty() { for (var i = 0; i < N; i++) { if (!S.photos[i]) { return i; } } return -1; }

  function waitTick(ms, gen) {   // menunggu ms "waktu aktif" (berhenti saat pause)
    return new Promise(function (res, rej) {
      var acc = 0, last = performance.now();
      (function step() {
        if (gen !== sess.gen || sess.cancel) { rej(new Error('cancel')); return; }
        var now = performance.now(), dt = Math.min(now - last, 250); last = now;   // waktu nyata, bukan jumlah tick
        if (!sess.paused) { acc += dt; }
        if (acc >= ms) { res(); } else { setTimeout(step, 40); }
      })();
    });
  }

  function setCount(n) {
    if (!els.count) { return; }
    els.count.textContent = n ? String(n) : '';
    els.count.classList.toggle('is-on', !!n);
    if (n && !RM) { els.count.classList.remove('is-pop'); void els.count.offsetWidth; els.count.classList.add('is-pop'); }
  }

  function afterCapture(idx) {
    S.dirty = true;
    flash(); updateProgress();
    if (S.retake >= 0) { S.retake = -1; stopCamera(); go('review'); return true; }
    if (nextEmpty() < 0) { stopCamera(); go('review'); return true; }
    return false;
  }

  function runAuto() {
    if (sess.running || S.cam !== 'live') { return; }
    sess.running = true; sess.paused = false; sess.cancel = false;
    var gen = sess.gen;
    syncCamUI();
    (async function () {
      try {
        while (true) {
          var idx = S.retake >= 0 ? S.retake : nextEmpty();
          if (idx < 0) { break; }
          for (var c = 3; c >= 1; c--) { setCount(c); await waitTick(1000, gen); }
          setCount(0);
          var cv = captureNow(); if (!cv) { throw new Error('cancel'); }
          S.photos[idx] = cv;
          if (afterCapture(idx)) { break; }
          await waitTick(1000, gen);            // jeda 1 detik antar foto
        }
      } catch (e) { /* dibatalkan */ }
      setCount(0);
      if (gen === sess.gen) { sess.running = false; sess.paused = false; syncCamUI(); }
    })();
  }

  function cancelAuto() { sess.cancel = true; setCount(0); sess.running = false; sess.paused = false; sess.gen++; syncCamUI(); }

  function manualShot() {
    if (S.cam !== 'live') { return; }
    var idx = S.retake >= 0 ? S.retake : nextEmpty(); if (idx < 0) { return; }
    var cv = captureNow(); if (!cv) { return; }
    S.photos[idx] = cv; afterCapture(idx);
  }

  /* ---------------------------------------------------------------- shell UI */
  var STEPS = ['Frame', 'Foto', 'Review', 'Edit', 'Hasil'];
  var STEP_IDX = { frame: 0, camera: 1, review: 2, pick: 2, editor: 3, final: 4 };

  function notifyParent(open) {
    try { if (window.parent !== window) { window.parent.postMessage({ type: 'mm-modal', open: open }, '*'); } } catch (e) { /* abaikan */ }
  }

  function toast(msg) {
    if (!els.toast) { return; }
    els.toast.textContent = msg; els.toast.classList.add('is-shown');
    clearTimeout(toastT); toastT = setTimeout(function () { els.toast.classList.remove('is-shown'); }, 2600);
  }

  function build() {
    var root = el('div', 'pb-root');
    root.innerHTML =
      '<div class="pb-cta"><button type="button" class="pb-cta__btn" aria-haspopup="dialog"><span aria-hidden="true">◉</span> Live Photobooth</button><p class="pb-cta__note">pilih salah satu dulu yaa, pilih upload foto polaroid dulu atau mau langsung photobooth? up to you yaa! tapi tolong akses live photoboothnya ya nad, ikutin panduannya and you\'ll get to my final pages!</p></div>' +
      '<div class="pb-modal" role="dialog" aria-modal="true" aria-labelledby="pb-title" aria-hidden="true">' +
        '<div class="pb-backdrop"></div>' +
        '<div class="pb-panel">' +
          '<header class="pb-head">' +
            '<div class="pb-head__txt"><p class="pb-eyebrow">✦ vintage photobooth</p><h2 class="pb-title" id="pb-title">Live Photobooth</h2></div>' +
            '<button type="button" class="pb-close" aria-label="Tutup photobooth">×</button>' +
          '</header>' +
          '<ol class="pb-steps" aria-label="Langkah"></ol>' +
          '<div class="pb-body"></div>' +
          '<footer class="pb-foot"></footer>' +
          '<div class="pb-confirm" hidden><div class="pb-confirm__box" role="alertdialog" aria-modal="true" aria-labelledby="pb-cf-t">' +
            '<h3 id="pb-cf-t">Tinggalkan sesi ini?</h3><p>Fotomu belum diunduh dan akan hilang bila kamu keluar.</p>' +
            '<div class="pb-row"><button type="button" class="pb-btn" data-cf="stay">Tetap di sini</button><button type="button" class="pb-btn pb-btn--danger" data-cf="leave">Keluar</button></div>' +
          '</div></div>' +
          '<div class="pb-toast" role="status" aria-live="polite"></div>' +
        '</div>' +
      '</div>';
    document.documentElement.appendChild(root);
    els.root = root; els.cta = root.querySelector('.pb-cta'); els.ctaBtn = root.querySelector('.pb-cta__btn');
    els.modal = root.querySelector('.pb-modal'); els.panel = root.querySelector('.pb-panel');
    els.steps = root.querySelector('.pb-steps'); els.body = root.querySelector('.pb-body'); els.foot = root.querySelector('.pb-foot');
    els.close = root.querySelector('.pb-close'); els.confirm = root.querySelector('.pb-confirm'); els.toast = root.querySelector('.pb-toast');
    els.title = root.querySelector('.pb-title');
  }

  function fitViewport() {
    var vv = window.visualViewport; if (!vv || !els.root || Math.abs(vv.scale - 1) > 0.01) { return; }
    var gx = window.innerWidth - vv.width, gy = window.innerHeight - vv.height, st = els.root.style;
    if (gx > 0.5 || gy > 0.5) { st.setProperty('--pb-vw', vv.width + 'px'); st.setProperty('--pb-vh', vv.height + 'px'); }
    else { st.removeProperty('--pb-vw'); st.removeProperty('--pb-vh'); }
  }

  function placeCta() {   // tepat di bawah (portrait) / di atas (landscape) tombol "Create Your Memory" yang sudah ada
    var mm = document.querySelector('.mm-cta'), st = els.cta.style;
    st.top = 'auto'; st.bottom = 'auto';
    if (mm) {
      var r = mm.getBoundingClientRect();
      if (window.innerWidth <= window.innerHeight) { st.top = Math.round(r.bottom + 12) + 'px'; }
      else { st.bottom = Math.round(window.innerHeight - r.top + 12) + 'px'; }
    } else { st.bottom = '110px'; }
  }

  function showCta() { fitViewport(); placeCta(); setTimeout(function () { placeCta(); els.cta.classList.add('is-visible'); }, 900); }

  function openModal() {
    if (!S) { resetSession(); }
    notifyParent(true); fitViewport();
    els.modal.classList.add('is-open'); els.modal.setAttribute('aria-hidden', 'false');
    document.addEventListener('keydown', onKey);
    go(S.step);
    setTimeout(function () { els.close.focus(); }, 60);
  }

  function reallyClose(goFinal) {
    stopCamera(); S = null; resetSession();     // foto dibuang dari memori
    els.confirm.hidden = true;
    notifyParent(false);
    els.modal.classList.remove('is-open'); els.modal.setAttribute('aria-hidden', 'true');
    document.removeEventListener('keydown', onKey);
    els.body.innerHTML = ''; els.foot.innerHTML = '';
    if (goFinal && window.PostPhotobooth) {
      document.body.classList.add('ppb-active');
      var memoryCta = document.querySelector('.mm-cta');
      var photoboothCta = els.cta || document.querySelector('.pb-cta');

      [memoryCta, photoboothCta].forEach(function (cta) {
        if (!cta) return;

        cta.hidden = true;
        cta.setAttribute('aria-hidden', 'true');
        cta.style.setProperty('display', 'none', 'important');
        cta.style.setProperty('visibility', 'hidden', 'important');
        cta.style.setProperty('pointer-events', 'none', 'important');
      });

      window.PostPhotobooth.start();
    }
    else if (els.ctaBtn) { els.ctaBtn.focus(); }
  }

  function closeModal() { if (S && S.dirty && photoCount() > 0) { els.confirm.hidden = false; els.confirm.querySelector('[data-cf=stay]').focus(); } else { reallyClose(); } }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (!els.confirm.hidden) { els.confirm.hidden = true; return; }
      if (els.panel.querySelector('.pb-textedit.is-open')) { return; }
      closeModal(); return;
    }
    if (S && S.step === 'editor' && (e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) {
      if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); if (e.shiftKey) { redo(); } else { undo(); } }
      if (e.key === 'y' || e.key === 'Y') { e.preventDefault(); redo(); }
    }
    if (S && S.step === 'editor' && (e.key === 'Delete' || e.key === 'Backspace') && S.sel && S.sel.type === 'item' && !/INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) {
      e.preventDefault(); deleteSel();
    }
    if (e.key !== 'Tab') { return; }
    var list = Array.prototype.filter.call(els.panel.querySelectorAll('button, input, textarea, select, [tabindex="0"]'), function (n) { return !n.disabled && n.offsetParent !== null && !(n.closest('[hidden]')); });
    if (els.confirm.hidden === false) { list = Array.prototype.slice.call(els.confirm.querySelectorAll('button')); }
    if (!list.length) { return; }
    var a = document.activeElement, first = list[0], last = list[list.length - 1];
    if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }

  function go(step) {
    if (step !== 'camera') { stopCamera(); }
    if (els.foot) { els.foot.classList.remove('pb-foot--final'); }
    S.step = step;
    renderStep();
    els.body.scrollTop = 0;
  }

  function btn(label, cls, onclick, attrs) {
    var b = el('button', 'pb-btn' + (cls ? ' ' + cls : ''), label); b.type = 'button';
    if (attrs) { for (var k in attrs) { b.setAttribute(k, attrs[k]); } }
    if (onclick) { b.addEventListener('click', onclick); }
    return b;
  }

  function renderSteps() {
    var cur = STEP_IDX[S.step], h = '';
    for (var i = 0; i < STEPS.length; i++) { h += '<li class="' + (i === cur ? 'is-cur' : i < cur ? 'is-done' : '') + '"' + (i === cur ? ' aria-current="step"' : '') + '><span>' + (i + 1) + '</span>' + STEPS[i] + '</li>'; }
    els.steps.innerHTML = h;
  }

  function renderStep() {
    renderSteps();
    els.body.innerHTML = ''; els.foot.innerHTML = '';
    els.prev = null; els.count = null; els.flash = null;
    els.body.className = 'pb-body pb-body--' + S.step;
    ({ frame: stepFrame, camera: stepCamera, review: stepReview, pick: stepPick, editor: stepEditor, final: stepFinal })[S.step]();
  }

  /* ---------------------------------------------------------------- step: frame */
  var thumbCache = {};
  function thumbFor(f) {
    if (thumbCache[f.id]) { return Promise.resolve(thumbCache[f.id]); }
    return new Promise(function (res) {
      var i = new Image(); i.decoding = 'async';
      i.onload = function () {
        var tw = 260, sc = tw / f.width, c = mkCanvas(tw, f.height * sc), x = c.getContext('2d');
        x.fillStyle = f.bg ? 'rgb(' + f.bg.join(',') + ')' : '#e9dcc3'; x.fillRect(0, 0, c.width, c.height);
        x.save(); x.scale(sc, sc); x.fillStyle = '#d8c7a8';
        f.slots.forEach(function (s) { quadPath(x, s.quad, 0); x.fill(); });
        x.restore(); x.drawImage(i, 0, 0, c.width, c.height);
        i.src = ''; thumbCache[f.id] = c; res(c);      // overlay besar dilepas lagi; hanya thumbnail yang disimpan
      };
      i.onerror = function () { res(null); };
      i.src = f.overlay;
    });
  }

  function stepFrame() {
    var wrap = el('div', 'pb-frames');
    wrap.appendChild(el('p', 'pb-lead', 'Pilih frame mana aja, tetap dapat 6x foto even kamu pilih layout 1 foto, jadi bebas pilih yaa!'));
    var grid = el('div', 'pb-frame-grid'); grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', 'Pilih frame');
    var queue = [];
    FRAMES.forEach(function (f) {
      var b = el('button', 'pb-frame' + (S.frame === f ? ' is-sel' : ''));
      b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', S.frame === f ? 'true' : 'false');
      b.innerHTML = '<span class="pb-frame__img"><i class="pb-frame__ph"></i></span><span class="pb-frame__name">' + esc(f.label) + '</span><span class="pb-frame__meta">' + f.slots.length + ' slot</span>';
      b.addEventListener('click', function () {
        S.frame = f; Array.prototype.forEach.call(grid.children, function (c) { c.classList.remove('is-sel'); c.setAttribute('aria-checked', 'false'); });
        b.classList.add('is-sel'); b.setAttribute('aria-checked', 'true'); next.disabled = false;
      });
      grid.appendChild(b); queue.push({ f: f, box: b.querySelector('.pb-frame__img') });
    });
    wrap.appendChild(grid); els.body.appendChild(wrap);
    (function loadNext() {      // satu per satu, hanya yang terlihat (aset besar tidak dimuat serentak)
      var q = queue.shift(); if (!q) { return; }
      var go2 = function () { thumbFor(q.f).then(function (c) { if (c && q.box.isConnected) { q.box.innerHTML = ''; q.box.appendChild(cloneCanvas(c)); } setTimeout(loadNext, 30); }); };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); go2(); } }, { root: els.body, rootMargin: '300px' });
        io.observe(q.box);
      } else { go2(); }
    })();
    var next = btn('Lanjut — aktifkan kamera', 'pb-btn--primary', function () { S.source = 'camera'; S.cam = 'idle'; go('camera'); });
    next.disabled = !S.frame; els.foot.appendChild(next);
  }

  /* ---------------------------------------------------------------- step: camera / upload */
  function filterStrip() {
    var box = el('div', 'pb-filters');
    var strip = el('div', 'pb-chips'); strip.setAttribute('role', 'radiogroup'); strip.setAttribute('aria-label', 'Filter');
    FILTERS.forEach(function (f) {
      var c = el('button', 'pb-chip' + (S.filter === f.id ? ' is-sel' : ''), esc(f.label));
      c.type = 'button'; c.setAttribute('role', 'radio'); c.setAttribute('aria-checked', S.filter === f.id ? 'true' : 'false'); c.dataset.f = f.id;
      c.addEventListener('click', function () {
        S.filter = f.id; Array.prototype.forEach.call(strip.children, function (n) { var on = n.dataset.f === f.id; n.classList.toggle('is-sel', on); n.setAttribute('aria-checked', on ? 'true' : 'false'); });
        c.scrollIntoView && c.scrollIntoView({ block: 'nearest', inline: 'center', behavior: RM ? 'auto' : 'smooth' });
        if (S.source === 'upload') { renderUploadPreview(); }
      });
      strip.appendChild(c);
    });
    var row = el('label', 'pb-slider');
    row.innerHTML = '<span>Intensitas</span><input type="range" min="0" max="100" step="1" value="' + Math.round(S.k * 100) + '" aria-label="Intensitas filter"><output>' + Math.round(S.k * 100) + '%</output>';
    var inp = row.querySelector('input'), out = row.querySelector('output');
    inp.addEventListener('input', function () { S.k = inp.value / 100; out.textContent = inp.value + '%'; if (S.source === 'upload') { renderUploadPreview(); } });
    box.appendChild(strip); box.appendChild(row);
    return box;
  }

  function updateProgress() {
    if (!els.prog) { return; }
    var n = photoCount(), idx = S.retake >= 0 ? S.retake : Math.min(n, N - 1);
    if (els.badge) { els.badge.textContent = S.retake >= 0 ? 'Ulangi foto ' + (S.retake + 1) + '/6' : (n >= N ? '6/6' : (n + 1) + '/6'); }
    Array.prototype.forEach.call(els.prog.children, function (d, i) {
      d.classList.toggle('is-done', !!S.photos[i]); d.classList.toggle('is-cur', i === idx && !S.photos[i] || (S.retake === i));
      d.innerHTML = '';
      if (S.photos[i]) { var t = mkCanvas(64, 48); t.getContext('2d').drawImage(S.photos[i], 0, 0, 64, 48); d.appendChild(t); } else { d.textContent = i + 1; }
    });
  }

  function syncCamUI() {
    if (!els.shutter) { return; }
    var run = sess.running, manual = S.mode === 'manual', paused = sess.paused;
    els.shutter.hidden = run && !manual;
    els.shutter.textContent = manual ? '' : (S.retake >= 0 ? 'Ambil ulang' : (photoCount() ? 'Lanjutkan sesi' : 'Mulai sesi'));
    els.shutter.classList.toggle('pb-shutter', manual);
    els.shutter.setAttribute('aria-label', manual ? 'Ambil foto' : els.shutter.textContent);
    els.pause.hidden = !(run && !manual); els.cancelB.hidden = !(run && !manual);
    els.pause.textContent = paused ? 'Lanjut' : 'Jeda';
    els.pause.setAttribute('aria-pressed', paused ? 'true' : 'false');
    Array.prototype.forEach.call(els.modeBtns, function (b) { b.disabled = run; });
    if (els.switchB) { els.switchB.disabled = run; }
    Array.prototype.forEach.call(els.restartB ? [els.restartB] : [], function (b) { b.disabled = run; });
  }

  function stepCamera() {
    if (S.source === 'upload') { return stepUpload(); }
    var wrap = el('div', 'pb-cam');
    var stage = el('div', 'pb-stage');
    if (S.cam === 'live') {
      var cv = el('canvas', 'pb-preview'); cv.width = PREV_W; cv.height = PREV_H; cv.setAttribute('aria-label', 'Pratinjau kamera');
      stage.appendChild(cv); els.prev = cv;
      stage.appendChild(el('div', 'pb-badge', '1/6')); els.badge = stage.lastChild;
      var cnt = el('div', 'pb-count'); cnt.setAttribute('aria-live', 'assertive'); stage.appendChild(cnt); els.count = cnt;
      var fl = el('div', 'pb-flash'); stage.appendChild(fl); els.flash = fl;
    } else {
      var msg = el('div', 'pb-stage__msg');
      if (S.cam === 'starting') { msg.innerHTML = '<p class="pb-spin" aria-hidden="true"></p><p>Menyalakan kamera…</p>'; }
      else if (S.cam === 'error') {
        msg.innerHTML = '<p class="pb-msg-title">' + esc(S.camMsg) + '</p><p class="pb-muted">Kamu tetap bisa lanjut dengan mengunggah foto sendiri.</p>';
        var row = el('div', 'pb-row');
        row.appendChild(btn('Coba lagi', '', startCamera));
        row.appendChild(btn('Unggah foto', 'pb-btn--primary', function () { S.source = 'upload'; S.retake = -1; renderStep(); }));
        msg.appendChild(row);
      } else {
        msg.innerHTML = '<p class="pb-msg-title">Siap berfoto?</p><p class="pb-muted">Kamera hanya menyala selama kamu di layar ini. Semua diproses di perangkatmu — tidak ada yang diunggah.</p>';
        msg.appendChild(btn('Aktifkan kamera', 'pb-btn--primary', startCamera));
      }
      stage.appendChild(msg);
    }
    wrap.appendChild(stage);
    var prog = el('div', 'pb-prog'); prog.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < N; i++) { prog.appendChild(el('span', 'pb-prog__d')); }
    els.prog = prog; wrap.appendChild(prog);

    if (S.cam === 'live') {
      wrap.appendChild(filterStrip());
      var opt = el('div', 'pb-camrow');
      var seg = el('div', 'pb-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Mode pengambilan');
      els.modeBtns = [];
      [['auto', 'Auto'], ['manual', 'Manual']].forEach(function (m) {
        var b = el('button', 'pb-seg__b' + (S.mode === m[0] ? ' is-sel' : ''), m[1]); b.type = 'button'; b.setAttribute('aria-pressed', S.mode === m[0] ? 'true' : 'false');
        b.addEventListener('click', function () { S.mode = m[0]; Array.prototype.forEach.call(seg.children, function (x, j) { var on = j === (m[0] === 'auto' ? 0 : 1); x.classList.toggle('is-sel', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); syncCamUI(); });
        seg.appendChild(b); els.modeBtns.push(b);
      });
      opt.appendChild(seg);
      if (S.camCount > 1) {
        els.switchB = btn('⟲ Kamera ' + (S.facing === 'user' ? 'belakang' : 'depan'), 'pb-btn--ghost', function () { S.facing = S.facing === 'user' ? 'environment' : 'user'; startCamera(); });
        opt.appendChild(els.switchB);
      } else { els.switchB = null; }
      wrap.appendChild(opt);
      wrap.appendChild(el('p', 'pb-hint', 'Pratinjau tampil seperti cermin; hasil foto tidak dibalik.'));
    }
    els.body.appendChild(wrap);

    var back = S.retake >= 0 ? btn('← Review', 'pb-btn--ghost', function () { S.retake = -1; go('review'); }) : btn('← Frame', 'pb-btn--ghost', function () { go('frame'); });
    els.foot.appendChild(back);
    if (S.cam === 'live') {
      els.restartB = null;
      els.pause = btn('Jeda', '', function () { sess.paused = !sess.paused; syncCamUI(); }); els.pause.hidden = true;
      els.cancelB = btn('Batal', 'pb-btn--ghost', cancelAuto); els.cancelB.hidden = true;
      els.shutter = btn('Mulai sesi', 'pb-btn--primary', function () { if (S.mode === 'manual') { manualShot(); } else { runAuto(); } });
      els.foot.appendChild(els.cancelB); els.foot.appendChild(els.pause); els.foot.appendChild(els.shutter);
      if (S.retake < 0 && photoCount() > 0) { els.restartB = btn('Ulang sesi', 'pb-btn--ghost', function () { S.photos = new Array(N); for (var q = 0; q < N; q++) { S.photos[q] = null; } updateProgress(); syncCamUI(); }); els.foot.insertBefore(els.restartB, els.cancelB); }
      updateProgress(); syncCamUI();
    }
  }

  /* upload fallback — alur Live Photobooth yang sama */
  function fileToCanvas(file) {
    function fromBmp(b) { var m = Math.max(b.width, b.height), s = m > 1600 ? 1600 / m : 1, c = mkCanvas(b.width * s, b.height * s); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); if (b.close) { b.close(); } return c; }
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: 'from-image' }).then(fromBmp, function () { return viaImg(); });
    }
    return viaImg();
    function viaImg() {
      return new Promise(function (res, rej) {
        var u = URL.createObjectURL(file), i = new Image();
        i.onload = function () { var r = fromBmp(i); URL.revokeObjectURL(u); res(r); }; i.onerror = function () { URL.revokeObjectURL(u); rej(new Error('img')); }; i.src = u;
      });
    }
  }

  function bakeIf(i) { var c = S.photos[i]; if (c && !c.__baked) { filterCtx(c.getContext('2d', { willReadFrequently: true }), c.width, c.height, S.filter, S.k); c.__baked = true; } }

  function renderUploadPreview() {
    if (!els.prev) { return; }
    var first = -1; for (var i = 0; i < N; i++) { if (S.photos[i]) { first = i; break; } }
    var x = els.prev.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, PREV_W, PREV_H);
    if (first < 0) { x.fillStyle = '#e9dcc3'; x.fillRect(0, 0, PREV_W, PREV_H); return; }
    var c = S.photos[first], sw = c.width, sh = c.width * PREV_H / PREV_W; if (sh > c.height) { sh = c.height; sw = c.height * PREV_W / PREV_H; }
    x.drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, 0, 0, PREV_W, PREV_H);
    if (!c.__baked) { filterCtx(x, PREV_W, PREV_H, S.filter, S.k); }
  }

  function stepUpload() {
    var wrap = el('div', 'pb-cam pb-upload');
    var intro = el('p', 'pb-lead', S.retake >= 0 ? 'Pilih foto pengganti untuk foto ' + (S.retake + 1) + '.' : 'Unggah <b>6 foto</b> (boleh sekaligus). Foto hanya diproses di perangkatmu.');
    wrap.appendChild(intro);
    var stage = el('div', 'pb-stage'); var cv = el('canvas', 'pb-preview'); cv.width = PREV_W; cv.height = PREV_H; stage.appendChild(cv); els.prev = cv; wrap.appendChild(stage);
    var grid = el('div', 'pb-upgrid');
    for (var i = 0; i < N; i++) { (function (i) {
      var b = el('button', 'pb-upslot'); b.type = 'button'; b.setAttribute('aria-label', 'Foto ' + (i + 1));
      b.addEventListener('click', function () { pickFiles(i); }); grid.appendChild(b);
    })(i); }
    els.upgrid = grid; wrap.appendChild(grid);
    wrap.appendChild(filterStrip());
    els.body.appendChild(wrap);
    els.prog = null; els.badge = null;
    var file = el('input'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp,image/heic,image/*'; file.multiple = true; file.hidden = true; els.body.appendChild(file); els.file = file;
    file.addEventListener('change', function () { handleFiles(Array.prototype.slice.call(file.files || []), file.__start); file.value = ''; });
    var back = btn(S.retake >= 0 ? '← Review' : '← Frame', 'pb-btn--ghost', function () { var rt = S.retake >= 0; S.retake = -1; go(rt ? 'review' : 'frame'); });
    els.foot.appendChild(back);
    els.upNext = btn('Lanjut — review', 'pb-btn--primary', function () { for (var q = 0; q < N; q++) { bakeIf(q); } S.dirty = true; S.retake = -1; go('review'); });
    els.foot.appendChild(els.upNext); syncUpload();
  }

  function pickFiles(start) { els.file.__start = start; els.file.multiple = S.retake < 0; els.file.click(); }

  function handleFiles(files, start) {
    files = files.filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name); });
    if (!files.length) { return; }
    start = start > 0 ? start % N : 0;
    var slots = [];
    if (S.retake >= 0) { slots = [S.retake]; }
    else { for (var j = 0; j < N; j++) { var k = (start + j) % N; if (j === 0 || !S.photos[k]) { slots.push(k); } } }
    var jobs = files.slice(0, slots.length);
    if (files.length > slots.length) { toast('Hanya 6 foto yang dipakai.'); }
    Promise.all(jobs.map(fileToCanvas)).then(function (cs) {
      cs.forEach(function (c, n) { S.photos[slots[n]] = c; if (S.retake >= 0) { bakeIf(slots[n]); } });
      S.dirty = true;
      if (S.retake >= 0) { S.retake = -1; go('review'); return; }
      syncUpload();
    }, function () { toast('Foto tidak bisa dibaca. Coba file lain.'); });
  }

  function syncUpload() {
    if (!els.upgrid) { return; }
    Array.prototype.forEach.call(els.upgrid.children, function (b, i) {
      b.innerHTML = ''; b.classList.toggle('is-filled', !!S.photos[i]);
      if (S.photos[i]) { var t = mkCanvas(96, 72), c = S.photos[i]; var sw = c.width, sh = c.width * 0.75; if (sh > c.height) { sh = c.height; sw = sh / 0.75; } t.getContext('2d').drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, 0, 0, 96, 72); b.appendChild(t); b.appendChild(el('span', 'pb-upslot__n', '↻ ' + (i + 1))); }
      else { b.innerHTML = '<span class="pb-upslot__plus">+</span><span class="pb-upslot__n">' + (i + 1) + '</span>'; }
    });
    els.upNext.disabled = photoCount() < N;
    renderUploadPreview();
  }

  /* ---------------------------------------------------------------- step: review */
  function thumbOf(c, w, h) { var t = mkCanvas(w, h), sw = c.width, sh = c.width * h / w; if (sh > c.height) { sh = c.height; sw = sh * w / h; } t.getContext('2d').drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, 0, 0, w, h); return t; }

  function stepReview() {
    var wrap = el('div', 'pb-review');
    wrap.appendChild(el('p', 'pb-lead', 'Periksa enam fotomu. Ketuk <b>Ulangi</b> untuk mengganti satu foto.'));
    var grid = el('div', 'pb-revgrid');
    for (var i = 0; i < N; i++) { (function (i) {
      var card = el('figure', 'pb-rev'); card.appendChild(thumbOf(S.photos[i], 320, 240));
      var cap = el('figcaption', 'pb-rev__cap', '<span>Foto ' + (i + 1) + '</span>'); var rb = btn('Ulangi', 'pb-btn--mini', function () { S.retake = i; if (S.source === 'upload') { renderStep0('camera'); } else { S.cam = 'idle'; go('camera'); } });
      cap.appendChild(rb); card.appendChild(cap); grid.appendChild(card);
    })(i); }
    wrap.appendChild(grid); els.body.appendChild(wrap);
    els.foot.appendChild(btn('Ulangi semua', 'pb-btn--ghost', function () { S.photos = new Array(N); for (var i = 0; i < N; i++) { S.photos[i] = null; } S.retake = -1; S.cam = 'idle'; go('camera'); }));
    els.foot.appendChild(btn('Lanjut ke editor', 'pb-btn--primary', function () { S.frame.slots.length < N ? go('pick') : (initAssign(S.frame.slots.map(function (_, i) { return i; })), go('editor')); }));
  }
  function renderStep0(step) { S.step = step; renderStep(); }

  function initAssign(list) {
    S.assign = list.slice(); S.tf = {}; S.items = []; S.sel = { type: 'slot', i: 0 }; S.tab = 'foto';
    S.texts = {}; (S.frame.textBlocks || []).forEach(function (b) { S.texts[b.id] = { text: b.default, dx: 0, dy: 0, size: 1, align: b.align }; });
    S.hist = [snap()]; S.hi = 0;
  }

  /* ---------------------------------------------------------------- step: pick favourites */
  function stepPick() {
    var need = S.frame.slots.length, wrap = el('div', 'pb-review');
    var lead = el('p', 'pb-lead'); wrap.appendChild(lead);
    var grid = el('div', 'pb-revgrid');
    var cards = [];
    for (var i = 0; i < N; i++) { (function (i) {
      var b = el('button', 'pb-rev pb-rev--pick'); b.type = 'button'; b.appendChild(thumbOf(S.photos[i], 320, 240)); b.appendChild(el('span', 'pb-rev__n'));
      b.addEventListener('click', function () { var at = S.picks.indexOf(i); if (at >= 0) { S.picks.splice(at, 1); } else if (S.picks.length < need) { S.picks.push(i); } else { toast('Maksimal ' + need + ' foto. Ketuk foto terpilih untuk melepasnya.'); } paint(); });
      grid.appendChild(b); cards.push(b);
    })(i); }
    wrap.appendChild(grid); els.body.appendChild(wrap);
    var next = btn('Lanjut ke editor', 'pb-btn--primary', function () { initAssign(S.picks.slice()); go('editor'); });
    els.foot.appendChild(btn('← Review', 'pb-btn--ghost', function () { go('review'); })); els.foot.appendChild(next);
    function paint() {
      lead.innerHTML = 'Pilih <b>' + need + ' foto favorit</b> untuk frame ini (' + S.picks.length + '/' + need + '). Urutan ketuk = urutan slot.';
      cards.forEach(function (b, i) { var at = S.picks.indexOf(i); b.classList.toggle('is-sel', at >= 0); b.setAttribute('aria-pressed', at >= 0 ? 'true' : 'false'); b.querySelector('.pb-rev__n').textContent = at >= 0 ? at + 1 : ''; });
      next.disabled = S.picks.length !== need;
    }
    if (S.picks.length > need) { S.picks = S.picks.slice(0, need); }
    paint();
  }

  /* ---------------------------------------------------------------- composition (Canvas, dipakai preview & export) */
  function geom(slot) {
    var q = slot.quad, d = function (a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    var w = (d(q[0], q[1]) + d(q[3], q[2])) / 2, h = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
    var cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    var ang = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]);
    var xs = q.map(function (p) { return p[0]; }), ys = q.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys);
    return { cx: cx, cy: cy, w: w, h: h, ang: ang, bbox: { x: x0, y: y0, w: Math.max.apply(0, xs) - x0, h: Math.max.apply(0, ys) - y0 } };
  }
  function quadPath(ctx, quad, grow) {
    var g = geom({ quad: quad }); ctx.save(); ctx.translate(g.cx, g.cy); ctx.rotate(g.ang); ctx.beginPath(); ctx.rect(-g.w / 2 - grow, -g.h / 2 - grow, g.w + grow * 2, g.h + grow * 2); ctx.restore();
  }
  function pathSlot(ctx, g, grow) {   // path dalam koordinat frame
    var c = Math.cos(g.ang), s = Math.sin(g.ang), hw = g.w / 2 + grow, hh = g.h / 2 + grow;
    [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(function (p, i) { var x = g.cx + p[0] * c - p[1] * s, y = g.cy + p[0] * s + p[1] * c; if (i) { ctx.lineTo(x, y); } else { ctx.beginPath(); ctx.moveTo(x, y); } });
    ctx.closePath();
  }
  function tfOf(pi) { return S.tf[pi] || (S.tf[pi] = { z: 1, ox: 0, oy: 0 }); }
  function overflowOf(src, w, h, z) { var s = Math.max(w / src.width, h / src.height) * z; return { x: (src.width * s - w) / 2, y: (src.height * s - h) / 2 }; }
  function drawCoverC(ctx, src, w, h, tf) {
    tf = tf || { z: 1, ox: 0, oy: 0 };
    var s = Math.max(w / src.width, h / src.height) * tf.z, dw = src.width * s, dh = src.height * s;
    ctx.drawImage(src, -dw / 2 + clamp(tf.ox, -1, 1) * (dw - w) / 2, -dh / 2 + clamp(tf.oy, -1, 1) * (dh - h) / 2, dw, dh);
  }

  var stk = {}, stkRedraw = null, mctx = mkCanvas(2, 2).getContext('2d');
  function stickerImg(key) {
    var s = stk[key];
    if (s) { return s.ok ? s.img : null; }
    var def = (window.PB_STICKERS || []).filter(function (d) { return d.id === key; })[0]; if (!def) { return null; }
    var img = new Image(); stk[key] = { img: img, ok: false };
    img.onload = function () { stk[key].ok = true; if (stkRedraw) { stkRedraw(); } };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(def.svg);
    return null;
  }
  function itemBox(it, rect) {
    var base = it.s * rect.w;
    if (it.kind !== 'text') { return { w: base, h: base }; }
    mctx.font = 'italic 600 ' + base + 'px ' + SERIF;
    var ls = (it.text || ' ').split('\n'), w = 0; ls.forEach(function (l) { w = Math.max(w, mctx.measureText(l).width); });
    return { w: w + base * 0.4, h: ls.length * base * 1.15 + base * 0.2 };
  }
  function drawItem(ctx, it, rect) {
    var cx = rect.x + it.x * rect.w, cy = rect.y + it.y * rect.h, b = itemBox(it, rect);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(it.r || 0);
    if (it.kind === 'text') {
      var fs = it.s * rect.w, ls = (it.text || '').split('\n');
      ctx.font = 'italic 600 ' + fs + 'px ' + SERIF; ctx.fillStyle = it.c || '#7a2e3b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255,250,240,.55)'; ctx.shadowBlur = fs * 0.12;
      ls.forEach(function (l, i) { ctx.fillText(l, 0, (i - (ls.length - 1) / 2) * fs * 1.15); });
    } else {
      var img = stickerImg(it.key); if (img) { ctx.shadowColor = 'rgba(31,42,68,.28)'; ctx.shadowBlur = b.w * 0.05; ctx.shadowOffsetY = b.w * 0.02; ctx.drawImage(img, -b.w / 2, -b.h / 2, b.w, b.h); }
    }
    ctx.restore();
  }

  function tbEdited(def, b) { return b.text !== def.default || b.dx || b.dy || b.size !== 1 || b.align !== def.align; }
  function tbLayout(def, b) {
    var fs = def.size * b.size, lh = def.lineH * b.size, ls = b.text.split('\n'), n = ls.length;
    var top = def.cy - def.lineH / 2 + b.dy;  // baris pertama sejajar teks asli; baris berikut ke bawah
    mctx.font = (def.bold ? 'bold ' : '') + fs + 'px ' + MONO; var w = 0; ls.forEach(function (l) { w = Math.max(w, mctx.measureText(l).width); });
    var aw = Math.max(def.areaW, w), ax = def.areaX + b.dx;
    if (b.align === 'center') { ax = def.areaX + def.areaW / 2 - aw / 2 + b.dx; } else if (b.align === 'right') { ax = def.areaX + def.areaW - aw + b.dx; }
    return { fs: fs, lh: lh, ls: ls, top: top, x: ax, w: aw, h: n * lh, areaX: def.areaX + b.dx };
  }
  function drawTextBlocks(ctx, F) {
    (F.textBlocks || []).forEach(function (def) {
      var b = S.texts[def.id]; if (!b || !tbEdited(def, b)) { return; }   // tidak diedit → PNG apa adanya
      var c = def.cover; ctx.fillStyle = 'rgb(' + F.bg.join(',') + ')'; ctx.fillRect(c[0], c[1], c[2] - c[0], c[3] - c[1]);
      var L = tbLayout(def, b);
      ctx.font = (def.bold ? 'bold ' : '') + L.fs + 'px ' + MONO; ctx.fillStyle = '#141414'; ctx.textBaseline = 'middle';
      L.ls.forEach(function (l, i) {
        var y = L.top + L.lh / 2 + i * L.lh, x = b.align === 'left' ? L.x : b.align === 'right' ? L.x + L.w : L.x + L.w / 2;
        ctx.textAlign = b.align; ctx.fillText(l, x, y);
      });
    });
  }

  /* opts.ui = true → ring seleksi (hanya editor, tidak pernah di export) */
  function drawFrameComp(ctx, F, ov, opts) {
    opts = opts || {};
    ctx.fillStyle = F.bg ? 'rgb(' + F.bg.join(',') + ')' : '#f6efe3'; ctx.fillRect(0, 0, F.width, F.height);
    F.slots.forEach(function (slot, si) {
      var pi = S.assign[si], ph = pi != null ? S.photos[pi] : null, g = geom(slot);
      ctx.save(); pathSlot(ctx, g, BLEED); ctx.clip();
      if (ph) { ctx.save(); ctx.translate(g.cx, g.cy); ctx.rotate(g.ang); drawCoverC(ctx, ph, g.w + BLEED * 2, g.h + BLEED * 2, S.tf[pi]); ctx.restore(); }
      else { ctx.fillStyle = '#d8c7a8'; ctx.fillRect(g.bbox.x, g.bbox.y, g.bbox.w, g.bbox.h); }
      S.items.forEach(function (it) { if (it.scope === pi && pi != null) { drawItem(ctx, it, g.bbox); } });
      ctx.restore();
    });
    if (ov) { ctx.drawImage(ov, 0, 0, F.width, F.height); }     // overlay DI ATAS foto
    drawTextBlocks(ctx, F);
    var all = { x: 0, y: 0, w: F.width, h: F.height };
    S.items.forEach(function (it) { if (it.scope === 'global') { drawItem(ctx, it, all); } });
    if (opts.ui && S.sel) {
      ctx.save(); ctx.lineWidth = Math.max(3, F.width / 220); ctx.strokeStyle = '#d98c97'; ctx.setLineDash([F.width / 60, F.width / 90]);
      if (S.sel.type === 'slot' && F.slots[S.sel.i]) { pathSlot(ctx, geom(F.slots[S.sel.i]), 0); ctx.stroke(); }
      if (S.sel.type === 'tb') { var def = (F.textBlocks || []).filter(function (d) { return d.id === S.sel.id; })[0]; if (def) { var L = tbLayout(def, S.texts[def.id]); ctx.strokeRect(L.x - 6, L.top - 3, L.w + 12, L.h + 6); } }
      ctx.restore();
    }
  }

  function footerText(ctx, W, y, col) {
    var d = new Date(), t = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    ctx.fillStyle = col || '#7a2e3b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(W * 0.034) + 'px ' + MONO; ctx.fillText('LIVE PHOTOBOOTH', W / 2, y);
    ctx.fillStyle = '#6b6a7a'; ctx.font = Math.round(W * 0.026) + 'px ' + MONO; ctx.fillText(t, W / 2, y + Math.round(W * 0.05));
  }
  function drawCell(ctx, pi, r) {
    ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); drawCoverC(ctx, S.photos[pi], r.w, r.h, S.tf[pi]); ctx.restore();
    S.items.forEach(function (it) { if (it.scope === pi) { drawItem(ctx, it, r); } });
    ctx.restore(); ctx.strokeStyle = '#7a2e3b'; ctx.lineWidth = 2; ctx.strokeRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1);
  }
  var OUT = {
    strip: { w: 680, h: 2940 }, grid: { w: 1240, h: 1466 }
  };
  function drawStrip(ctx) {
    var o = OUT.strip; ctx.fillStyle = '#f6efe3'; ctx.fillRect(0, 0, o.w, o.h);
    ctx.strokeStyle = '#e3d5bd'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, o.w - 20, o.h - 20);
    for (var i = 0; i < N; i++) { drawCell(ctx, i, { x: 40, y: 40 + i * (450 + 18), w: 600, h: 450 }); }
    footerText(ctx, o.w, 40 + 6 * 450 + 5 * 18 + 48);
  }
  function drawGrid(ctx) {
    var o = OUT.grid; ctx.fillStyle = '#f6efe3'; ctx.fillRect(0, 0, o.w, o.h);
    ctx.strokeStyle = '#e3d5bd'; ctx.lineWidth = 6; ctx.strokeRect(12, 12, o.w - 24, o.h - 24);
    for (var i = 0; i < N; i++) { drawCell(ctx, i, { x: 48 + (i % 2) * (560 + 24), y: 48 + Math.floor(i / 2) * (420 + 24), w: 560, h: 420 }); }
    footerText(ctx, o.w, 48 + 3 * 420 + 2 * 24 + 42);
  }
  function renderOutput(kind, scale) {
    var F = S.frame, w, h, draw;
    if (kind === 'frame') { w = F.width; h = F.height; } else { w = OUT[kind].w; h = OUT[kind].h; }
    var c = mkCanvas(w * scale, h * scale), x = c.getContext('2d'); x.scale(scale, scale);
    if (kind === 'frame') { drawFrameComp(x, F, S.ov, {}); } else if (kind === 'strip') { drawStrip(x); } else { drawGrid(x); }
    return c;
  }

  /* ---------------------------------------------------------------- history (undo / redo) */
  function snap() { return JSON.stringify({ assign: S.assign, tf: S.tf, items: S.items, texts: S.texts }); }
  function restore(s) {
    var o = JSON.parse(s); S.assign = o.assign; S.tf = o.tf; S.items = o.items; S.texts = o.texts;
    if (S.sel && S.sel.type === 'item' && !findItem(S.sel.id)) { S.sel = null; }
  }
  function commit() {
    var s = snap(); if (S.hist[S.hi] === s) { return; }
    S.hist = S.hist.slice(0, S.hi + 1); S.hist.push(s); if (S.hist.length > 60) { S.hist.shift(); }
    S.hi = S.hist.length - 1; syncBar();
  }
  function undo() { if (S.hi > 0) { S.hi--; restore(S.hist[S.hi]); afterHist('undo'); } }
  function redo() { if (S.hi < S.hist.length - 1) { S.hi++; restore(S.hist[S.hi]); afterHist('redo'); } }
  function afterHist(which) {
    scheduleDraw(); syncPanel(); syncBar();
    var b = which && els.bar && els.bar.querySelector('[data-a=' + which + ']'); if (b && !RM) { b.classList.remove('is-tap'); void b.offsetWidth; b.classList.add('is-tap'); }
  }
  function findItem(id) { for (var i = 0; i < S.items.length; i++) { if (S.items[i].id === id) { return S.items[i]; } } return null; }

  /* ---------------------------------------------------------------- step: editor */
  var E = {};
  function scheduleDraw() { if (E.raf) { return; } E.raf = requestAnimationFrame(function () { E.raf = 0; drawEd(); }); }

  function drawEd() {
    if (!E.canvas || S.step !== 'editor') { return; }
    var x = E.ctx; x.setTransform(E.sc, 0, 0, E.sc, 0, 0); x.clearRect(0, 0, S.frame.width, S.frame.height);
    drawFrameComp(x, S.frame, S.ov, { ui: true }); updateHandles();
  }

  function itemRect(it) {
    if (it.scope === 'global') { return { x: 0, y: 0, w: S.frame.width, h: S.frame.height }; }
    var si = S.assign.indexOf(it.scope); return si < 0 ? null : geom(S.frame.slots[si]).bbox;
  }

  function stepEditor() {
    els.body.innerHTML = '<p class="pb-lead">Memuat frame…</p>';
    var F = S.frame;
    loadImg(F.overlay).then(function (ov) { S.ov = ov; if (S.step === 'editor') { buildEditor(); } }, function () { els.body.innerHTML = '<p class="pb-lead">Frame gagal dimuat. Periksa koneksi lalu coba lagi.</p>'; els.foot.appendChild(btn('← Review', 'pb-btn--ghost', function () { go('review'); })); });
  }

  function buildEditor() {
    var F = S.frame; els.body.innerHTML = ''; els.foot.innerHTML = '';
    var wrap = el('div', 'pb-ed');
    var bar = el('div', 'pb-edbar'); els.bar = bar;
    bar.innerHTML = '<button type="button" class="pb-btn pb-btn--mini" data-a="undo" aria-label="Urungkan">↶ Urungkan</button><button type="button" class="pb-btn pb-btn--mini" data-a="redo" aria-label="Ulangi">↷ Ulangi</button><button type="button" class="pb-btn pb-btn--mini pb-btn--danger" data-a="del" aria-label="Hapus stiker atau teks terpilih">Hapus</button>';
    bar.addEventListener('click', function (e) { var a = e.target.closest('button'); if (!a) { return; } var k = a.dataset.a; if (k === 'undo') { undo(); } else if (k === 'redo') { redo(); } else if (k === 'del') { deleteSel(); } });
    wrap.appendChild(bar);
    var stage = el('div', 'pb-edstage'), w = el('div', 'pb-edwrap'); w.style.setProperty('--ar', F.width / F.height);
    var sc = Math.min(1, 1100 / Math.max(F.width, F.height)), cv = mkCanvas(F.width * sc, F.height * sc); cv.className = 'pb-edcanvas'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Pratinjau komposisi ' + F.label);
    var ix = el('div', 'pb-ix'); ix.tabIndex = 0; ix.setAttribute('role', 'application'); ix.setAttribute('aria-label', 'Area edit. Geser untuk memindahkan foto atau stiker, cubit atau scroll untuk zoom, panah untuk menggeser.');
    var hb = el('div', 'pb-hbox'); hb.hidden = true; hb.innerHTML = '<span class="pb-h pb-h--rot" data-h="rot" title="Putar"></span><span class="pb-h pb-h--res" data-h="res" title="Ubah ukuran"></span><span class="pb-h pb-h--del" data-h="del" title="Hapus">×</span>';
    w.appendChild(cv); w.appendChild(ix); w.appendChild(hb); stage.appendChild(w); wrap.appendChild(stage);
    var tabs = el('div', 'pb-tabs'); tabs.setAttribute('role', 'tablist'); els.tabs = tabs; wrap.appendChild(tabs);
    var panel = el('div', 'pb-tabpanel'); panel.setAttribute('role', 'tabpanel'); els.tabpanel = panel; wrap.appendChild(panel);
    els.body.appendChild(wrap);
    E = { canvas: cv, ctx: cv.getContext('2d'), sc: sc, ix: ix, hb: hb, wrap: w, raf: 0 };
    stkRedraw = scheduleDraw;
    bindEditor(); renderTabs(); syncPanel(); syncBar(); drawEd();
    els.foot.appendChild(btn('← Review', 'pb-btn--ghost', function () { go('review'); }));
    els.foot.appendChild(btn('Lihat hasil akhir', 'pb-btn--primary', function () { go('final'); }));
  }

  function syncBar() {
    if (!els.bar) { return; }
    els.bar.querySelector('[data-a=undo]').disabled = S.hi <= 0;
    els.bar.querySelector('[data-a=redo]').disabled = S.hi >= S.hist.length - 1;
    els.bar.querySelector('[data-a=del]').disabled = !(S.sel && S.sel.type === 'item');
  }

  /* ----- hit testing (koordinat frame) ----- */
  function hitItem(it, p) {
    var r = itemRect(it); if (!r) { return false; }
    var b = itemBox(it, r), cx = r.x + it.x * r.w, cy = r.y + it.y * r.h, c = Math.cos(-(it.r || 0)), s = Math.sin(-(it.r || 0));
    var dx = p.x - cx, dy = p.y - cy, lx = dx * c - dy * s, ly = dx * s + dy * c, pad = 6;
    return Math.abs(lx) <= b.w / 2 + pad && Math.abs(ly) <= b.h / 2 + pad;
  }
  function hit(p) {
    var i, F = S.frame;
    for (i = S.items.length - 1; i >= 0; i--) { if (S.items[i].scope === 'global' && hitItem(S.items[i], p)) { return { t: 'item', it: S.items[i] }; } }
    var tbs = F.textBlocks || [];
    for (i = 0; i < tbs.length; i++) { var def = tbs[i], L = tbLayout(def, S.texts[def.id]); if (p.x >= L.x - 8 && p.x <= L.x + L.w + 8 && p.y >= L.top - 6 && p.y <= L.top + L.h + 6) { return { t: 'tb', def: def }; } }
    for (i = S.items.length - 1; i >= 0; i--) { if (S.items[i].scope !== 'global' && hitItem(S.items[i], p)) { return { t: 'item', it: S.items[i] }; } }
    for (i = 0; i < F.slots.length; i++) {
      var g = geom(F.slots[i]), c = Math.cos(-g.ang), s = Math.sin(-g.ang), dx = p.x - g.cx, dy = p.y - g.cy, lx = dx * c - dy * s, ly = dx * s + dy * c;
      if (Math.abs(lx) <= g.w / 2 && Math.abs(ly) <= g.h / 2) { return { t: 'slot', i: i }; }
    }
    return null;
  }

  function selSlotIndex() { if (S.sel && S.sel.type === 'slot') { return S.sel.i; } if (S.sel && S.sel.type === 'item') { var it = findItem(S.sel.id); if (it && it.scope !== 'global') { var si = S.assign.indexOf(it.scope); if (si >= 0) { return si; } } } return 0; }
  function selPhoto() { return S.assign[selSlotIndex()]; }

  function updateHandles() {
    var hb = E.hb; if (!hb) { return; }
    var it = S.sel && S.sel.type === 'item' ? findItem(S.sel.id) : null, r = it && itemRect(it);
    if (!it || !r) { hb.hidden = true; return; }
    var b = itemBox(it, r), f = E.canvas.clientWidth / S.frame.width, cx = (r.x + it.x * r.w) * f, cy = (r.y + it.y * r.h) * f;
    hb.hidden = false; hb.style.width = b.w * f + 'px'; hb.style.height = b.h * f + 'px'; hb.style.left = cx - b.w * f / 2 + 'px'; hb.style.top = cy - b.h * f / 2 + 'px'; hb.style.transform = 'rotate(' + (it.r || 0) + 'rad)';
  }

  function bindEditor() {
    var ix = E.ix, ptrs = {}, drag = null, pinch = null, cv = E.canvas;
    function pt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * S.frame.width, y: (e.clientY - r.top) / r.height * S.frame.height, cx: e.clientX, cy: e.clientY }; }

    ix.addEventListener('pointerdown', function (e) {
      if (e.button > 0) { return; }
      try { ix.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
      ptrs[e.pointerId] = pt(e); var ids = Object.keys(ptrs);
      if (ids.length === 1) {
        var p = ptrs[e.pointerId], h = hit(p); drag = null; pinch = null;
        if (!h) { S.sel = null; } else if (h.t === 'item') {
          S.sel = { type: 'item', id: h.it.id }; var r = itemRect(h.it); drag = { k: 'item', it: h.it, r: r, sx: p.x, sy: p.y, ox: h.it.x, oy: h.it.y };
        } else if (h.t === 'tb') {
          S.sel = { type: 'tb', id: h.def.id }; var b = S.texts[h.def.id]; drag = { k: 'tb', b: b, def: h.def, sx: p.x, sy: p.y, ox: b.dx, oy: b.dy, moved: false };
        } else {
          S.sel = { type: 'slot', i: h.i }; var pi = S.assign[h.i], g = geom(S.frame.slots[h.i]);
          drag = { k: 'pan', pi: pi, g: g, sx: p.x, sy: p.y, o: pi != null ? Object.assign({}, tfOf(pi)) : null };
        }
        syncPanel(); syncBar(); scheduleDraw(); ix.classList.toggle('is-grab', !!drag);
      } else if (ids.length === 2) { startPinch(); }
    });

    function startPinch() {
      var a = ptrs[Object.keys(ptrs)[0]], b = ptrs[Object.keys(ptrs)[1]]; drag = null;
      pinch = { d: Math.hypot(b.cx - a.cx, b.cy - a.cy) || 1, a: Math.atan2(b.cy - a.cy, b.cx - a.cx), o: null };
      if (S.sel && S.sel.type === 'item') { var it = findItem(S.sel.id); pinch.o = { k: 'item', it: it, s: it.s, r: it.r || 0 }; }
      else if (S.sel && S.sel.type === 'tb') { pinch.o = { k: 'tb', b: S.texts[S.sel.id], size: S.texts[S.sel.id].size }; }
      else { var pi = selPhoto(); if (pi != null) { pinch.o = { k: 'zoom', pi: pi, z: tfOf(pi).z }; } }
    }

    ix.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) { return; }
      ptrs[e.pointerId] = pt(e); var ids = Object.keys(ptrs), p = ptrs[e.pointerId];
      if (pinch && ids.length >= 2) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(b.cx - a.cx, b.cy - a.cy) || 1, ang = Math.atan2(b.cy - a.cy, b.cx - a.cx), o = pinch.o; if (!o) { return; }
        if (o.k === 'item') { o.it.s = clamp(o.s * d / pinch.d, 0.03, 1.2); o.it.r = o.r + (ang - pinch.a); }
        else if (o.k === 'tb') { o.b.size = clamp(o.size * d / pinch.d, 0.5, 3); }
        else { tfOf(o.pi).z = clamp(o.z * d / pinch.d, 1, 4); }
        scheduleDraw(); return;
      }
      if (!drag) { return; }
      var dx = p.x - drag.sx, dy = p.y - drag.sy;
      if (drag.k === 'item') { drag.it.x = clamp(drag.ox + dx / drag.r.w, 0, 1); drag.it.y = clamp(drag.oy + dy / drag.r.h, 0, 1); drag.moved = drag.moved || Math.hypot(dx, dy) > 3; }
      else if (drag.k === 'tb') { drag.b.dx = drag.ox + dx; drag.b.dy = drag.oy + dy; drag.moved = drag.moved || Math.hypot(dx, dy) > 4; }
      else if (drag.k === 'pan' && drag.pi != null) {
        var ph = S.photos[drag.pi], ov = overflowOf(ph, drag.g.w + BLEED * 2, drag.g.h + BLEED * 2, drag.o.z), tf = tfOf(drag.pi);
        if (ov.x > 0.5) { tf.ox = clamp(drag.o.ox + dx / ov.x, -1, 1); } if (ov.y > 0.5) { tf.oy = clamp(drag.o.oy + dy / ov.y, -1, 1); }
        drag.moved = drag.moved || Math.hypot(dx, dy) > 2;
      }
      scheduleDraw();
    });

    function end(e) {
      if (!ptrs[e.pointerId]) { return; }
      delete ptrs[e.pointerId]; var left = Object.keys(ptrs).length;
      if (pinch && left < 2) { pinch = null; commit(); syncPanel(); }
      if (left === 0) {
        if (drag) {
          if (drag.k === 'tb' && !drag.moved) { S.tab = 'teksframe'; renderTabs(); syncPanel(); var ta = els.tabpanel.querySelector('[data-tb="' + drag.def.id + '"] textarea'); if (ta) { ta.focus(); } }
          else if (drag.moved) { commit(); syncPanel(); }
        }
        drag = null; ix.classList.remove('is-grab'); scheduleDraw();
      }
    }
    ix.addEventListener('pointerup', end); ix.addEventListener('pointercancel', end);

    ix.addEventListener('wheel', function (e) {
      var k = Math.exp(-e.deltaY * 0.0015), did = false;
      if (S.sel && S.sel.type === 'item') { var it = findItem(S.sel.id); it.s = clamp(it.s * k, 0.03, 1.2); did = true; }
      else if (S.sel && S.sel.type === 'tb') { var b = S.texts[S.sel.id]; b.size = clamp(b.size * k, 0.5, 3); did = true; }
      else { var pi = selPhoto(); if (pi != null) { var tf = tfOf(pi); tf.z = clamp(tf.z * k, 1, 4); did = true; } }
      if (did) { e.preventDefault(); scheduleDraw(); clearTimeout(E.wt); E.wt = setTimeout(function () { commit(); syncPanel(); }, 350); }
    }, { passive: false });

    ix.addEventListener('keydown', function (e) {
      var st = 0.04, ch = false;
      var pi = selPhoto(), it = S.sel && S.sel.type === 'item' ? findItem(S.sel.id) : null;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) >= 0) {
        var dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (it) { it.x = clamp(it.x + dx * 0.01, 0, 1); it.y = clamp(it.y + dy * 0.01, 0, 1); ch = true; }
        else if (pi != null) { var tf = tfOf(pi); tf.ox = clamp(tf.ox - dx * st * 2.5, -1, 1); tf.oy = clamp(tf.oy - dy * st * 2.5, -1, 1); ch = true; }
      } else if (e.key === '+' || e.key === '=' || e.key === '-') {
        var m = e.key === '-' ? 0.92 : 1.08; if (it) { it.s = clamp(it.s * m, 0.03, 1.2); ch = true; } else if (pi != null) { tfOf(pi).z = clamp(tfOf(pi).z * m, 1, 4); ch = true; }
      }
      if (ch) { e.preventDefault(); scheduleDraw(); clearTimeout(E.wt); E.wt = setTimeout(function () { commit(); syncPanel(); }, 350); }
    });

    /* handle (rotate / resize / delete) pada item terpilih */
    E.hb.addEventListener('pointerdown', function (e) {
      var h = e.target.closest('[data-h]'); if (!h) { return; }
      e.preventDefault(); e.stopPropagation();
      var it = S.sel && S.sel.type === 'item' ? findItem(S.sel.id) : null; if (!it) { return; }
      if (h.dataset.h === 'del') { deleteSel(); return; }
      var r = itemRect(it), f = cv.getBoundingClientRect(), scale = f.width / S.frame.width;
      var ccx = f.left + (r.x + it.x * r.w) * scale, ccy = f.top + (r.y + it.y * r.h) * scale, kind = h.dataset.h;
      var d0 = Math.hypot(e.clientX - ccx, e.clientY - ccy) || 1, s0 = it.s, moved = false;
      h.setPointerCapture(e.pointerId);
      function mv(ev) {
        moved = true;
        if (kind === 'rot') { it.r = Math.atan2(ev.clientY - ccy, ev.clientX - ccx) + Math.PI / 2; }
        else { it.s = clamp(s0 * Math.hypot(ev.clientX - ccx, ev.clientY - ccy) / d0, 0.03, 1.2); }
        scheduleDraw();
      }
      function up() { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); if (moved) { commit(); } }
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  }

  function deleteSel() {
    if (!S.sel || S.sel.type !== 'item') { return; }
    S.items = S.items.filter(function (i) { return i.id !== S.sel.id; }); S.sel = { type: 'slot', i: selSlotIndex() };
    commit(); scheduleDraw(); syncPanel(); syncBar();
  }

  /* ----- panel tabs ----- */
  function renderTabs() {
    var list = [['foto', 'Foto'], ['stiker', 'Stiker'], ['teks', 'Teks']];
    if ((S.frame.textBlocks || []).length) { list.push(['teksframe', 'Teks frame']); }
    els.tabs.innerHTML = '';
    list.forEach(function (t) {
      var b = el('button', 'pb-tab' + (S.tab === t[0] ? ' is-sel' : ''), t[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', S.tab === t[0] ? 'true' : 'false');
      b.addEventListener('click', function () { S.tab = t[0]; renderTabs(); syncPanel(); }); els.tabs.appendChild(b);
    });
  }

  function slider(label, min, max, val, fmt, oninput, onchange) {
    var l = el('label', 'pb-slider'); l.innerHTML = '<span>' + label + '</span><input type="range" min="' + min + '" max="' + max + '" step="1" value="' + val + '"><output>' + fmt(val) + '</output>';
    var i = l.querySelector('input'), o = l.querySelector('output');
    i.addEventListener('input', function () { o.textContent = fmt(+i.value); oninput(+i.value); }); i.addEventListener('change', function () { onchange(+i.value); });
    return l;
  }

  var colors = ['#7a2e3b', '#1f2a44', '#fffaf0', '#d98c97', '#c9a46a'];
  var scopeG = true;

  function syncPanel() {
    if (!els.tabpanel) { return; }
    var p = els.tabpanel; p.innerHTML = ''; p.className = 'pb-tabpanel pb-tp--' + S.tab;
    if (S.tab === 'foto') { panelPhoto(p); } else if (S.tab === 'stiker') { panelSticker(p); } else if (S.tab === 'teks') { panelText(p); } else { panelTB(p); }
    syncBar();
  }

  function panelPhoto(p) {
    var si = selSlotIndex(), pi = S.assign[si], n = S.frame.slots.length;
    p.appendChild(el('p', 'pb-hint', n < N ? 'Ketuk slot di frame, lalu ketuk foto di bawah untuk menggantinya.' : 'Ketuk slot di frame untuk memilihnya; geser foto untuk memosisikan.'));
    var tray = el('div', 'pb-tray'); tray.setAttribute('aria-label', 'Foto sesi');
    for (var i = 0; i < N; i++) { (function (i) {
      var b = el('button', 'pb-tray__i' + (S.assign[si] === i ? ' is-sel' : '')); b.type = 'button'; b.appendChild(thumbOf(S.photos[i], 96, 72));
      var used = S.assign.indexOf(i); if (used >= 0) { b.appendChild(el('span', 'pb-tray__b', 'Slot ' + (used + 1))); }
      b.setAttribute('aria-label', 'Foto ' + (i + 1) + (used >= 0 ? ', dipakai di slot ' + (used + 1) : ''));
      b.addEventListener('click', function () { var old = S.assign[si], j = S.assign.indexOf(i); if (j >= 0 && j !== si) { S.assign[j] = old; } S.assign[si] = i; S.sel = { type: 'slot', i: si }; commit(); scheduleDraw(); syncPanel(); });
      tray.appendChild(b);
    })(i); }
    p.appendChild(tray);
    if (pi != null) {
      var tf = tfOf(pi);
      p.appendChild(slider('Zoom', 100, 400, Math.round(tf.z * 100), function (v) { return v + '%'; }, function (v) { tf.z = v / 100; scheduleDraw(); }, function () { commit(); }));
      var row = el('div', 'pb-row'); row.appendChild(btn('Reset posisi', 'pb-btn--mini', function () { S.tf[pi] = { z: 1, ox: 0, oy: 0 }; commit(); scheduleDraw(); syncPanel(); })); p.appendChild(row);
    }
  }

  function scopeSeg(p) {
    var seg = el('div', 'pb-seg pb-seg--wide'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Tempatkan pada');
    [[true, 'Seluruh frame'], [false, 'Foto di slot terpilih']].forEach(function (o) {
      var b = el('button', 'pb-seg__b' + (scopeG === o[0] ? ' is-sel' : ''), o[1]); b.type = 'button'; b.setAttribute('aria-pressed', scopeG === o[0] ? 'true' : 'false');
      b.addEventListener('click', function () { scopeG = o[0]; syncPanel(); }); seg.appendChild(b);
    });
    p.appendChild(seg);
  }
  function addItem(o) {
    var pi = selPhoto(), scope = scopeG ? 'global' : pi;
    if (scope == null) { toast('Pilih slot yang berisi foto dulu.'); return; }
    var it = Object.assign({ id: uid(), scope: scope, x: 0.5, y: 0.5, r: 0, c: '#7a2e3b' }, o);
    it.s = o.kind === 'text' ? (scopeG ? 0.07 : 0.12) : (scopeG ? 0.2 : 0.32);
    S.items.push(it); S.sel = { type: 'item', id: it.id }; commit(); scheduleDraw(); syncPanel();
  }

  function panelSticker(p) {
    scopeSeg(p);
    var grid = el('div', 'pb-stgrid'); p.appendChild(grid);
    function fill() {
      grid.innerHTML = '';
      (window.PB_STICKERS || []).forEach(function (d) {
        var b = el('button', 'pb-st'); b.type = 'button'; b.setAttribute('aria-label', 'Tambah stiker ' + d.label);
        var im = new Image(); im.alt = ''; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.svg); b.appendChild(im);
        b.addEventListener('click', function () { addItem({ kind: 'sticker', key: d.id }); }); grid.appendChild(b);
      });
    }
    if (window.PB_STICKERS) { fill(); }
    else {   // lazy-load: hanya saat tab Stiker dibuka pertama kali
      grid.innerHTML = '<p class="pb-hint">Memuat stiker…</p>';
      var s = document.createElement('script'); s.src = 'js/photobooth-stickers.js'; s.onload = function () { if (S && S.tab === 'stiker') { fill(); } }; s.onerror = function () { grid.innerHTML = '<p class="pb-hint">Stiker gagal dimuat.</p>'; };
      document.head.appendChild(s);
    }
    var it = S.sel && S.sel.type === 'item' ? findItem(S.sel.id) : null;
    if (it && it.kind === 'sticker') { p.appendChild(el('p', 'pb-hint', 'Stiker terpilih: geser untuk memindah, cubit atau tarik sudut untuk ukuran, putar dengan titik atas.')); }
  }

  function panelText(p) {
    scopeSeg(p);
    var add = el('div', 'pb-addtext'); add.innerHTML = '<input class="pb-input" type="text" maxlength="40" placeholder="Tulis teks…" aria-label="Teks baru"><button type="button" class="pb-btn pb-btn--primary pb-btn--mini">Tambah</button>';
    var inp = add.querySelector('input'); function doAdd() { var v = inp.value.trim(); if (!v) { inp.focus(); return; } addItem({ kind: 'text', text: v }); inp.value = ''; }
    add.querySelector('button').addEventListener('click', doAdd); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } });
    p.appendChild(add);
    var it = S.sel && S.sel.type === 'item' ? findItem(S.sel.id) : null;
    if (it && it.kind === 'text') {
      var ed = el('div', 'pb-edtext'); ed.appendChild(el('label', 'pb-label', 'Teks terpilih'));
      var ta = el('textarea', 'pb-input'); ta.rows = 2; ta.maxLength = 80; ta.value = it.text; ta.setAttribute('aria-label', 'Isi teks terpilih');
      ta.addEventListener('input', function () { it.text = ta.value; scheduleDraw(); }); ta.addEventListener('change', commit); ed.appendChild(ta);
      var cs = el('div', 'pb-colors'); cs.setAttribute('role', 'group'); cs.setAttribute('aria-label', 'Warna teks');
      colors.forEach(function (c) { var b = el('button', 'pb-color' + (it.c === c ? ' is-sel' : '')); b.type = 'button'; b.style.background = c; b.setAttribute('aria-label', 'Warna ' + c); b.addEventListener('click', function () { it.c = c; commit(); scheduleDraw(); syncPanel(); }); cs.appendChild(b); });
      ed.appendChild(cs); p.appendChild(ed);
    } else { p.appendChild(el('p', 'pb-hint', 'Teks tampil di atas frame (atau di foto). Ketuk teks di frame untuk memilih dan menggesernya.')); }
  }

  function panelTB(p) {
    p.appendChild(el('p', 'pb-hint', 'Tulisan pada frame ini bisa diganti. Ketuk teks di frame atau ubah di sini. Jika tidak diubah, tulisan asli tetap dipakai.'));
    (S.frame.textBlocks || []).forEach(function (def) {
      var b = S.texts[def.id], box = el('div', 'pb-tb' + (S.sel && S.sel.type === 'tb' && S.sel.id === def.id ? ' is-sel' : '')); box.dataset.tb = def.id;
      box.appendChild(el('label', 'pb-label', def.label));
      var ta = el('textarea', 'pb-input pb-input--mono'); ta.rows = def.default.split('\n').length > 1 ? 3 : 1; ta.maxLength = 120; ta.value = b.text; ta.setAttribute('aria-label', def.label);
      ta.addEventListener('focus', function () { S.sel = { type: 'tb', id: def.id }; scheduleDraw(); });
      ta.addEventListener('input', function () { b.text = ta.value; scheduleDraw(); }); ta.addEventListener('change', commit);
      box.appendChild(ta);
      box.appendChild(slider('Ukuran', 50, 220, Math.round(b.size * 100), function (v) { return v + '%'; }, function (v) { b.size = v / 100; scheduleDraw(); }, commit));
      var al = el('div', 'pb-seg'); al.setAttribute('role', 'group'); al.setAttribute('aria-label', 'Alignment ' + def.label);
      [['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']].forEach(function (a) { var x = el('button', 'pb-seg__b' + (b.align === a[0] ? ' is-sel' : ''), a[1]); x.type = 'button'; x.setAttribute('aria-pressed', b.align === a[0] ? 'true' : 'false'); x.addEventListener('click', function () { b.align = a[0]; commit(); scheduleDraw(); Array.prototype.forEach.call(al.children, function (n, j) { var on = ['left', 'center', 'right'][j] === a[0]; n.classList.toggle('is-sel', on); n.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }); al.appendChild(x); });
      box.appendChild(al);
      var rs = btn('Kembalikan teks asli', 'pb-btn--mini pb-btn--ghost', function () { S.texts[def.id] = { text: def.default, dx: 0, dy: 0, size: 1, align: def.align }; commit(); scheduleDraw(); syncPanel(); }); box.appendChild(rs);
      p.appendChild(box);
    });
  }

  /* ---------------------------------------------------------------- step: final + download */
  var OUTS = [['frame', 'Frame Result'], ['strip', 'Photostrip'], ['grid', 'Photo Grid']];
  var blobUrl = null;

  function stepFinal() {
    els.body.innerHTML = '<p class="pb-lead">Menyiapkan hasil…</p>';
    loadImg(S.frame.overlay).then(function (ov) { S.ov = ov; if (S.step === 'final') { buildFinal(); } }, function () { els.body.innerHTML = '<p class="pb-lead">Frame gagal dimuat.</p>'; });
  }

  function buildFinal() {
    els.body.innerHTML = ''; els.foot.innerHTML = '';
    var wrap = el('div', 'pb-final');
    var seg = el('div', 'pb-tabs'); seg.setAttribute('role', 'tablist');
    var stage = el('div', 'pb-finstage'); var holder = el('div', 'pb-finwrap'); stage.appendChild(holder);
    var info = el('p', 'pb-hint');
    function show() {
      var kind = S.outTab, dims = kind === 'frame' ? { w: S.frame.width, h: S.frame.height } : OUT[kind];
      var sc = Math.min(1, 1000 / Math.max(dims.w, dims.h)), c = renderOutput(kind, sc);
      c.className = 'pb-fincanvas'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Pratinjau ' + kind); holder.style.setProperty('--ar', dims.w / dims.h);
      holder.innerHTML = ''; holder.appendChild(c);
      info.textContent = dims.w + ' × ' + dims.h + ' px · PNG';
      Array.prototype.forEach.call(seg.children, function (b) { var on = b.dataset.k === kind; b.classList.toggle('is-sel', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      dl.textContent = 'Unduh PNG';
    }
    OUTS.forEach(function (o) { var b = el('button', 'pb-tab', o[1]); b.type = 'button'; b.dataset.k = o[0]; b.setAttribute('role', 'tab'); b.addEventListener('click', function () { S.outTab = o[0]; show(); }); seg.appendChild(b); });
    wrap.appendChild(seg); wrap.appendChild(stage); wrap.appendChild(info);
    var more = el('div', 'pb-row pb-row--center'); more.appendChild(btn('Trouble saving? Buka gambar', 'pb-link', openImage)); wrap.appendChild(more);
    els.body.appendChild(wrap);
    els.foot.classList.add('pb-foot--final');
    els.foot.appendChild(btn('← Editor', 'pb-btn--ghost', function () { go('editor'); }));
    els.foot.appendChild(btn('Sesi baru', 'pb-btn--ghost', function () {
      if (S.dirty) { askConfirm('Mulai sesi baru?', 'Fotomu belum diunduh dan akan hilang.', 'Mulai baru', newSession); } else { newSession(); }
    }));
    var dl = btn('Unduh PNG', 'pb-btn--primary pb-final-download', download); els.foot.appendChild(dl);
    els.foot.appendChild(btn('sudah? click here yaa', 'pb-btn--ghost pb-final-done', function () { reallyClose(true); }));
    show();
  }

  function newSession() { var f = S.frame; resetSession(); S.frame = f; els.confirm.hidden = true; go('frame'); }

  function outName() { return 'live-photobooth-' + S.frame.id + '-' + S.outTab + '.png'; }

  function download() {
    var c = renderOutput(S.outTab, 1), name = outName();
    c.toBlob(function (blob) {
      if (!blob) { toast('Gagal membuat gambar. Coba "Buka gambar".'); return; }
      var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 8000);
      S.dirty = false; toast('Mengunduh ' + name);
    }, 'image/png');
  }

  function openImage() {   // cadangan untuk browser yang menolak unduhan: tampilkan gambar agar bisa ditekan-lama / disimpan
    var c = renderOutput(S.outTab, 1);
    c.toBlob(function (blob) {
      if (!blob) { toast('Gagal membuat gambar.'); return; }
      if (blobUrl) { URL.revokeObjectURL(blobUrl); }
      blobUrl = URL.createObjectURL(blob);
      var v = el('div', 'pb-imgview'); v.innerHTML = '<div class="pb-imgview__box"><p class="pb-hint">Tekan lama gambar lalu pilih “Simpan”.</p><img alt="Hasil photobooth"><button type="button" class="pb-btn pb-btn--primary">Tutup</button></div>';
      v.querySelector('img').src = blobUrl; v.querySelector('button').addEventListener('click', function () { v.remove(); if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; } });
      els.panel.appendChild(v); v.querySelector('button').focus(); S.dirty = false;
    }, 'image/png');
  }

  var cfFn = null;
  function askConfirm(title, text, okLabel, fn) {
    els.confirm.querySelector('h3').textContent = title; els.confirm.querySelector('p').textContent = text;
    els.confirm.querySelector('[data-cf=leave]').textContent = okLabel; cfFn = fn; els.confirm.hidden = false; els.confirm.querySelector('[data-cf=stay]').focus();
  }

  /* ---------------------------------------------------------------- init */
  function init() {
    resetSession(); build();
    els.ctaBtn.addEventListener('click', openModal);
    els.close.addEventListener('click', closeModal);
    els.confirm.querySelector('[data-cf=stay]').addEventListener('click', function () { els.confirm.hidden = true; cfFn = null; });
    els.confirm.querySelector('[data-cf=leave]').addEventListener('click', function () { var f = cfFn; cfFn = null; els.confirm.hidden = true; (f || reallyClose)(); });
    els.confirm.querySelector('h3').textContent = 'Tinggalkan sesi ini?';
    window.addEventListener('beforeunload', function (e) { if (S && S.dirty && photoCount() > 0) { e.preventDefault(); e.returnValue = ''; return ''; } });
    window.addEventListener('pagehide', function () { stopCamera(); });
    document.addEventListener('visibilitychange', function () {   // kamera mati saat tab disembunyikan
      if (document.hidden && stream) { stopCamera(); if (els.modal.classList.contains('is-open') && S.step === 'camera') { renderStep(); } }
    });
    function onResize() { fitViewport(); placeCta(); if (S && S.step === 'editor') { scheduleDraw(); } }
    window.addEventListener('resize', onResize); window.addEventListener('orientationchange', onResize);
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', onResize); }
    var shown = false; function once() { if (!shown) { shown = true; showCta(); } }
    document.addEventListener('hope-text-complete', once);
    setTimeout(once, 16000);
    if (/[?&]pbtest/.test(location.search)) window.__pb = { state: function () { return S; }, filters: FILTERS, frames: FRAMES, renderOutput: function (k, s) { return renderOutput(k, s || 1); }, filterCtx: filterCtx };
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
