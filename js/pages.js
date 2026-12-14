(() => {
  const C = window.CONTENT, U = window.U, $ = U.$, $$ = U.$$;
  const P = {};
  const rv = (html, i = 0, tag = "p", cls = "") => `<${tag} class="reveal ${cls}" style="--d:${i * 0.22}s">${html}</${tag}>`;

  P.entrance = () => {
    const E = C.entrance, L = E.lines;
    $("#copy").innerHTML = `<img src="${U.root}assets/images/calender.png" alt="" class="cal-deco reveal" style="--d:0.1s" aria-hidden="true">` +
      rv(L[0], 0, "h1", "serif") + L.slice(1).map((l, i) => rv(l, i + 1)).join("") +
      `<div class="choice reveal" style="--d:1.1s" role="group" aria-label="Pilihan musik">
        <button type="button" class="btn" id="enter-music"><span class="mnote" aria-hidden="true">♪</span>${E.musicOn}</button>
        <button type="button" class="btn btn-quiet" id="enter-quiet">${E.musicOff}</button>
      </div>
      <p class="choice-note reveal" id="choice-note" role="status" style="--d:1.5s">${E.musicNote}</p>`;
    const env = $("#env"), choice = $(".choice"), note = $("#choice-note");
    let entering = false;
    const enter = withMusic => {
      if (entering) return;
      entering = true;
      $$("button", choice).forEach(b => { b.disabled = true; });
      $(withMusic ? "#enter-music" : "#enter-quiet").classList.add("is-busy");
      env.classList.add("open");
      if (window.Music) {
        if (withMusic) {
          // play() dipanggil langsung di dalam klik (syarat browser); hasilnya dilaporkan apa adanya.
          Music.play().then(ok => { if (!ok && note.isConnected && !Music.isPlaying()) note.textContent = E.musicFail; });
        } else {
          Music.pause();
        }
      }
      U.go(U.root + C.pages[1].file, U.reduce ? 150 : 1700);
    };
    $("#enter-music").onclick = () => enter(true);
    $("#enter-quiet").onclick = () => enter(false);
    // Amplop hanya hiasan: ketukannya mengarahkan ke pilihan, tidak memaksa musik menyala atau mati.
    env.onclick = () => {
      if (entering) return;
      choice.classList.remove("nudge"); void choice.offsetWidth; choice.classList.add("nudge");
      $("#enter-music").focus({ preventScroll: true });
    };
  };

  P.prelude = () => {
    $("#lines").innerHTML = C.prelude.map((l, i) => rv(l, i * 2, "p", i === 0 ? "serif big" : "")).join("");
  };

  P.museum = () => {
    const M = C.museum;
    const rooms = [["gallery", "Galeri"], ["birth", "Fakta Ketika Kamu Lahir"], ["nature", "Alam Mengenalmu"], ["timetravel", "Time Travel"]];
    $("#room-tabs").innerHTML = rooms.map(([k, n], i) =>
      `<button role="tab" id="t-${k}" aria-controls="r-${k}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${n}</button>`).join("");
    const tilt = [-3, 2.5, -1.5, 3];
    const pols = M.gallery.map((g, i) => `<div class="polaroid rise" style="--r:${tilt[i % 4]}deg">
      <button class="flip" aria-pressed="false" aria-label="Balik kartu: ${g.cap}">
        <span class="face front"><span class="ph"><i>✦</i><img src="${U.root}${g.img}" alt="${g.alt}" width="1080" height="1350" loading="lazy" decoding="async"></span><b class="cap">${g.cap}</b></span>
        <span class="face back"><span class="hand">${g.back}</span></span></button>
      <button class="zoom" aria-label="Perbesar foto: ${g.cap}" data-i="${i}">⤢</button></div>`).join("");

    // Perhitungan dinamis dari tanggal lahir 15 December 2009
    const birth = new Date(2009, 11, 15);
    const now = new Date();
    const daysOnEarth = Math.max(0, Math.floor((now - birth) / 86400000));
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayOfWeek = dayNames[birth.getDay()];
    const firstFullMoon = new Date(Date.UTC(2009, 11, 31, 19, 13, 0));
    const synodicMs = 29.53058867 * 86400000;
    const fullMoons = Math.max(0, Math.floor((now.getTime() - firstFullMoon.getTime()) / synodicMs) + 1);

    const cosmosPhotos = [
      {
        img: "assets/images/30DoradusNebula.jpg",
        title: "30 Doradus Nebula",
        why: "Pada 2009, saat kamu memulai perjalanan di Bumi, jauh di sana bintang-bintang baru juga sedang dilahirkan. Sebuah awal baru, untuk dua tempat yang berbeda."
      },
      {
        img: "assets/images/HubbleUltraDeepField.jpg",
        title: "Hubble Ultra Deep Field",
        why: "Pada 15 Desember 2009, kamu memulai kisahmu sendiri. Tanpa tahu betapa luasnya dunia dan banyaknya cerita indah yang menantimu."
      },
      {
        img: "assets/images/SpiralGalaxyMessier81.jpg",
        title: "Spiral Galaxy Messier 81",
        why: "Galaksi terus bergerak, bintang-bintang terus bersinar, dan pada perputaran semesta yang ke 365 ini kamu telah berhasil bertahan hingga hari ini tiba."
      }
    ];
    const cosmosCards = cosmosPhotos.map((c, i) => `
      <article class="cosmos-item rise" style="--d:${i * 0.12}s">
        <button type="button" class="cosmos-img-btn" aria-expanded="false" aria-controls="cosmos-det-${i}">
          <img src="${U.root}${c.img}" alt="${c.title}" loading="lazy" decoding="async">
          <span class="cosmos-tap">Ketuk untuk membaca</span>
        </button>
        <div class="cosmos-detail" id="cosmos-det-${i}" hidden>
          <div class="cosmos-detail-inner">
            <h3 class="cosmos-title serif">${c.title}</h3>
            <p class="cosmos-why">${c.why}</p>
          </div>
        </div>
      </article>`).join("");

    $("#rooms").innerHTML = `
      <section role="tabpanel" id="r-gallery" aria-labelledby="t-gallery" class="room r-gallery"><h2 class="serif">Galeri</h2><p class="sub">Ketuk kartu untuk membaliknya.</p><div class="pgrid">${pols}</div></section>
      <section role="tabpanel" id="r-birth" aria-labelledby="t-birth" class="room r-birth" hidden>
        <h2 class="serif">Fakta Ketika Kamu Lahir di Dunia Ini</h2>
        <p class="sub">15 December 2009</p>
        <div class="birth-card rise">
          <div class="birth-stats">
            <div class="bstat"><span class="bval" data-target="${daysOnEarth}">0</span><span class="blbl">Days on Earth so far</span></div>
            <div class="bstat"><span class="bval">${dayOfWeek}</span><span class="blbl">The day of the week</span></div>
            <div class="bstat"><span class="bval" data-target="${fullMoons}">0</span><span class="blbl">Full moons since</span></div>
          </div>
        </div>
        <p class="birth-cosmos-cap hand">Gambaran semesta ketika kamu dilahirkan ke dunia.</p>
        <div class="cosmos-list">${cosmosCards}</div>
      </section>
      <section role="tabpanel" id="r-nature" aria-labelledby="t-nature" class="room r-nature" hidden>
        <h2 class="serif">Bagaimana Alam Mengetahui Namamu?</h2>
        <div class="nature-card">
          <div class="nature-photos">
            <figure class="nphoto nphoto-1"><img src="${U.root}assets/images/nadia.png" alt="nadia" loading="lazy" decoding="async"></figure>
            <figure class="nphoto nphoto-2"><img src="${U.root}assets/images/salma.png" alt="salma" loading="lazy" decoding="async"></figure>
          </div>
          <div class="nature-names serif" aria-label="nadia salma">
            <span class="nline nline-1">nadia</span>
            <span class="nline nline-2">salma</span>
          </div>
          <p class="nature-cap hand">alam mengukir nama mu.</p>
        </div>
      </section>
      <section role="tabpanel" id="r-timetravel" aria-labelledby="t-timetravel" class="room r-timetravel" hidden>
        <h2 class="serif">Time Travel</h2>
        <p class="sub">Sebuah perjalanan dari ruang angkasa menuju tempatmu dilahirkan.</p>
        <div class="tt-stage" id="tt-stage">
          <div class="tt-layer tt-l1" style="background-image:url('${U.root}assets/images/SpiralGalaxyMessier81.jpg')"></div>
          <div class="tt-layer tt-l2" style="background-image:url('${U.root}assets/images/30DoradusNebula.jpg')"></div>
          <div class="tt-layer tt-l3" style="background-image:url('${U.root}assets/images/HubbleUltraDeepField.jpg')"></div>
          <div class="tt-earth" aria-hidden="true">
            <svg viewBox="0 0 200 200" class="tt-globe" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <radialGradient id="oceanGrad" cx="35%" cy="32%" r="68%">
                  <stop offset="0%" stop-color="#4fb3ff"/>
                  <stop offset="45%" stop-color="#1a6fc4"/>
                  <stop offset="82%" stop-color="#0a3366"/>
                  <stop offset="100%" stop-color="#04152e"/>
                </radialGradient>
                <linearGradient id="landGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#5bb872"/>
                  <stop offset="60%" stop-color="#36804b"/>
                  <stop offset="100%" stop-color="#255c35"/>
                </linearGradient>
                <radialGradient id="atmoRim" cx="50%" cy="50%" r="50%">
                  <stop offset="82%" stop-color="rgba(120,205,255,0)"/>
                  <stop offset="96%" stop-color="rgba(120,205,255,0.28)"/>
                  <stop offset="100%" stop-color="rgba(180,235,255,0.55)"/>
                </radialGradient>
                <clipPath id="globeClip"><circle cx="100" cy="100" r="92"/></clipPath>
              </defs>
              <circle cx="100" cy="100" r="92" fill="url(#oceanGrad)"/>
              <g clip-path="url(#globeClip)">
                <!-- Landmasses: Eurasia, India, SE Asia, Africa, Indonesia, Australia -->
                <g fill="url(#landGrad)" opacity="0.95">
                  <!-- Eurasia & East Asia -->
                  <path d="M22,42 C34,26 62,18 92,20 C122,22 146,32 162,48 C168,54 160,64 150,62 C144,68 148,76 138,80 C130,82 126,74 120,76 C114,82 108,86 102,80 C95,74 90,82 84,88 C78,84 76,72 68,70 C58,68 50,74 42,68 C32,62 18,52 22,42 Z"/>
                  <!-- Arabian Peninsula -->
                  <path d="M56,74 C64,74 70,80 68,89 C62,92 54,88 53,80 Z"/>
                  <!-- Africa -->
                  <path d="M24,78 C38,74 52,82 56,96 C60,110 52,130 42,144 C32,146 24,132 22,114 C18,98 18,84 24,78 Z"/>
                  <!-- Indochina / Malay Peninsula -->
                  <path d="M98,80 C105,82 108,90 104,98 C101,100 97,95 96,88 Z"/>
                  <!-- Sumatra -->
                  <path d="M92,98 C97,100 104,106 107,110 C105,113 99,110 91,102 Z"/>
                  <!-- Java -->
                  <path d="M107,112 C113,112 121,113 124,115 C122,117 113,117 107,115 Z"/>
                  <!-- Kalimantan (Borneo) -->
                  <path d="M111,98 C117,95 123,98 122,105 C119,110 112,109 110,104 Z"/>
                  <!-- Sulawesi -->
                  <path d="M126,100 C131,99 133,104 129,109 C126,110 124,105 126,100 Z"/>
                  <!-- Papua -->
                  <path d="M137,105 C146,103 155,107 158,113 C151,116 142,113 136,109 Z"/>
                  <!-- Australia -->
                  <path d="M128,128 C142,122 158,126 164,138 C166,149 154,158 140,157 C128,155 122,140 128,128 Z"/>
                </g>
                <!-- Subtle cloud wisps -->
                <g fill="rgba(255,255,255,0.16)">
                  <ellipse cx="64" cy="48" rx="22" ry="4" transform="rotate(-12 64 48)"/>
                  <ellipse cx="132" cy="86" rx="18" ry="3.5" transform="rotate(8 132 86)"/>
                  <ellipse cx="86" cy="138" rx="24" ry="4" transform="rotate(-6 86 138)"/>
                </g>
                <!-- Kuningan, West Java marker -->
                <circle class="tt-pin-ring" cx="110.5" cy="113.5" r="5" fill="none" stroke="#ffd166" stroke-width="0.9" opacity="0.7"/>
                <circle class="tt-pin" cx="110.5" cy="113.5" r="2.2" fill="#ffd166" stroke="#fff" stroke-width="0.8"/>
              </g>
              <circle cx="100" cy="100" r="92" fill="url(#atmoRim)"/>
            </svg>
          </div>
          <div class="tt-hud">
            <p class="tt-step" id="tt-step">Galaksi &amp; Ruang Angkasa</p>
            <div class="tt-final" id="tt-final">
              <p class="tt-name serif">Nadia Salma</p>
              <p class="tt-date">Tuesday, December 15, 2009</p>
            </div>
          </div>
        </div>
        <div class="tt-controls"><button type="button" class="ghost" id="tt-play">↺ Putar Perjalanan</button></div>
      </section>`;

    // tabs
    const tabs = $$("#room-tabs [role=tab]");
    let counted = false;
    const animateCounts = () => {
      if (counted) return;
      counted = true;
      $$("#r-birth .bval[data-target]").forEach(el => {
        const target = parseInt(el.dataset.target, 10) || 0;
        if (U.reduce || target === 0) { el.textContent = target.toLocaleString(); return; }
        const dur = 1100, start = performance.now();
        const step = now => {
          const p = Math.min(1, (now - start) / dur);
          const ease = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * ease).toLocaleString();
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };
    let ttTimers = [];
    const clearTT = () => { ttTimers.forEach(clearTimeout); ttTimers = []; };
    U.onLeave(clearTT);
    const runTimeTravel = () => {
      clearTT();
      const stage = $("#tt-stage"), stepEl = $("#tt-step");
      if (!stage || !stepEl) return;
      stage.className = "tt-stage";
      void stage.offsetWidth;
      const steps = [
        { cls: "s1", text: "Galaksi & Ruang Angkasa", ms: 0 },
        { cls: "s2", text: "Melewati Bintang & Tata Surya", ms: 2200 },
        { cls: "s3", text: "Menuju Bumi", ms: 4400 },
        { cls: "s4", text: "Asia", ms: 6400 },
        { cls: "s5", text: "Indonesia", ms: 8000 },
        { cls: "s6", text: "Jawa Barat", ms: 9600 },
        { cls: "s7", text: "Kuningan", ms: 11200 },
        { cls: "s8", text: "", ms: 13000 }
      ];
      if (U.reduce) {
        stage.classList.add("s8");
        stepEl.textContent = "";
        return;
      }
      steps.forEach(st => {
        ttTimers.push(setTimeout(() => {
          stage.classList.add(st.cls);
          stepEl.textContent = st.text;
        }, st.ms));
      });
    };
    const ttPlay = $("#tt-play");
    if (ttPlay) ttPlay.onclick = runTimeTravel;

    // Cosmos cards click-to-reveal
    $$(".cosmos-img-btn").forEach(btn => {
      btn.onclick = () => {
        const item = btn.closest(".cosmos-item");
        const det = $("#" + btn.getAttribute("aria-controls"));
        const open = !item.classList.contains("is-open");
        item.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", open);
        if (det) det.hidden = !open;
      };
    });

    // Lock "Lanjut" button until all 4 museum tabs are visited
    const visitedTabs = new Set(["gallery"]);
    const nextBtn = $("#next .btn");
    const syncNextLock = () => {
      if (!nextBtn) return;
      const done = visitedTabs.size >= tabs.length;
      nextBtn.classList.toggle("is-locked", !done);
      if (done) nextBtn.removeAttribute("aria-disabled");
      else nextBtn.setAttribute("aria-disabled", "true");
    };
    syncNextLock();
    if (nextBtn) {
      nextBtn.addEventListener("click", e => {
        if (visitedTabs.size < tabs.length) {
          e.preventDefault();
          e.stopImmediatePropagation();
          U.toast("Jelajahi semua ruang (Galeri, Fakta Kelahiran, Alam Mengenalmu, dan Time Travel) dulu, ya.");
        }
      }, true);
    }

    const select = (t, focus) => {
      tabs.forEach(b => { const on = b === t; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; $("#" + b.getAttribute("aria-controls")).hidden = !on; });
      visitedTabs.add(t.id.replace("t-", ""));
      syncNextLock();
      if (t.id === "t-birth") animateCounts();
      if (t.id === "t-timetravel") runTimeTravel();
      if (focus) t.focus();
    };
    tabs.forEach((t, i) => {
      t.onclick = () => select(t);
      t.onkeydown = e => {
        const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
      };
    });

    // placeholders + flip
    $$(".ph img").forEach(img => {
      const bad = () => img.remove();
      img.addEventListener("error", bad);
      if (img.complete && !img.naturalWidth) bad();
    });
    $$(".polaroid").forEach(p => {
      const f = $(".flip", p);
      f.onclick = () => { const on = p.classList.toggle("flipped"); f.setAttribute("aria-pressed", on); };
    });

    // lightbox
    const lb = document.createElement("div");
    lb.className = "lb"; lb.hidden = true; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "Pratinjau foto");
    lb.innerHTML = `<button class="lb-x" aria-label="Tutup">×</button><figure></figure>`;
    document.body.append(lb);
    let last, hideT;
    const close = () => {
      lb.classList.remove("show"); clearTimeout(hideT);
      hideT = setTimeout(() => { lb.hidden = true; }, U.reduce ? 0 : 260);
      last && last.focus();
    };
    U.onLeave(() => clearTimeout(hideT));
    $$(".zoom").forEach(z => z.onclick = () => {
      last = z;
      const g = M.gallery[z.dataset.i];
      const img = $$(".ph img")[z.dataset.i];
      $("figure", lb).innerHTML = (img && img.isConnected ? `<img src="${img.src}" alt="${g.alt}">` : `<div class="ph big"><i>✦</i></div>`) + `<figcaption class="hand">${g.cap}</figcaption>`;
      clearTimeout(hideT); lb.hidden = false; void lb.offsetWidth; lb.classList.add("show"); $(".lb-x", lb).focus();
    });
    $(".lb-x", lb).onclick = close;
    lb.onclick = e => { if (e.target === lb) close(); };
    document.addEventListener("keydown", e => {
      if (lb.hidden || !lb.classList.contains("show")) return;
      if (e.key === "Escape") close();
      else if (e.key === "Tab") { e.preventDefault(); $(".lb-x", lb).focus(); }   // fokus tetap di dalam dialog
    }, { signal: U.signal });
  };

  P.universe = () => {
    const W = C.wishes, sky = $("#sky"), wish = $("#wish");
    $("#stars-wrap").innerHTML = W.map((w, i) => `<button class="star" style="left:${w.x}%;top:${w.y}%" aria-label="Bintang ${i + 1} dari ${W.length}"><span></span></button>`).join("");
    const svg = $("#lines");
    svg.innerHTML = W.slice(1).map((w, i) => `<line x1="${W[i].x}" y1="${W[i].y}" x2="${w.x}" y2="${w.y}" vector-effect="non-scaling-stroke"/>`).join("");
    const lit = new Set(), stars = $$(".star", sky), lines = $$("line", svg);
    stars.forEach((s, i) => s.onclick = () => {
      s.classList.add("lit"); lit.add(i);
      wish.classList.remove("secret"); wish.textContent = W[i].t;
      lines.forEach((l, j) => l.classList.toggle("lit", lit.has(j) && lit.has(j + 1)));
      if (lit.size === W.length) setTimeout(() => U.toast("Rasi bintangmu lengkap ✦"), 600);
    });
    let taps = 0;
    $("#moon").onclick = () => {
      if (++taps >= 3) { wish.classList.add("secret"); wish.textContent = C.secretMoon; taps = 0; }
      else wish.textContent = "Bulannya seperti menyimpan sesuatu… (" + taps + "/3)";
    };
    // jar
    let prev = -1;
    $("#jarbtn").onclick = () => {
      let n; do { n = Math.floor(Math.random() * C.jar.length); } while (n === prev && C.jar.length > 1);
      prev = n; const o = $("#jarout"); o.classList.remove("pop"); void o.offsetWidth;
      o.textContent = C.jar[n]; o.classList.add("pop");
    };
    // canvas backdrop
    const cv = $("#stars"), ctx = cv.getContext("2d");
    let w, h, dots = [];
    const size = () => {
      const r = sky.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      w = r.width; h = r.height; cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      dots = Array.from({ length: 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.2 + 0.2, p: Math.random() * 6, s: Math.random() + 0.4 }));
    };
    const draw = t => {
      ctx.clearRect(0, 0, w, h);
      dots.forEach(d => { ctx.globalAlpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t / 700 * d.s + d.p)); ctx.fillStyle = "#fff4e6"; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill(); });
      if (!U.reduce) requestAnimationFrame(draw);
    };
    size(); addEventListener("resize", () => { size(); if (U.reduce) draw(0); }); requestAnimationFrame(draw);
  };

  P.letter = () => {
    const el = $("#letter"), L = C.letter, sig = $("#sig"), again = $("#again");
    $("#from").textContent = "— " + C.from;
    let timer;
    const full = () => {
      el.classList.remove("is-typing");
      el.innerHTML = L.map(p => `<p>${p}</p>`).join("");
      sig.classList.add("in");
      if (again) again.hidden = false;
    };
    const run = () => {
      clearTimeout(timer);
      el.innerHTML = "";
      sig.classList.remove("in");
      if (again) again.hidden = true;
      if (U.reduce) return full();
      el.classList.add("is-typing");
      let pi = 0, ci = 0, cur = document.createElement("p"); el.append(cur);
      const tick = () => {
        if (pi >= L.length) {
          el.classList.remove("is-typing");
          sig.classList.add("in");
          if (again) again.hidden = false;
          return;
        }
        const s = L[pi]; cur.textContent = s.slice(0, ++ci);
        if (ci >= s.length) {
          pi++; ci = 0;
          if (pi < L.length) { cur = document.createElement("p"); el.append(cur); }
          timer = setTimeout(tick, 450);
        } else timer = setTimeout(tick, /[,.]/.test(s[ci - 1]) ? 150 : 22);
      };
      tick();
    };
    if (again) again.onclick = run;
    let start;
    const io = new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); start = setTimeout(run, 500); } });
    io.observe($(".paper"));
    U.onLeave(() => { io.disconnect(); clearTimeout(start); clearTimeout(timer); });
  };

  Object.assign(U.pages, P);   // main.js memanggil P[halaman]() setiap halaman tampil
})();
