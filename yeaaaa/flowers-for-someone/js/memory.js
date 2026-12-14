/* ==========================================================================
   Create Your Memory — vintage instant photo card generator
   --------------------------------------------------------------------------
   • Shows a small call-to-action once the "Hope You Like it, Nad." text has
     finished typing (main.js dispatches `hope-text-complete`).
   • Opens a modal with a live card preview drawn on a single <canvas>.
     The preview and the downloaded PNG are the SAME canvas, so the export
     always matches what you see.
   • Everything happens in the browser. Photos are never uploaded anywhere.
   • No external libraries or fonts.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Configuration
     ------------------------------------------------------------------------ */
  var W = 1440;                      // export width  (px)
  var H = 1800;                      // export height (px) — 4:5 portrait
  var FRAME = { x: 220, y: 210, w: 1000, h: 1380, r: 16 };   // the instant-photo paper
  var PHOTO = { x: 70, y: 70, w: 860, h: 860 };              // photo window (relative to FRAME)
  var TILT = -1.4 * Math.PI / 180;   // a very slight, natural tilt
  var MAX_ZOOM = 3;
  var FILE_NAME = 'my-little-memory.png';
  var SERIF = 'Georgia, "Times New Roman", "Noto Serif", serif';

  var INK = '#1c2b4d';
  var INK_SOFT = '#3d4d72';
  var INK_MUTED = '#6d7d9f';
  var CREAM = '#f3ead8';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  var DEFAULTS = {
    name: 'Nad',
    message: 'Some little moments are too lovely to forget.'
  };

  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  var state = {
    source: null,   // offscreen canvas holding the (downscaled, upright) photo
    zoom: 1,        // 1 = "cover" fit, up to MAX_ZOOM
    ox: 0,          // pan offset in photo-window pixels
    oy: 0,
    name: DEFAULTS.name,
    message: DEFAULTS.message,
    date: todayISO()
  };

  var els = {};
  var ctx;
  var baseLayer;       // cached background + paper (never changes)
  var grainPhoto;      // cached film-grain pattern tile
  var grainPaper;      // cached paper-fibre pattern tile
  var rafId = 0;
  var lastFocus = null;
  var toastTimer = 0;
  var downloadUrl = '';

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */
  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function formatDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) { return ''; }
    var month = MONTHS[parseInt(m[2], 10) - 1];
    if (!month) { return ''; }
    return parseInt(m[3], 10) + ' ' + month + ' ' + m[1];
  }

  function cleanText(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // Small seeded random generator so the textures look identical every time.
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function el(tag, className, html) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (html) { node.innerHTML = html; }
    return node;
  }

  /* ------------------------------------------------------------------------
     Canvas drawing helpers
     ------------------------------------------------------------------------ */
  function roundRectPath(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  // A concave four-point sparkle, echoing the ✦ on the page.
  function sparklePath(g, x, y, r) {
    g.beginPath();
    g.moveTo(x, y - r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.quadraticCurveTo(x, y, x, y + r);
    g.quadraticCurveTo(x, y, x - r, y);
    g.quadraticCurveTo(x, y, x, y - r);
    g.closePath();
  }

  // Letter-spaced text (ctx.letterSpacing is not supported everywhere).
  function drawSpaced(g, text, cx, y, spacing) {
    var chars = text.split('');
    var widths = chars.map(function (c) { return g.measureText(c).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + spacing * (chars.length - 1);
    var x = cx - total / 2;
    var prevAlign = g.textAlign;
    g.textAlign = 'left';
    chars.forEach(function (c, i) {
      g.fillText(c, x, y);
      x += widths[i] + spacing;
    });
    g.textAlign = prevAlign;
  }

  function makeNoiseTile(size, rgb, maxAlpha, seed) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var img = g.createImageData(size, size);
    var rand = rng(seed);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = rand();
      img.data[i] = rgb[0] + (v > 0.5 ? 18 : -18);
      img.data[i + 1] = rgb[1] + (v > 0.5 ? 18 : -18);
      img.data[i + 2] = rgb[2] + (v > 0.5 ? 18 : -18);
      img.data[i + 3] = Math.floor(rand() * maxAlpha);
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Break text into lines no wider than maxW (assumes ctx.font is already set).
  function wrapText(g, text, maxW) {
    var words = text.split(' ');
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      // Hard-break words that are wider than a whole line.
      while (g.measureText(word).width > maxW) {
        var cut = word.length - 1;
        while (cut > 1 && g.measureText(word.slice(0, cut)).width > maxW) { cut--; }
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      var test = line ? line + ' ' + word : word;
      if (g.measureText(test).width <= maxW) {
        line = test;
      } else {
        if (line) { lines.push(line); }
        line = word;
      }
    });
    if (line) { lines.push(line); }
    return lines;
  }

  function ellipsize(g, text, maxW) {
    var t = text;
    while (t.length > 1 && g.measureText(t + '…').width > maxW) { t = t.slice(0, -1); }
    return t.replace(/\s+$/, '') + '…';
  }

  /* ------------------------------------------------------------------------
     Static layer: midnight-blue background + cream instant-photo paper.
     Drawn once, then re-used for every redraw (keeps dragging smooth).
     ------------------------------------------------------------------------ */
  function buildBaseLayer() {
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');

    // Background — deep midnight blue fading to muted vintage blue in the centre.
    var bg = g.createRadialGradient(W / 2, H * 0.46, 120, W / 2, H * 0.5, H * 0.82);
    bg.addColorStop(0, '#2c4572');
    bg.addColorStop(0.55, '#1a2e57');
    bg.addColorStop(1, '#09122b');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Fine texture (soft, not grainy)
    g.fillStyle = g.createPattern(makeNoiseTile(256, [150, 175, 225], 16, 7), 'repeat');
    g.fillRect(0, 0, W, H);

    // A scattering of tiny stars in the margins, echoing the night sky.
    var rand = rng(42);
    var placed = 0;
    while (placed < 46) {
      var sx = rand() * W, sy = rand() * H;
      var insideFrame = sx > FRAME.x - 40 && sx < FRAME.x + FRAME.w + 40 &&
        sy > FRAME.y - 40 && sy < FRAME.y + FRAME.h + 40;
      var nearBorder = sx < 110 || sx > W - 110 || sy < 110 || sy > H - 110;
      var nearText = sx > 360 && sx < W - 360 && (sy < 190 || sy > H - 190);
      if (insideFrame || nearBorder || nearText) { continue; }
      var big = placed % 9 === 0;
      g.fillStyle = 'rgba(236,228,206,' + (0.25 + rand() * 0.45).toFixed(2) + ')';
      if (big) {
        sparklePath(g, sx, sy, 11 + rand() * 6);
        g.fill();
      } else {
        g.beginPath();
        g.arc(sx, sy, 1.2 + rand() * 1.6, 0, Math.PI * 2);
        g.fill();
      }
      placed++;
    }

    // Delicate double border
    g.strokeStyle = 'rgba(236,226,200,0.42)';
    g.lineWidth = 2;
    g.strokeRect(44, 44, W - 88, H - 88);
    g.strokeStyle = 'rgba(236,226,200,0.2)';
    g.lineWidth = 1;
    g.strokeRect(58, 58, W - 116, H - 116);

    // Corner sparkles
    g.fillStyle = 'rgba(243,234,216,0.85)';
    [[96, 96], [W - 96, 96], [96, H - 96], [W - 96, H - 96]].forEach(function (p) {
      sparklePath(g, p[0], p[1], 16);
      g.fill();
    });

    // Quiet captions in the margins
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = 'rgba(236,226,200,0.72)';
    g.font = '26px ' + SERIF;
    drawSpaced(g, 'A LITTLE MEMORY', W / 2, 138, 9);
    g.fillStyle = 'rgba(236,226,200,0.5)';
    g.font = '22px ' + SERIF;
    drawSpaced(g, 'FLOWERS FOR SOMEONE', W / 2, H - 126, 8);

    // The instant-photo paper: soft shadow, cream body, subtle ageing.
    g.save();
    g.translate(FRAME.x + FRAME.w / 2, FRAME.y + FRAME.h / 2);
    g.rotate(TILT);
    g.translate(-FRAME.w / 2, -FRAME.h / 2);

    roundRectPath(g, 0, 0, FRAME.w, FRAME.h, FRAME.r);
    g.shadowColor = 'rgba(2,6,20,0.62)';
    g.shadowBlur = 70;
    g.shadowOffsetY = 34;
    g.fillStyle = '#f2e9d6';
    g.fill();
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;

    var paper = g.createLinearGradient(0, 0, 0, FRAME.h);
    paper.addColorStop(0, '#f7f0e0');
    paper.addColorStop(1, '#eee3cb');
    roundRectPath(g, 0, 0, FRAME.w, FRAME.h, FRAME.r);
    g.fillStyle = paper;
    g.fill();

    g.save();
    roundRectPath(g, 0, 0, FRAME.w, FRAME.h, FRAME.r);
    g.clip();
    g.fillStyle = g.createPattern(grainPaper, 'repeat');
    g.fillRect(0, 0, FRAME.w, FRAME.h);
    // faint ageing around the edges
    g.lineWidth = 14;
    g.strokeStyle = 'rgba(150,125,80,0.13)';
    roundRectPath(g, 0, 0, FRAME.w, FRAME.h, FRAME.r);
    g.stroke();
    g.restore();

    // hairline around the photo window, like the film's inner edge
    g.strokeStyle = 'rgba(110,90,55,0.28)';
    g.lineWidth = 3;
    g.strokeRect(PHOTO.x - 1.5, PHOTO.y - 1.5, PHOTO.w + 3, PHOTO.h + 3);

    g.restore();
    return c;
  }

  /* ------------------------------------------------------------------------
     Dynamic layers: photo + caption
     ------------------------------------------------------------------------ */
  function photoMetrics() {
    var sw = state.source.width, sh = state.source.height;
    var base = Math.max(PHOTO.w / sw, PHOTO.h / sh);
    var s = base * state.zoom;
    var dw = sw * s, dh = sh * s;
    return {
      dw: dw, dh: dh,
      maxX: Math.max(0, (dw - PHOTO.w) / 2),
      maxY: Math.max(0, (dh - PHOTO.h) / 2)
    };
  }

  function clampOffsets() {
    if (!state.source) { state.ox = state.oy = 0; return; }
    var m = photoMetrics();
    state.ox = clamp(state.ox, -m.maxX, m.maxX);
    state.oy = clamp(state.oy, -m.maxY, m.maxY);
  }

  function drawPhoto() {
    var cx = PHOTO.x + PHOTO.w / 2;
    var cy = PHOTO.y + PHOTO.h / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
    ctx.clip();

    if (state.source) {
      var m = photoMetrics();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(state.source, cx - m.dw / 2 + state.ox, cy - m.dh / 2 + state.oy, m.dw, m.dh);

      // Gentle vintage treatment: cool wash + lifted blacks.
      ctx.fillStyle = 'rgba(34,58,104,0.12)';
      ctx.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
      ctx.fillStyle = 'rgba(240,228,205,0.07)';
      ctx.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
    } else {
      // Placeholder
      var ph = ctx.createLinearGradient(PHOTO.x, PHOTO.y, PHOTO.x + PHOTO.w, PHOTO.y + PHOTO.h);
      ph.addColorStop(0, '#385586');
      ph.addColorStop(1, '#1e3560');
      ctx.fillStyle = ph;
      ctx.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);

      ctx.fillStyle = 'rgba(243,234,216,0.7)';
      sparklePath(ctx, cx, cy - 40, 58);
      ctx.fill();
      ctx.fillStyle = 'rgba(243,234,216,0.35)';
      sparklePath(ctx, cx + 92, cy - 108, 20);
      ctx.fill();
      sparklePath(ctx, cx - 96, cy + 4, 14);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(243,234,216,0.78)';
      ctx.font = 'italic 44px ' + SERIF;
      ctx.fillText('Your photo goes here', cx, cy + 96);
      ctx.fillStyle = 'rgba(243,234,216,0.5)';
      ctx.font = '24px ' + SERIF;
      drawSpaced(ctx, 'TAP TO CHOOSE', cx, cy + 148, 6);
    }

    // Soft vignette + fine film grain (both photo and placeholder)
    var vg = ctx.createRadialGradient(cx, cy, PHOTO.w * 0.35, cx, cy, PHOTO.w * 0.78);
    vg.addColorStop(0, 'rgba(6,14,36,0)');
    vg.addColorStop(1, 'rgba(6,14,36,0.36)');
    ctx.fillStyle = vg;
    ctx.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);

    ctx.fillStyle = grainPhoto;
    ctx.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);

    ctx.restore();

    // crisp inner edge
    ctx.strokeStyle = 'rgba(8,16,40,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(PHOTO.x + 1, PHOTO.y + 1, PHOTO.w - 2, PHOTO.h - 2);
  }

  function drawCaption() {
    var name = cleanText(state.name);
    var msg = cleanText(state.message);
    var date = formatDate(state.date);
    var cx = FRAME.w / 2;
    var maxW = 780;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Name — shrink to fit on one line
    var nameSize = 0;
    if (name) {
      nameSize = 84;
      ctx.font = 'italic ' + nameSize + 'px ' + SERIF;
      while (ctx.measureText(name).width > maxW && nameSize > 40) {
        nameSize -= 4;
        ctx.font = 'italic ' + nameSize + 'px ' + SERIF;
      }
    }

    // Message — up to three lines, shrinking if needed
    var lines = [];
    var msgSize = 42;
    var lineH = 0;
    if (msg) {
      for (msgSize = 42; msgSize >= 30; msgSize -= 4) {
        ctx.font = 'italic ' + msgSize + 'px ' + SERIF;
        lines = wrapText(ctx, msg, maxW);
        if (lines.length <= 3) { break; }
      }
      ctx.font = 'italic ' + msgSize + 'px ' + SERIF;
      if (lines.length > 3) {
        lines = lines.slice(0, 3);
        lines[2] = ellipsize(ctx, lines[2], maxW);
      }
      lineH = Math.round(msgSize * 1.32);
    }

    // Stack the blocks and centre them in the caption area below the photo.
    var blocks = [];
    if (name) { blocks.push({ t: 'name', h: nameSize }); }
    if (name && (msg || date)) { blocks.push({ t: 'divider', h: 22 }); }
    if (msg) { blocks.push({ t: 'msg', h: lines.length * lineH }); }
    if (date) { blocks.push({ t: 'date', h: 26 }); }
    if (!blocks.length) { blocks.push({ t: 'divider', h: 22 }); }

    var gap = 30;
    var total = blocks.reduce(function (a, b) { return a + b.h; }, 0) + gap * (blocks.length - 1);
    var areaTop = PHOTO.y + PHOTO.h;
    var areaH = FRAME.h - areaTop;
    var y = areaTop + (areaH - total) / 2 - 4;

    blocks.forEach(function (b) {
      if (b.t === 'name') {
        ctx.font = 'italic ' + nameSize + 'px ' + SERIF;
        ctx.fillStyle = INK;
        ctx.fillText(name, cx, y + nameSize * 0.8);
      } else if (b.t === 'divider') {
        var my = y + b.h / 2;
        ctx.strokeStyle = 'rgba(28,43,77,0.32)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 130, my); ctx.lineTo(cx - 24, my);
        ctx.moveTo(cx + 24, my); ctx.lineTo(cx + 130, my);
        ctx.stroke();
        ctx.fillStyle = INK_MUTED;
        sparklePath(ctx, cx, my, 11);
        ctx.fill();
      } else if (b.t === 'msg') {
        ctx.font = 'italic ' + msgSize + 'px ' + SERIF;
        ctx.fillStyle = INK_SOFT;
        lines.forEach(function (line, i) {
          ctx.fillText(line, cx, y + i * lineH + (lineH - msgSize) / 2 + msgSize * 0.8);
        });
      } else if (b.t === 'date') {
        ctx.font = '26px ' + SERIF;
        ctx.fillStyle = INK_MUTED;
        drawSpaced(ctx, date.toUpperCase(), cx, y + 21, 6);
      }
      y += b.h + gap;
    });
  }

  function render() {
    rafId = 0;
    if (!ctx || !baseLayer) { return; }
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(baseLayer, 0, 0);

    ctx.save();
    ctx.translate(FRAME.x + FRAME.w / 2, FRAME.y + FRAME.h / 2);
    ctx.rotate(TILT);
    ctx.translate(-FRAME.w / 2, -FRAME.h / 2);
    drawPhoto();
    drawCaption();
    ctx.restore();
  }

  function scheduleRender() {
    if (!rafId) { rafId = requestAnimationFrame(render); }
  }

  /* ------------------------------------------------------------------------
     Photo loading
     ------------------------------------------------------------------------ */
  function prepareSource(img) {
    // Downscale very large photos: keeps dragging smooth and memory low,
    // while leaving plenty of pixels for the 3x zoom at export size.
    var iw = img.naturalWidth, ih = img.naturalHeight;
    var scale = Math.min(1, 2600 / Math.min(iw, ih), 4000 / Math.max(iw, ih));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(iw * scale));
    c.height = Math.max(1, Math.round(ih * scale));
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);   // browsers apply EXIF rotation here
    return c;
  }

  function handleFile(file) {
    if (!file) { return; }
    var okType = /^image\/(jpeg|png|webp)$/i.test(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!okType) {
      toast('Please choose a JPG, PNG or WEBP photo.');
      return;
    }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      try {
        state.source = prepareSource(img);
      } catch (err) {
        toast('That photo is too large for this browser. Try a smaller one.');
        return;
      }
      state.zoom = 1; state.ox = 0; state.oy = 0;
      syncUI();
      scheduleRender();
      toast('Photo added ✦ drag it to fit the frame');
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      toast("That photo couldn't be opened. Please try another.");
    };
    img.src = url;
  }

  /* ------------------------------------------------------------------------
     Zoom + drag
     ------------------------------------------------------------------------ */
  function setZoom(z) {
    state.zoom = clamp(z, 1, MAX_ZOOM);
    els.range.value = state.zoom;
    clampOffsets();
    scheduleRender();
  }

  function bindGestures() {
    var pointers = {};     // id -> {x, y}
    var lastPinch = 0;

    function count() { return Object.keys(pointers).length; }

    function pinchDistance() {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]], b = pointers[ids[1]];
      return Math.hypot(a.x - b.x, a.y - b.y);
    }

    els.drag.addEventListener('pointerdown', function (e) {
      if (!state.source) { return; }
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { els.drag.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      els.drag.classList.add('is-dragging');
      if (count() === 2) { lastPinch = pinchDistance(); }
    });

    els.drag.addEventListener('pointermove', function (e) {
      var p = pointers[e.pointerId];
      if (!p || !state.source) { return; }
      var dx = e.clientX - p.x;
      var dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;

      if (count() >= 2) {
        var d = pinchDistance();
        if (lastPinch) { setZoom(state.zoom * d / lastPinch); }
        lastPinch = d;
        return;
      }

      // Convert screen pixels to canvas pixels, undoing the card's tilt.
      var k = W / els.canvas.getBoundingClientRect().width;
      var a = -TILT;
      state.ox += (dx * Math.cos(a) - dy * Math.sin(a)) * k;
      state.oy += (dx * Math.sin(a) + dy * Math.cos(a)) * k;
      clampOffsets();
      scheduleRender();
    });

    function end(e) {
      delete pointers[e.pointerId];
      lastPinch = 0;
      if (!count()) { els.drag.classList.remove('is-dragging'); }
    }
    els.drag.addEventListener('pointerup', end);
    els.drag.addEventListener('pointercancel', end);

    // Tapping the empty placeholder opens the file picker.
    els.drag.addEventListener('click', function () {
      if (!state.source) { els.file.click(); }
    });

    els.drag.addEventListener('wheel', function (e) {
      if (!state.source) { return; }
      e.preventDefault();
      setZoom(state.zoom * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });

    // Keyboard: arrows nudge, +/- zoom
    els.drag.addEventListener('keydown', function (e) {
      if (!state.source) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); els.file.click(); }
        return;
      }
      var step = 24;
      var handled = true;
      if (e.key === 'ArrowLeft') { state.ox += step; }
      else if (e.key === 'ArrowRight') { state.ox -= step; }
      else if (e.key === 'ArrowUp') { state.oy += step; }
      else if (e.key === 'ArrowDown') { state.oy -= step; }
      else if (e.key === '+' || e.key === '=') { setZoom(state.zoom + 0.1); }
      else if (e.key === '-' || e.key === '_') { setZoom(state.zoom - 0.1); }
      else { handled = false; }
      if (handled) { e.preventDefault(); clampOffsets(); scheduleRender(); }
    });
  }

  /* ------------------------------------------------------------------------
     Download
     ------------------------------------------------------------------------ */
  function download() {
    if (!state.source) {
      toast('Add your photo first ✦');
      els.upload.classList.remove('is-nudge');
      void els.upload.offsetWidth;            // restart animation
      els.upload.classList.add('is-nudge');
      return;
    }
    if (rafId) { cancelAnimationFrame(rafId); }
    render();                                   // make sure the canvas is current

    if (!els.canvas.toBlob) {
      openInNewTab();
      return;
    }
    els.canvas.toBlob(function (blob) {
      if (!blob) { openInNewTab(); return; }
      if (downloadUrl) { URL.revokeObjectURL(downloadUrl); }
      downloadUrl = URL.createObjectURL(blob);

      var a = document.createElement('a');
      a.href = downloadUrl;
      a.download = FILE_NAME;
      a.style.display = 'none';
      els.root.appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); }, 300);
      toast('Saved as ' + FILE_NAME + ' ✦');
    }, 'image/png');
  }

  // Fallback for browsers (e.g. some in-app browsers) that block downloads:
  // show the image in a new tab so it can be long-pressed / saved manually.
  function openInNewTab() {
    if (!state.source) {
      toast('Add your photo first ✦');
      return;
    }
    render();
    var data;
    try { data = els.canvas.toDataURL('image/png'); } catch (err) { data = ''; }
    var w = window.open('', '_blank');
    if (!w || !data) {
      toast('Please allow pop-ups, then try again.');
      return;
    }
    w.document.write('<!DOCTYPE html><title>My little memory</title>' +
      '<body style="margin:0;background:#0b1530;display:flex;justify-content:center">' +
      '<img alt="My little memory" src="' + data + '" style="max-width:100%;height:auto">');
    w.document.close();
  }

  /* ------------------------------------------------------------------------
     Modal open / close
     ------------------------------------------------------------------------ */
  // Bila halaman ini ditampilkan di dalam iframe "kejutan", beri tahu induknya agar tombol musik
  // mengambang menyingkir selagi modal terbuka (tidak menutupi tombol tutup di layar kecil).
  function notifyParent(open) {
    try { if (window.parent !== window) window.parent.postMessage({ type: 'mm-modal', open: open }, '*'); } catch (err) { /* abaikan */ }
  }

  function openModal() {
    notifyParent(true);
    lastFocus = document.activeElement;
    fitViewport();
    els.modal.classList.add('is-open');
    els.modal.setAttribute('aria-hidden', 'false');
    document.addEventListener('keydown', onKeydown);
    scheduleRender();
    setTimeout(function () { els.close.focus(); }, 60);
  }

  function closeModal() {
    notifyParent(false);
    els.modal.classList.remove('is-open');
    els.modal.setAttribute('aria-hidden', 'true');
    document.removeEventListener('keydown', onKeydown);
    if (lastFocus && lastFocus.focus) { lastFocus.focus(); }
  }

  function onKeydown(e) {
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.key !== 'Tab') { return; }
    // Keep keyboard focus inside the dialog while it is open.
    var focusables = els.panel.querySelectorAll('button, input, textarea, [tabindex="0"]');
    var list = Array.prototype.filter.call(focusables, function (n) {
      return !n.disabled && n.type !== 'file' && n.offsetParent !== null;
    });
    if (!list.length) { return; }
    var first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('is-shown'); }, 2600);
  }

  /* ------------------------------------------------------------------------
     UI construction
     ------------------------------------------------------------------------ */
  function syncUI() {
    var has = !!state.source;
    els.upload.innerHTML = has
      ? '<span aria-hidden="true">↻</span> Change Photo'
      : '<span aria-hidden="true">✦</span> Upload Your Photo';
    els.zoomBox.classList.toggle('is-disabled', !has);
    els.range.disabled = !has;
    els.range.value = state.zoom;
    els.drag.setAttribute('aria-label', has
      ? 'Photo position. Drag to move, scroll or pinch to zoom, or use arrow keys and plus and minus.'
      : 'Choose a photo');
    els.hint.textContent = has
      ? 'Drag the photo to reposition · scroll or pinch to zoom'
      : 'Choose a photo to place it in the frame';
  }

  function buildUI() {
    var root = el('div', 'mm-root');

    // Call-to-action
    var cta = el('div', 'mm-cta');
    cta.innerHTML =
      '<button type="button" class="mm-cta__btn" aria-haspopup="dialog">✦ Create Your Memory</button>' +
      '<p class="mm-cta__sub">I have one more little surprise for you...</p>';

    // Modal
    var modal = el('div', 'mm-modal');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'mm-title');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML =
      '<div class="mm-backdrop" data-mm-close></div>' +
      '<div class="mm-panel">' +
        '<button type="button" class="mm-close" aria-label="Close and return to the flowers">×</button>' +
        '<header class="mm-header">' +
          '<p class="mm-eyebrow">✦ a little surprise</p>' +
          '<h2 class="mm-title" id="mm-title">Create Your Memory</h2>' +
        '</header>' +
        '<div class="mm-body">' +
          '<div class="mm-stage-wrap">' +
            '<div class="mm-stage">' +
              '<canvas class="mm-canvas" width="' + W + '" height="' + H + '" role="img" aria-label="Preview of your vintage instant photo card"></canvas>' +
              '<div class="mm-drag" tabindex="0" role="application"></div>' +
            '</div>' +
            '<p class="mm-hint"></p>' +
          '</div>' +
          '<div class="mm-controls">' +
            '<input type="file" class="mm-file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden>' +
            '<button type="button" class="mm-btn mm-upload"></button>' +
            '<div class="mm-zoom is-disabled">' +
              '<span class="mm-zoom__label">Zoom</span>' +
              '<button type="button" class="mm-zoom__step" data-step="-0.15" aria-label="Zoom out">−</button>' +
              '<input type="range" class="mm-range" min="1" max="' + MAX_ZOOM + '" step="0.01" value="1" aria-label="Zoom" disabled>' +
              '<button type="button" class="mm-zoom__step" data-step="0.15" aria-label="Zoom in">+</button>' +
            '</div>' +
            '<div class="mm-field">' +
              '<label class="mm-label" for="mm-name">Name <small>optional</small></label>' +
              '<input class="mm-input" id="mm-name" type="text" maxlength="24" autocomplete="off" placeholder="Nad">' +
            '</div>' +
            '<div class="mm-field">' +
              '<label class="mm-label" for="mm-message">Message <small>optional</small></label>' +
              '<textarea class="mm-input" id="mm-message" maxlength="100" rows="3" placeholder="A few words to remember this by"></textarea>' +
            '</div>' +
            '<div class="mm-field">' +
              '<label class="mm-label" for="mm-date">Date <small>optional</small></label>' +
              '<div class="mm-date-row">' +
                '<input class="mm-input" id="mm-date" type="date">' +
                '<button type="button" class="mm-mini mm-date-clear">Clear</button>' +
              '</div>' +
            '</div>' +
            '<div class="mm-actions">' +
              '<button type="button" class="mm-btn mm-btn--primary mm-download">Download Your Memory</button>' +
              '<button type="button" class="mm-link mm-fallback">Trouble saving? Open the image instead</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      // outside the scrolling panel so it stays pinned to the bottom of the screen
      '<div class="mm-toast" role="status" aria-live="polite"></div>';

    root.appendChild(cta);
    root.appendChild(modal);
    // Appended to <html> (not <body>) so the page's body styles — flex layout,
    // perspective and `.not-loaded *` — can never touch it.
    document.documentElement.appendChild(root);

    els.root = root;
    els.cta = cta;
    els.ctaBtn = cta.querySelector('.mm-cta__btn');
    els.modal = modal;
    els.panel = modal.querySelector('.mm-panel');
    els.close = modal.querySelector('.mm-close');
    els.canvas = modal.querySelector('.mm-canvas');
    els.drag = modal.querySelector('.mm-drag');
    els.hint = modal.querySelector('.mm-hint');
    els.file = modal.querySelector('.mm-file');
    els.upload = modal.querySelector('.mm-upload');
    els.zoomBox = modal.querySelector('.mm-zoom');
    els.range = modal.querySelector('.mm-range');
    els.name = modal.querySelector('#mm-name');
    els.message = modal.querySelector('#mm-message');
    els.date = modal.querySelector('#mm-date');
    els.dateClear = modal.querySelector('.mm-date-clear');
    els.download = modal.querySelector('.mm-download');
    els.fallback = modal.querySelector('.mm-fallback');
    els.toast = modal.querySelector('.mm-toast');

    // Position the transparent drag layer exactly over the photo window.
    els.drag.style.left = ((FRAME.x + PHOTO.x) / W * 100) + '%';
    els.drag.style.top = ((FRAME.y + PHOTO.y) / H * 100) + '%';
    els.drag.style.width = (PHOTO.w / W * 100) + '%';
    els.drag.style.height = (PHOTO.h / H * 100) + '%';
    els.drag.style.transformOrigin =
      ((FRAME.w / 2 - PHOTO.x) / PHOTO.w * 100) + '% ' + ((FRAME.h / 2 - PHOTO.y) / PHOTO.h * 100) + '%';
    els.drag.style.transform = 'rotate(' + (TILT * 180 / Math.PI) + 'deg)';

    els.name.value = state.name;
    els.message.value = state.message;
    els.date.value = state.date;
  }

  function bindEvents() {
    els.ctaBtn.addEventListener('click', openModal);
    els.close.addEventListener('click', closeModal);
    els.modal.querySelector('[data-mm-close]').addEventListener('click', closeModal);

    els.upload.addEventListener('click', function () { els.file.click(); });
    els.file.addEventListener('change', function () {
      handleFile(els.file.files && els.file.files[0]);
      els.file.value = '';      // allows re-selecting the same file
    });

    els.range.addEventListener('input', function () { setZoom(parseFloat(els.range.value)); });
    Array.prototype.forEach.call(els.modal.querySelectorAll('.mm-zoom__step'), function (btn) {
      btn.addEventListener('click', function () {
        if (state.source) { setZoom(state.zoom + parseFloat(btn.getAttribute('data-step'))); }
      });
    });

    els.name.addEventListener('input', function () { state.name = els.name.value; scheduleRender(); });
    els.message.addEventListener('input', function () { state.message = els.message.value; scheduleRender(); });
    els.date.addEventListener('input', function () { state.date = els.date.value; scheduleRender(); });
    els.date.addEventListener('change', function () { state.date = els.date.value; scheduleRender(); });
    els.dateClear.addEventListener('click', function () {
      els.date.value = ''; state.date = ''; scheduleRender();
    });

    els.download.addEventListener('click', download);
    els.fallback.addEventListener('click', openInNewTab);

    bindGestures();

    function onResize() { fitViewport(); placeCta(); }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', onResize); }
  }

  /* ------------------------------------------------------------------------
     Call-to-action timing + placement
     ------------------------------------------------------------------------ */
  // On portrait screens the button sits right under the title; on landscape it
  // rests near the bottom of the screen, clear of the bouquet (see CSS).
  function placeCta() {
    var title = document.querySelector('.title');
    if (!title || !els.cta) { return; }
    var bottom = title.getBoundingClientRect().bottom;
    els.cta.style.setProperty('--mm-cta-top', Math.round(bottom + 28) + 'px');
  }

  // The flower page's animated grass can make the browser's layout viewport a
  // few pixels larger than the screen on phones. Fixed elements would then spill
  // off-screen, so size our overlay to the area the visitor can actually see.
  function fitViewport() {
    var vv = window.visualViewport;
    if (!vv || !els.root || Math.abs(vv.scale - 1) > 0.01) { return; }   // keep last size while pinch-zoomed
    var gapX = window.innerWidth - vv.width;
    var gapY = window.innerHeight - vv.height;
    var st = els.root.style;
    if (gapX > 0.5 || gapY > 0.5) {
      st.setProperty('--mm-vw', vv.width + 'px');
      st.setProperty('--mm-vh', vv.height + 'px');
      st.setProperty('--mm-vgap', Math.max(0, gapY) + 'px');
    } else {
      st.removeProperty('--mm-vw');
      st.removeProperty('--mm-vh');
      st.removeProperty('--mm-vgap');
    }
  }

  function showCta() {
    fitViewport();
    placeCta();
    setTimeout(function () { els.cta.classList.add('is-visible'); }, 500);
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  function init() {
    grainPhoto = makeNoiseTile(256, [128, 128, 128], 14, 11);
    grainPaper = makeNoiseTile(256, [150, 128, 90], 12, 23);

    buildUI();
    ctx = els.canvas.getContext('2d');
    baseLayer = buildBaseLayer();
    bindEvents();
    syncUI();
    render();

    // Appear only after the "Hope You Like it, Nad." typing has finished.
    document.addEventListener('hope-text-complete', showCta);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
