// Flo site: download links, glass header, parallax, the live Show view demo and the Original/Show switch.
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // ---- on Windows the main download buttons go to Flo in the Microsoft Store (links marked data-mac stay on the Mac app)
  var MS = 'https://get.microsoft.com/installer/download/9P3PD3SMT5SX?cid=flo-site';
  if (/Windows/i.test(navigator.userAgent)) $$('[data-dl="arm64"]:not([data-mac])').forEach(function (el) {
    el.href = MS; el.setAttribute('data-win', ''); if (el.classList.contains('btn')) el.classList.add('win');
    if (/Download for Mac/.test(el.textContent)) el.lastChild.textContent = el.lastChild.textContent.replace('Download for Mac', 'Download for Windows');
  });
  // ---- Download for Windows clicks are counted (the Microsoft Store doesn't share its numbers); only a tally per day
  var API = 'https://flo-codes.flo-app.workers.dev';
  fetch('/codes.json').then(function (r) { return r.json(); }).then(function (c) { if (c && c.api) API = String(c.api).replace(/\/+$/, ''); }).catch(function () {});
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="get.microsoft.com/installer"]'); if (!a) return;
    try { navigator.sendBeacon(API + '/v1/dl', '{"os":"win"}'); } catch (err) {}
  }, true);
  // Is this an Intel Mac? Browsers on a Mac all say "Intel" in their name, so look at the graphics instead:
  // Apple silicon's graphics name itself and handle ASTC textures, an Intel Mac's don't.
  function intelMac() {
    if (!/Mac/.test(navigator.platform || '') || navigator.maxTouchPoints > 1) return false;
    try {
      var c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl'); if (!gl) return false;
      var d = gl.getExtension('WEBGL_debug_renderer_info'), r = d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL) || '') : '';
      if (/Apple M\d|Apple GPU/i.test(r) && !/Intel|AMD|Radeon|NVIDIA/i.test(r)) return !gl.getExtension('WEBGL_compressed_texture_astc');
      if (/Intel|AMD|Radeon|NVIDIA|GeForce/i.test(r)) return true;
      return !gl.getExtension('WEBGL_compressed_texture_astc');
    } catch (e) { return false; }
  }
  // ---- downloads: point every [data-dl] link straight at the newest .dmg. Falls back to the release page.
  fetch('https://api.github.com/repos/Flo-App-26/flo-releases/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { return r.ok ? r.json() : null; }).then(function (rel) {
      if (!rel || !rel.assets) return;
      var url = {};
      rel.assets.forEach(function (a) {
        if (!/\.dmg$/i.test(a.name)) return;
        if (/arm64/i.test(a.name)) url.arm64 = a.browser_download_url; else url.x64 = a.browser_download_url;
      });
      // an older Intel Mac gets the Intel version from the main buttons too
      var intel = intelMac();
      $$('[data-dl]:not([data-win])').forEach(function (el) { var k = el.getAttribute('data-dl'); if (intel && k === 'arm64') k = 'x64'; var u = url[k]; if (u) el.href = u; });
    }).catch(function () {});

  // ---- glass header firms up once you scroll
  var top = $('.top');
  function onScrollHeader() { if (top) top.classList.toggle('scrolled', scrollY > 20); }

  // ---- parallax: stage lights and the hero drift at different speeds
  var layers = $$('[data-depth]');
  var ticking = false;
  function parallax() {
    ticking = false; onScrollHeader();
    if (calm) return;
    var y = scrollY;
    layers.forEach(function (el) { el.style.translate = '0 ' + (y * parseFloat(el.getAttribute('data-depth'))).toFixed(1) + 'px'; });
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }, { passive: true });
  parallax();

  // ---- hero: tilt toward the pointer so the note and chips float above the window
  var show = $('#show');
  var base = innerWidth < 700 ? { x: 3, y: -4 } : { x: 5, y: -9 };
  function tilt(rx, ry) { if (show) show.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)'; }
  if (show && !calm) {
    tilt(base.x, base.y);
    var scene = show.parentNode;
    scene.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = scene.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      tilt(base.x - py * 10, base.y + px * 14);
    });
    scene.addEventListener('pointerleave', function () { tilt(base.x, base.y); });
  }

  // ---- hero: live clock in the Show view
  var clk = $('#clk');
  function tickClock() { var d = new Date(); if (clk) clk.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  tickClock(); setInterval(tickClock, 10000);

  // ---- hero: the autocue steps forward, the name gets highlighted, thought bubbles rise to a handwritten note
  var trk = $('#trk'), vp = trk && trk.parentNode, arw = $('#arw'), mark = $('#hl'), note = $('#note'), flt = $('#flt');
  var lines = trk ? $$('.ln', trk) : [];
  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function readY() { return Math.round(vp.clientHeight * 0.4); }
  function goLine(i, instant) {
    var ln = lines[i]; if (!ln) return;
    var y = readY() - ln.offsetTop - 12;
    trk.style.transition = instant ? 'none' : 'transform .9s cubic-bezier(.2,.8,.2,1), opacity .4s';
    trk.style.transform = 'translateY(' + y + 'px)';
    trk.dataset.y = y;
    lines.forEach(function (l, k) { l.classList.toggle('now', k === i); });
    arw.style.top = (readY() + 2) + 'px';
  }
  function clearBubbles() { $$('.bub', flt).forEach(function (b) { b.remove(); }); }
  function placeNote() {
    // where the highlight sits inside the Show window, measured without the 3D tilt
    var y = parseFloat(trk.dataset.y) || 0, U = parseFloat(getComputedStyle(lines[0]).fontSize) || 26;
    var mx = vp.offsetLeft + trk.offsetLeft + mark.offsetLeft + mark.offsetWidth * 0.75;
    var mtop = vp.offsetTop + y + mark.offsetTop;
    var w = note.offsetWidth, h = note.offsetHeight, W = show.clientWidth;
    var lineTop = vp.offsetTop + y + mark.parentNode.offsetTop;
    var left = clamp(mx - w * 0.3, 12, W - w - 12), topY = Math.min(mtop - h - U * 2.3, lineTop - h - U * 0.35);
    note.style.left = left + 'px'; note.style.top = topY + 'px';
    // trail of small-to-large bubbles on a gentle curve, like the app draws them
    var x0 = mx, y0 = mtop - 6, x1 = clamp(x0, left + 14, left + w - 14), y1 = topY + h + 2;
    var dist = Math.hypot(x1 - x0, y1 - y0), n = clamp(Math.round(dist / (U * 0.55)), 3, 6);
    var cx = (x0 + x1) / 2 - 18, cy = Math.min(y0, y1) + dist * 0.15, smin = 6, smax = 16, out = [];
    for (var k = 0; k < n; k++) {
      var t = (k + 0.5) / n, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, yy = u * u * y0 + 2 * u * t * cy + t * t * y1, sz = smin + (smax - smin) * t;
      var b = document.createElement('i'); b.className = 'bub';
      b.style.cssText = 'left:' + (x - sz / 2).toFixed(1) + 'px;top:' + (yy - sz / 2).toFixed(1) + 'px;width:' + sz.toFixed(1) + 'px;height:' + sz.toFixed(1) + 'px';
      flt.insertBefore(b, note); out.push(b);
    }
    return out;
  }
  function run() {
    timers.forEach(clearTimeout); timers = [];
    clearBubbles(); note.classList.remove('in'); mark.classList.remove('on');
    trk.style.opacity = 1; goLine(0, true);
    later(function () { goLine(1); }, 1300);
    later(function () { mark.classList.add('on'); }, 2400);
    later(function () {
      var bs = placeNote();
      bs.forEach(function (b, k) { later(function () { b.classList.add('in'); }, k * 150); });
      later(function () { note.classList.add('in'); }, bs.length * 150 + 80);
    }, 3000);
    later(function () { note.classList.remove('in'); $$('.bub', flt).forEach(function (b) { b.classList.remove('in'); }); mark.classList.remove('on'); }, 9400);
    later(function () { goLine(2); }, 10000);
    later(function () { goLine(3); }, 12200);
    later(function () { trk.style.opacity = 0; }, 14000);
    later(run, 14500);
  }
  function still() { goLine(1, true); mark.classList.add('on'); placeNote().forEach(function (b) { b.classList.add('in'); }); note.classList.add('in'); }
  if (trk && show) {
    var start = function () { if (calm) still(); else run(); };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(start);
    var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(start, 250); });
  }

  // ---- Original / Show switch
  var copy = {
    doc: "Exactly as the client sent it. Fonts, colours, columns, even that slightly wonky table. Nobody wonders what changed.",
    sv: "Big, calm autocue text. The words people say glow white, cues and times step back, and the whole crew glides along together."
  };
  var seg = $('.seg'), pill = $('#pill');
  function pick(btn, instant) {
    var v = btn.getAttribute('data-v');
    $$('button', seg).forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
    if (pill) { if (instant) pill.style.transition = 'none'; pill.style.width = btn.offsetWidth + 'px'; pill.style.transform = 'translateX(' + (btn.offsetLeft - 5) + 'px)'; if (instant) { pill.offsetWidth; pill.style.transition = ''; } }
    $('#pDoc').classList.toggle('off', v !== 'doc'); $('#pSv').classList.toggle('off', v !== 'sv');
    $('#flipTxt').textContent = copy[v];
  }
  if (seg) {
    $$('button', seg).forEach(function (b) { b.addEventListener('click', function () { pick(b); }); });
    var first = $('button', seg);
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { pick($('button[aria-pressed="true"]', seg) || first, true); });
  }

  // ---- feature tiles: voice bars and a countdown that actually counts
  var vb = $('#vbars');
  if (vb) for (var i = 0; i < 22; i++) { var b = document.createElement('i'); b.style.setProperty('--h', (30 + Math.round(Math.abs(Math.sin(i * 1.7)) * 65)) + '%'); b.style.animationDelay = (-(i * 0.13) % 1.2).toFixed(2) + 's'; vb.appendChild(b); }
  var cd = $('#cd'), left = 299;
  if (cd && !calm) setInterval(function () { left = left <= 240 ? 299 : left - 1; cd.textContent = '0' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); }, 1000);
})();

// Email links: many computers have no mail app set up, so a mailto link does nothing. Copy the address as well,
// and say so, then still try to open the mail app.
(function () {
  var tip = null, t = 0;
  function say(msg) {
    if (!tip) { tip = document.createElement('div'); tip.setAttribute('role', 'status');
      tip.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:999;padding:12px 18px;border-radius:14px;background:#111938;color:#e9eeff;border:1px solid rgba(42,208,196,.5);box-shadow:0 12px 30px -10px rgba(0,0,0,.6);font:500 15px/1.4 Geist,system-ui,sans-serif;max-width:calc(100vw - 32px);text-align:center';
      document.body.appendChild(tip); }
    tip.textContent = msg; tip.style.opacity = '1'; clearTimeout(t); t = setTimeout(function () { tip.style.opacity = '0'; }, 4500);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]'); if (!a) return;
    var addr = a.getAttribute('href').slice(7).split('?')[0];
    var done = function () { say(addr + ' is copied. Paste it into your email if your mail app doesn’t open.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(done, function () { say('Email us at ' + addr); });
    else say('Email us at ' + addr);
  });
})();

// The film: nothing loads until it's played; then it has the browser's own controls. Back to its picture at the end.
(function () {
  var f = document.getElementById('film'); if (!f) return;
  var v = f.querySelector('video'), b = f.querySelector('.play');
  b.addEventListener('click', function () { f.classList.add('on'); v.controls = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); v.focus({ preventScroll: true }); });
  v.addEventListener('ended', function () { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); v.controls = false; f.classList.remove('on'); v.load(); });
})();
