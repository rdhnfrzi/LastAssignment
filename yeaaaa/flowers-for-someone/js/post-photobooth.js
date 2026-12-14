/* ==========================================================================
   Post Live Photobooth — Final Sequence
   Privacy: wish text is never sent, logged, or persisted; cleared after animation.
   ========================================================================== */
(function () {
  'use strict';

  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var overlay = null;
  var timers = [];
  var sessionRating = null;

  function clearTimers() {
    while (timers.length) { clearTimeout(timers.pop()); }
  }

  function later(fn, ms) {
    var id = setTimeout(fn, RM ? 20 : ms);
    timers.push(id);
    return id;
  }

  function ratingLabel(v) {
    if (v <= 3) { return 'It was okay..'; }
    if (v <= 6) { return 'Pretty nice!'; }
    if (v <= 8) { return 'I really enjoyed it!'; }
    return 'Absolutely lovely!';
  }

  function buildStars(container) {
    var count = 26;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var s = document.createElement('span');
      s.className = 'ppb-star';
      var size = (Math.random() * 2.2 + 1).toFixed(1);
      s.style.width = size + 'px';
      s.style.height = size + 'px';
      s.style.left = (Math.random() * 100).toFixed(2) + '%';
      s.style.top = (Math.random() * 100).toFixed(2) + '%';
      s.style.setProperty('--dur', (Math.random() * 3 + 2.8).toFixed(2) + 's');
      s.style.setProperty('--del', (Math.random() * 3).toFixed(2) + 's');
      s.style.setProperty('--drift', (Math.random() * 14 + 16).toFixed(1) + 's');
      frag.appendChild(s);
    }
    container.appendChild(frag);
  }

  function closeSequence() {
    clearTimers();
    if (!overlay) { return; }
    overlay.classList.remove('is-open');
    document.body.classList.remove('ppb-active');
    document.removeEventListener('keydown', onKey);
    setTimeout(function () {
      if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
      overlay = null;
    }, RM ? 20 : 650);
  }

  function onKey(e) {
    if (e.key === 'Escape') { closeSequence(); }
  }

  function start() {
    if (overlay) { return; }
    clearTimers();

    overlay = document.createElement('div');
    overlay.className = 'ppb-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Penutup sesi');

    overlay.innerHTML =
      '<div class="ppb-stars" aria-hidden="true"></div>' +
      '<button type="button" class="ppb-close" aria-label="Kembali ke halaman bunga">×</button>' +
      '<div class="ppb-stage">' +
        '<header class="ppb-greeting">' +
          '<h1 class="ppb-hbd">once again, hbd ya nad.</h1>' +
        '</header>' +
        '<section class="ppb-card" id="ppb-letter-card">' +
          '<h2 class="ppb-title">sebelum sesi ini selesai...</h2>' +
          '<p class="ppb-question">apa satu harapan yang ingin kamu wujudkan untuk dirimu sendiri ke depannya?</p>' +
          '<p class="ppb-desc">take your time yaa</p>' +
          '<textarea class="ppb-textarea" id="ppb-wish" placeholder="Tulis harapanmu di sini..." aria-label="Tulis harapanmu di sini"></textarea>' +
          '<p class="ppb-error" id="ppb-err" role="status"></p>' +
          '<button type="button" class="ppb-btn" id="ppb-send">Send My Wish</button>' +
        '</section>' +
        '<div class="ppb-cinema" id="ppb-cinema" hidden aria-hidden="true">' +
          '<div class="ppb-paper" id="ppb-paper"><p class="ppb-paper-text" id="ppb-paper-text"></p></div>' +
          '<div class="ppb-env" id="ppb-env">' +
            '<div class="ppb-env-body"></div>' +
            '<div class="ppb-env-flap"></div>' +
            '<div class="ppb-env-seal"></div>' +
          '</div>' +
        '</div>' +
        '<section class="ppb-final" id="ppb-final" hidden>' +
          '<h2 class="ppb-final-title">one last thing...</h2>' +
          '<p class="ppb-final-msg">tenang aja, semua ketikan kamu tadi cuma kamu yang tau.</p>' +
          '<p class="ppb-final-msg">doain tugas akhir semester aku dapet nilai bagus yaa ahaha</p>' +
          '<div class="ppb-divider"></div>' +
          '<p class="ppb-rate-q">How was your experience? nad?</p>' +
          '<div class="ppb-rate-val-wrap"><span class="ppb-rate-val" id="ppb-rate-val">8</span><span class="ppb-rate-max">/ 10</span></div>' +
          '<p class="ppb-rate-lbl" id="ppb-rate-lbl">I really enjoyed it!</p>' +
          '<input type="range" class="ppb-slider" id="ppb-slider" min="1" max="10" value="8" aria-label="Rating pengalaman dari 1 sampai 10">' +
          '<button type="button" class="ppb-btn" id="ppb-rate-submit">Submit Rating</button>' +
          '<p class="ppb-rate-confirm" id="ppb-rate-confirm" role="status"></p>' +
          '<p class="ppb-rate-apology" id="ppb-rate-apology" role="status"></p>' +
        '</section>' +
        '<section class="ppb-curtain" id="ppb-curtain" hidden>' +
          '<p class="ppb-curtain-lead">Pertunjukan selesai.</p>' +
          '<p class="ppb-curtain-sub">Selamat bertambah usia,<br><span class="ppb-curtain-name">Nadia Salma.</span></p>' +
          '<div class="ppb-curtain-actions">' +
            '<button type="button" class="ppb-btn ppb-btn--ghost" id="ppb-replay">↻ Putar Ulang</button>' +
            '<button type="button" class="ppb-btn" id="ppb-done">Selesai</button>' +
          '</div>' +
        '</section>' +
        '<section class="ppb-screenshot" id="ppb-screenshot" hidden>' +
          '<h2 class="ppb-ss-title">SATU HAL TERAKHIR! 📸</h2>' +
          '<p class="ppb-ss-desc">Boleh screenshot halaman ini sebagai bukti hasil penilaian untuk guru terkait tugas akhir semesterku?</p>' +
          '<div class="ppb-ss-rating"><span class="ppb-ss-val" id="ppb-ss-val">8</span><span class="ppb-ss-max">/ 10</span></div>' +
          '<p class="ppb-ss-foot">Kalau sudah, kirim screenshot-nya ke aku, ya!</p>' +
        '</section>' +
      '</div>';

    buildStars(overlay.querySelector('.ppb-stars'));
    document.body.classList.add('ppb-active');
    document.body.appendChild(overlay);
    void overlay.offsetWidth;
    overlay.classList.add('is-open');

    var closeBtn = overlay.querySelector('.ppb-close');
    var card = overlay.querySelector('#ppb-letter-card');
    var textarea = overlay.querySelector('#ppb-wish');
    var errEl = overlay.querySelector('#ppb-err');
    var sendBtn = overlay.querySelector('#ppb-send');
    var cinema = overlay.querySelector('#ppb-cinema');
    var paper = overlay.querySelector('#ppb-paper');
    var paperText = overlay.querySelector('#ppb-paper-text');
    var env = overlay.querySelector('#ppb-env');
    var finalCard = overlay.querySelector('#ppb-final');
    var slider = overlay.querySelector('#ppb-slider');
    var rateVal = overlay.querySelector('#ppb-rate-val');
    var rateLbl = overlay.querySelector('#ppb-rate-lbl');
    var rateSubmit = overlay.querySelector('#ppb-rate-submit');
    var rateConfirm = overlay.querySelector('#ppb-rate-confirm');

    closeBtn.addEventListener('click', closeSequence);
    document.addEventListener('keydown', onKey);

    textarea.addEventListener('input', function () {
      if (errEl.classList.contains('is-show')) {
        errEl.classList.remove('is-show');
        errEl.textContent = '';
      }
    });

    sendBtn.addEventListener('click', function () {
      var wish = textarea.value.trim();
      if (!wish) {
        errEl.textContent = 'Tulis dulu satu harapanmu sebelum dikirim yaa.';
        errEl.classList.add('is-show');
        textarea.focus();
        return;
      }

      sendBtn.disabled = true;
      textarea.disabled = true;
      paperText.textContent = wish;
      textarea.value = '';
      wish = '';

      // Phase A: Hide form, show paper with wish text
      card.classList.add('is-hiding');
      later(function () {
        card.hidden = true;
        cinema.hidden = false;
        void paper.offsetWidth;
        paper.classList.add('phase-a');

        // Phase B: Fold paper (3D)
        later(function () {
          paper.classList.remove('phase-a');
          paper.classList.add('phase-b');

          // Phase C: Paper enters envelope, flap closes & seals
          later(function () {
            paper.classList.remove('phase-b');
            paper.classList.add('phase-c');
            env.classList.add('phase-c');
            later(function () { env.classList.add('is-sealed'); }, 350);

            // Phase D: Envelope flies away & fades
            later(function () {
              env.classList.add('phase-d');

              // Clear temporary wish text from DOM & show Final Card
              later(function () {
                paperText.textContent = '';
                cinema.hidden = true;
                finalCard.hidden = false;
              }, 1900);
            }, 1350);
          }, 1150);
        }, 1450);
      }, 500);
    });

    var rateApology = overlay.querySelector('#ppb-rate-apology');

    slider.addEventListener('input', function () {
      var v = parseInt(slider.value, 10) || 8;
      rateVal.textContent = String(v);
      rateLbl.textContent = ratingLabel(v);
      rateVal.classList.remove('is-bump');
      void rateVal.offsetWidth;
      rateVal.classList.add('is-bump');
      if (rateApology && !rateApology.classList.contains('is-show')) {
        rateApology.textContent = 'Anyway, makasih juga ya udah jadi target buat tugas akhir aku WKWK. so I also apologize for not asking your permission for this.. thankyouu yaa!';
        rateApology.classList.add('is-show');
      }
    });

    var curtain = overlay.querySelector('#ppb-curtain');
    var replayBtn = overlay.querySelector('#ppb-replay');
    var doneBtn = overlay.querySelector('#ppb-done');
    var ssCard = overlay.querySelector('#ppb-screenshot');
    var ssVal = overlay.querySelector('#ppb-ss-val');
    var greeting = overlay.querySelector('.ppb-greeting');

    rateSubmit.addEventListener('click', function () {
      sessionRating = parseInt(slider.value, 10) || 8;
      try { localStorage.setItem('ppb_rating', String(sessionRating)); } catch (e) { /* abaikan */ }
      rateSubmit.disabled = true;
      slider.disabled = true;
      var msg = sessionRating <= 3
        ? 'okee that was enough, makasih ya!'
        : sessionRating <= 7
          ? 'interesting.. btw thankyouu yaa nad!'
          : 'AHAHA gede juga yaa ratingnya, hope you like it yaa it means a lot to me!';
      rateConfirm.textContent = msg;
      rateConfirm.classList.add('is-show');

      later(function () {
        finalCard.classList.add('is-hiding');
        if (greeting) { greeting.classList.add('is-hiding'); }
        later(function () {
          finalCard.hidden = true;
          if (greeting) { greeting.hidden = true; }
          curtain.hidden = false;
          void curtain.offsetWidth;
          curtain.classList.add('is-show');
        }, 450);
      }, 1500);
    });

    replayBtn.addEventListener('click', function () {
      clearTimers();
      var targetUrl = new URL('../../index.html', window.location.href).href;
      if (window.top && window.top !== window) {
        window.top.location.href = targetUrl;
      } else {
        window.location.href = targetUrl;
      }
    });

    doneBtn.addEventListener('click', function () {
      var saved = sessionRating;
      if (saved == null) {
        try { saved = parseInt(localStorage.getItem('ppb_rating'), 10); } catch (e) { /* abaikan */ }
      }
      if (!saved || isNaN(saved)) { saved = parseInt(slider.value, 10) || 8; }
      ssVal.textContent = String(saved);

      curtain.classList.remove('is-show');
      curtain.classList.add('is-hiding');
      later(function () {
        curtain.hidden = true;
        ssCard.hidden = false;
        void ssCard.offsetWidth;
        ssCard.classList.add('is-show');
      }, 450);
    });
  }

  window.PostPhotobooth = { start: start, close: closeSequence };
})();
