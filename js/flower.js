window.U.pages.garden = () => {
  const F = window.CONTENT.finale, U = window.U, $ = id => document.getElementById(id);
  const cv = $("sky"), ctx = cv.getContext("2d");
  const reduce = U.reduce;
  const PAL = [["#e3b5bf", "#fff1ea"], ["#c4818f", "#f6d3da"], ["#b4a5d1", "#efe9fb"], ["#f1dcc4", "#fffaf0"], ["#a85a74", "#e9b4c3"]];
  const R = (a, b) => a + Math.random() * (b - a);
  const cl = x => Math.max(0, Math.min(1, x));
  const E = x => 1 - Math.pow(1 - cl(x), 3);
  let W, H, stars, flies, flowers = [], pollen = [], shoot = null, t0, last = 0, cur = 0, raf, timers = [], planted = 0;

  $("fin-for").textContent = F.forName; $("fin-title").textContent = F.title;
  $("fin-sub").textContent = F.sub; $("fin-line").textContent = F.line;
  $("sign").textContent = F.sign; $("hint").textContent = F.hint;

  function mk(x, d, tall) {
    const c = PAL[Math.floor(R(0, PAL.length))], s = W < 500;
    return { x, d, h: H * R(0.22, 0.4) * tall, lean: R(-30, 30), bend: R(-40, 40), ph: R(0, 6.28), sw: R(5, 11),
      s: R(s ? 20 : 26, s ? 32 : 40), n: Math.floor(R(7, 11)), c1: c[0], c2: c[1], b: 0, tx: 0, ty: 0 };
  }
  function layout() {
    const n = W < 500 ? 7 : 11, m = (n - 1) / 2;
    flowers = [];
    for (let i = 0; i < n; i++) {
      const dist = Math.abs(i - m) / m;
      flowers.push(mk(W * (0.07 + 0.86 * i / (n - 1)) + R(-10, 10), 1.2 + dist * 3.2 + R(0, 0.5), 1 - dist * 0.3));
    }
  }
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth;
    const changed = w !== W;
    W = w; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!stars) {
      stars = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random() * 0.85, r: R(0.3, 1.4), p: R(0, 6.28), s: R(0.6, 1.8) }));
      flies = Array.from({ length: 36 }, () => ({ x: Math.random(), y: R(0.45, 1), p: R(0, 6.28), s: R(0.2, 0.6), r: R(1, 2.2) }));
    }
    if (changed || !flowers.length) { layout(); planted = 0; }
  }

  function flower(f, now) {
    const e = now - f.d; if (e < 0) return;
    const g = E(e / 3.2), sw = reduce ? 0 : Math.sin(now * 0.7 + f.ph) * f.sw * g;
    const x0 = f.x, y0 = H + 4, cx = x0 + f.bend * g, cy = y0 - f.h * 0.55 * g;
    const x1 = x0 + f.lean * g + sw, y1 = y0 - f.h * g;
    f.tx = x1; f.ty = y1;
    const pt = t => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
    const tan = t => Math.atan2(2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx));
    ctx.save();
    ctx.strokeStyle = "rgba(111,150,125,.9)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let i = 1; i <= 24; i++) { const p = pt(i / 24); ctx.lineTo(p[0], p[1]); }
    ctx.stroke();
    // leaves
    [[0.3, 1], [0.5, -1], [0.68, 1], [0.42, -1]].forEach(([p, s], i) => {
      const lg = E((e - 0.8 - p * 2) / 1.4); if (lg <= 0) return;
      const [px, py] = pt(p), L = f.s * 1.3 * lg;
      ctx.save(); ctx.translate(px, py); ctx.rotate(tan(p) + s * 0.95 + (reduce ? 0 : Math.sin(now + i) * 0.04));
      ctx.fillStyle = i % 2 ? "rgba(96,138,112,.85)" : "rgba(122,163,134,.85)";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -L * 0.38, L, 0); ctx.quadraticCurveTo(L * 0.5, L * 0.38, 0, 0); ctx.fill();
      ctx.restore();
    });
    // bud / bloom
    const b = E((e - 2.6) / 2.8); f.b = b;
    if (b < 1) {
      const bs = f.s * 0.35 * g * (1 - b * 0.6);
      ctx.fillStyle = f.c1; ctx.beginPath(); ctx.ellipse(x1, y1 - bs * 0.4, bs * 0.55, bs, 0, 0, 7); ctx.fill();
    }
    if (b > 0) {
      ctx.globalCompositeOperation = "lighter";
      const gl = ctx.createRadialGradient(x1, y1, 0, x1, y1, f.s * 2.6 * b);
      gl.addColorStop(0, "rgba(255,225,230,.28)"); gl.addColorStop(1, "rgba(255,225,230,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x1, y1, f.s * 2.6 * b, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      for (let layer = 0; layer < 3; layer++) {
        const len = f.s * (1 - layer * 0.27) * b, wd = len * 0.42;
        const off = layer * Math.PI / f.n + b * 0.4 + sw * 0.01;
        const grad = ctx.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, f.c2); grad.addColorStop(1, f.c1);
        for (let i = 0; i < f.n; i++) {
          ctx.save(); ctx.translate(x1, y1); ctx.rotate(i * 2 * Math.PI / f.n + off);
          ctx.globalAlpha = 0.9 - layer * 0.08; ctx.fillStyle = grad;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(len * 0.3, -wd, len * 0.85, -wd * 0.9, len, 0);
          ctx.bezierCurveTo(len * 0.85, wd * 0.9, len * 0.3, wd, 0, 0); ctx.fill(); ctx.restore();
        }
      }
      ctx.globalAlpha = 1; ctx.shadowColor = "#ffe9b8"; ctx.shadowBlur = 14; ctx.fillStyle = "#f8e3b0";
      ctx.beginPath(); ctx.arc(x1, y1, f.s * 0.15 * b, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function draw(now) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#080b26"); g.addColorStop(0.6, "#171a45"); g.addColorStop(1, "#35244a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const fade = E(now / 2), mx = W * 0.82, my = H * 0.1, mr = Math.min(W, H) * 0.04;
    const mg = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 5);
    mg.addColorStop(0, "rgba(255,240,220," + 0.28 * fade + ")"); mg.addColorStop(1, "rgba(255,240,220,0)");
    ctx.fillStyle = mg; ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    ctx.globalAlpha = fade; ctx.fillStyle = "#f6ead6"; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff4e6";
    for (const s of stars) {
      ctx.globalAlpha = fade * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * s.s + s.p)));
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (shoot) {
      const p = shoot.t, x = shoot.x + p * 320, y = shoot.y + p * 160;
      const sg = ctx.createLinearGradient(x, y, x - 90, y - 45);
      sg.addColorStop(0, "rgba(255,244,230," + (1 - p) + ")"); sg.addColorStop(1, "rgba(255,244,230,0)");
      ctx.strokeStyle = sg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 90, y - 45); ctx.stroke();
    }
    for (const f of flowers) flower(f, now);
    const gr = ctx.createLinearGradient(0, H * 0.86, 0, H);
    gr.addColorStop(0, "rgba(10,8,28,0)"); gr.addColorStop(1, "rgba(10,8,28,.65)");
    ctx.fillStyle = gr; ctx.fillRect(0, H * 0.86, W, H * 0.14);
    ctx.globalCompositeOperation = "lighter";
    for (const f of flies) {
      const x = (f.x + Math.sin(now * f.s + f.p) * 0.03) * W, y = (f.y - ((now * f.s * 0.01) % 0.6) + 0.02 * Math.cos(now * f.s * 1.3 + f.p)) * H;
      ctx.fillStyle = "rgba(255,230,180," + (fade * (0.25 + 0.45 * Math.sin(now * 1.5 + f.p) ** 2)) + ")";
      ctx.beginPath(); ctx.arc(x, y, f.r, 0, 7); ctx.fill();
    }
    for (const p of pollen) { ctx.fillStyle = "rgba(255,225,200," + p.a * 0.7 + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, 1.4, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = "source-over";
  }

  function step(now, dt) {
    for (const f of flowers) if (f.b > 0.3 && pollen.length < 160 && Math.random() < 0.025)
      pollen.push({ x: f.tx + R(-6, 6), y: f.ty, vx: R(-8, 8), vy: R(-20, -6), l: R(2, 4), a: 1 });
    pollen = pollen.filter(p => { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a = cl(p.l / 2); return p.l > 0; });
    if (!shoot && now > 6 && Math.random() < 0.003) shoot = { x: R(W * 0.05, W * 0.6), y: R(0, H * 0.2), t: 0 };
    if (shoot) { shoot.t += dt / 0.9; if (shoot.t >= 1) shoot = null; }
  }

  function loop(ts) {
    const now = (ts - t0) / 1000, dt = Math.min(0.05, now - last);
    last = now; cur = now; step(now, dt); draw(now); raf = requestAnimationFrame(loop);
  }

  const ids = ["fin-for", "fin-title", "fin-sub", "fin-line", "sign", "hint", "acts"];
  const when = [1500, 3800, 6800, 10000, 12800, 15500, 14500];
  function start() {
    cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = [];
    ids.forEach(i => $(i).classList.remove("show"));
    layout(); planted = 0; pollen = []; shoot = null;
    if (reduce) { cur = 30; draw(cur); ids.forEach(i => $(i).classList.add("show")); return; }
    t0 = performance.now(); last = 0; raf = requestAnimationFrame(loop);
    ids.forEach((i, k) => timers.push(setTimeout(() => $(i).classList.add("show"), when[k])));
  }

  cv.addEventListener("pointerdown", e => {
    if (cur < 5 || planted >= 20) return;
    planted++; flowers.push(mk(e.clientX, reduce ? -10 : cur, 1.1));
    if (reduce) draw(cur);
  });
  addEventListener("resize", () => { size(); if (reduce) draw(cur); }, { signal: U.signal });
  $("replay").onclick = start;
  // Saat halaman ditinggalkan: hentikan loop kanvas dan semua timer teks.
  U.onLeave(() => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); });
  size(); start();
};
