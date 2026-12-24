(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cfg = window.DAREES || {};
  var store = function (box, k, v) { try { if (v === undefined) return window[box].getItem(k); window[box].setItem(k, v); } catch (e) { return null; } };

  /* ---------- words ---------- */
  var T = {
    en: {
      coverLine: 'You are invited',
      coverTap: 'Tap to open',
      skip: 'Skip',
      dear: 'Dear',
      generic: 'You are warmly invited',
      forOne: 'This invitation is for one person.',
      directions: 'Directions',
      calendar: 'Add to calendar',
      rsvpTitle: 'Will you join us?',
      rsvpIntro: 'A quick reply helps us prepare for everyone.',
      needLink: 'To reply, please open the personal link that was sent to you. If you can’t find it, any of the hosts can send it again.',
      loading: 'Finding your invitation…',
      loadFail: 'We couldn’t load your invitation just now.',
      tryAgain: 'Try again',
      yes: 'Yes, with joy',
      no: 'Sorry, I can’t come',
      msgLabel: 'A message for the hosts (optional)',
      send: 'Send my reply',
      sending: 'Sending…',
      again: 'Open WhatsApp again',
      pick: 'Please choose yes or no first.',
      fail: 'Your reply didn’t go through. Please try again.',
      doneYes: 'So glad you’re coming',
      doneYesText: 'We can’t wait to see you.',
      doneNo: 'You’ll be missed',
      doneNoText: 'Thank you for letting us know.',
      press: 'Press send in WhatsApp to deliver your reply.',
      change: 'Change my reply'
    }
  };
  var lang = 'en';
  var t = function (k) { return T[lang][k]; };

  var guest = null, loadState = 'none', saved = null;
  var gid = (function () {
    try { if (window.DareesAPI && DareesAPI.guestId) return String(DareesAPI.guestId() || '').trim(); } catch (e) {}
    var get = function (s) { return new URLSearchParams(s.replace(/^[#?]/, '')).get('g') || ''; };
    return (get(location.hash) || get(location.search)).trim();
  })();
  var waUrl = '';
  function goodUrl(u) { return /^(https:\/\/(wa\.me|api\.whatsapp\.com)\/|whatsapp:)/i.test(u || '') ? u : ''; }
  function openWa() { var w = null; try { w = window.open(waUrl, '_blank'); if (w) w.opener = null; } catch (e) {} return !!w; }

  /* Latin names keep Poppins inside the Arabic page */
  function putName(el, name) {
    el.textContent = name;
    el.lang = /[\u0600-\u06ff]/.test(name) ? 'ar' : 'en';
    el.classList.toggle('ar', el.lang === 'ar');
  }
  /* very long names shrink until they fit */
  function fit(el) {
    el.style.fontSize = ''; if (!el.offsetWidth) return;
    var s = parseFloat(getComputedStyle(el).fontSize), n = 0;
    while (n++ < 30 && s > 20 && (el.scrollWidth > el.clientWidth + 1 || el.offsetWidth > el.parentNode.clientWidth + 1 || el.offsetHeight > innerHeight * .24)) { s *= .95; el.style.fontSize = s + 'px'; }
  }
  function fitAll() { if (!guest) return; fit($('dear')); if ($('coverName')) fit($('coverName')); }
  addEventListener('resize', fitAll); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  function clearName(el) { el.removeAttribute('lang'); el.classList.remove('ar', 'long', 'wait', 'generic'); }

  function setLang(l) {
    lang = l; root.lang = l; root.dir = l === 'ar' ? 'rtl' : 'ltr';
    all('[data-i18n]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i18n')); });
    renderActions(); renderGuest(); renderRsvp();
  }

  /* ---------- the flag: unfurls from the pole, then moves in a light breeze ---------- */
  var card = $('invitation'), flagBox = $('flag'), flagImg = flagBox.querySelector('img'), fc = flagBox.querySelector('canvas'), flagOn = true, flagRaf = 0, flagT0 = 0, flagLast = 0;
  function flagFrame(now) {
    flagRaf = 0; if (!flagOn || document.hidden) return;
    if (now - flagLast < 30) { flagRaf = requestAnimationFrame(flagFrame); return; } /* 30 pictures a second is plenty */
    flagLast = now; if (!flagT0) flagT0 = now;
    var dpr = Math.min(devicePixelRatio || 1, 2), W = Math.round(fc.clientWidth * dpr), H = Math.round(fc.clientHeight * dpr);
    if (fc.width !== W || fc.height !== H) { fc.width = W; fc.height = H; }
    var c = fc.getContext('2d'), t = (now - flagT0) / 1000, p = Math.min(1, t / 1.25), open = 1 - Math.pow(1 - p, 3), w = W / 1.12, h = H / 1.2, iw = flagImg.naturalWidth, ih = flagImg.naturalHeight;
    var N = Math.min(iw, Math.round(w / 1.5)), sw = iw / N, x = 0, step = w / N * open;
    c.clearRect(0, 0, W, H);
    for (var i = 0; i < N; i++) {
      var u = i / N, a = u * 6.2 - t * 2.3, amp = h * (.028 + (1 - open) * .09) * Math.min(1, u * 2.2), y = Math.sin(a) * amp, s = Math.cos(a) * Math.min(1, u * 2.2);
      var st = step * (1 - Math.abs(s) * .03);
      var x0 = Math.round(x), x1 = Math.round(x + st); if (x1 <= x0) { x += st; continue; }
      c.drawImage(flagImg, i * sw, 0, sw, ih, x0, h * .1 + y, x1 - x0, h);
      if (s > .05 || s < -.05) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = s > 0 ? 'rgba(40,0,8,' + s * (.2 + (1 - open) * .3) + ')' : 'rgba(255,190,170,' + -s * .1 + ')'; c.fillRect(x0, 0, x1 - x0, H); c.globalCompositeOperation = 'source-over'; }
      x += st;
    }
    flagRaf = requestAnimationFrame(flagFrame);
  }
  function flagWake() { if (!calm && flagBox.classList.contains('live') && flagOn && !document.hidden && !flagRaf) flagRaf = requestAnimationFrame(flagFrame); }
  function flagStart(fast) {
    if (calm || !fc.getContext) return;
    (flagImg.decode ? flagImg.decode() : Promise.resolve()).then(function () { if (fast) flagT0 = performance.now() - 1300; flagBox.classList.add('live'); flagWake(); }).catch(function () {});
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { flagOn = e[0].isIntersecting; flagWake(); }).observe(flagBox);
  document.addEventListener('visibilitychange', flagWake);

  /* ---------- the jewels: spill out of the chest once, then rest exactly where the card has them ---------- */
  var hoard = $('hoard'), jImg = hoard.querySelector('.jewels'), jc = hoard.querySelector('canvas'), spilled = false, finishSpill = null;
  function spill() {
    if (spilled) return; spilled = true;
    fetch('assets/jewels.json').then(function (r) { return r.json(); }).then(function (d) {
      return (jImg.decode ? jImg.decode() : Promise.resolve()).then(function () {
        var dpr = Math.min(devicePixelRatio || 1, 2), W = jc.width = Math.round(jc.clientWidth * dpr), H = jc.height = Math.round(jc.clientHeight * dpr), k = W / d.w, c = jc.getContext('2d'), t0 = 0, end = false;
        var mx = d.chest[0] + d.chest[2] * .36, my = d.chest[1] + d.chest[3] * .42;
        var js = d.j.map(function (b, i) { var x = b[0] + b[2] / 2, y = b[1] + b[3] / 2, far = Math.hypot(x - mx, y - my); return { b: b, x: x, y: y, at: far * .55 + (i * 37 % 100) * 2.2, up: 90 + (i * 53 % 100) * 1.1, spin: (i % 2 ? 1 : -1) * (2 + i % 4) }; });
        hoard.classList.add('spill'); finishSpill = function () { end = true; };
        (function step(now) {
          now = now || performance.now(); if (!t0) t0 = now;
          var T = now - t0, live = false; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
          js.forEach(function (j) {
            var q = end ? 1 : Math.max(0, Math.min(1, (T - j.at) / 720)); if (q < 1) live = true; if (!q) return;
            var x = mx + (j.x - mx) * q, y = my + (j.y - my) * q * q - j.up * 4 * q * (1 - q) * .55, s = Math.min(1, .35 + q * 1.1), b = j.b;
            c.setTransform(k * s, 0, 0, k * s, x * k, y * k); c.rotate((1 - q) * j.spin); c.drawImage(jImg, b[0], b[1], b[2], b[3], -b[2] / 2, -b[3] / 2, b[2], b[3]);
          });
          if (live) requestAnimationFrame(step); else { hoard.classList.remove('spill'); hoard.classList.add('rest'); c.clearRect(0, 0, W, H); }
        })();
      });
    }).catch(function () { hoard.classList.remove('spill'); hoard.classList.add('rest'); });
  }

  /* ---------- opening ---------- */
  var started = false;
  function reveal(fast) {
    if (started) return; started = true;
    card.classList.add('go');
    if (fast || calm) { card.classList.add('now'); hoard.classList.add('rest'); flagStart(true); return; }
    setTimeout(flagStart, 250);
    setTimeout(function () { if ('IntersectionObserver' in window) new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { o.disconnect(); spill(); } }, { threshold: .25 }).observe(hoard); else spill(); }, 1700);
  }
  var cover = $('cover'), covering = true;
  function music() { try { if (window.DareesAudio && window.DareesAudio.start) window.DareesAudio.start(); } catch (e) {} }
  var SKIPS = ['wheel', 'keydown'];
  function leave(quick) {
    if (!covering) return; covering = false; quick = quick || calm;
    cover.classList.add(quick ? 'quick' : 'open');
    if (quick) reveal(true); else reveal();
    setTimeout(function () { cover.remove(); }, quick ? 320 : 1100);
    SKIPS.forEach(function (e) { removeEventListener(e, onSkip); });
  }
  function onSkip(e) {
    if (e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift' || ((e.key === 'Enter' || e.key === ' ') && cover.contains(e.target)))) return;
    if (e.type === 'keydown') music();
    leave(true);
  }
  $('coverOpen').addEventListener('click', function () { music(); leave(false); });
  $('coverSkip').addEventListener('click', function () { music(); leave(true); });
  SKIPS.forEach(function (e) { addEventListener(e, onSkip, { passive: true }); });
  /* a tap while the card is still appearing completes it */
  addEventListener('pointerdown', function () { if (started && !covering && !cover.isConnected) { card.classList.add('now'); if (finishSpill) finishSpill(); } }, { passive: true });

  /* ---------- guest ---------- */
  function renderGuest() {
    var h = $('dear'), dw = $('dearWord'), cn = $('coverName');
    clearName(h); if (cn) clearName(cn);
    $('forOne').hidden = true;
    if (guest) {
      dw.hidden = false; putName(h, guest.name); h.classList.toggle('long', guest.name.length > 14);
      if (cn) { putName(cn, guest.name); cn.classList.toggle('long', guest.name.length > 14); }
      $('forOne').hidden = false;
    } else {
      dw.hidden = true; h.textContent = t('generic'); h.classList.add('generic');
      if (cn) cn.textContent = '';
      if (loadState === 'loading') { h.classList.add('wait'); if (cn) cn.classList.add('wait'); }
    }
  }
  var touched = false, SEEN = 'darees-guest-' + gid;
  function known() {
    var h = null; try { h = JSON.parse(store('localStorage', SEEN)); } catch (e) {}
    if (h && h.name) return h;
    try {
      var b = atob((/[#&]n=([\w-]+)/.exec(location.hash) || [])[1].replace(/-/g, '+').replace(/_/g, '/'));
      var n = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(b, function (c) { return c.charCodeAt(0); })).trim();
      return n && n.length <= 80 ? { name: n } : null;
    } catch (e) { return null; }
  }
  function remember() { if (guest) store('localStorage', SEEN, JSON.stringify({ name: guest.name, saved: saved })); }
  function load() {
    if (!gid) { loadState = 'none'; renderGuest(); renderRsvp(); return; }
    /* his name comes with the link (or from his last visit), so he is greeted at once while the sheet answers */
    var hint = known();
    if (hint) { guest = { name: hint.name }; saved = hint.saved || null; loadState = 'ready'; editing = !saved; fillForm(); }
    else loadState = 'loading';
    renderGuest(); renderRsvp(); fitAll();
    var slow = setTimeout(function () { $('dear').classList.remove('wait'); }, 2500);
    Promise.resolve().then(function () { return window.DareesAPI.getGuest(gid); }).then(function (g) {
      if (!g || !g.name) throw new Error(T.en.needLink);
      var same = guest && guest.name === String(g.name), now = g.status === 'yes' || g.status === 'no' ? { status: g.status, message: String(g.message || '') } : null;
      guest = { name: String(g.name) };
      waUrl = goodUrl(g.whatsappUrl); loadState = 'ready';
      /* never disturb a reply he has already started */
      if (!busy && !touched) { var was = JSON.stringify(saved); saved = now; if (!hint || was !== JSON.stringify(now)) { editing = !saved; fillForm(); } remember(); }
      if (same) return;
      renderGuest(); fitAll();
      [$('dear'), $('coverName')].forEach(function (e) { if (!e) return; e.classList.add('wait'); void e.offsetWidth; e.classList.remove('wait'); });
    }).catch(function (e) {
      if (hint && (!e || e.code !== 'notfound')) return; // no internet for a moment: the name and the form stay
      guest = null; loadState = 'error'; badLink = !!e && e.code === 'notfound'; loadMsg = e instanceof TypeError ? '' : e && e.message; renderGuest(); })
      .then(function () { clearTimeout(slow); renderRsvp(); });
  }

  /* ---------- details ---------- */
  function ampm(hm) {
    var m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); if (!m) return '';
    var h = +m[1] % 24;
    return (h % 12 || 12) + ':' + m[2] + ' ' + (lang === 'ar' ? (h < 12 ? 'صباحاً' : 'مساءً') : (h < 12 ? 'am' : 'pm'));
  }
  function renderActions() {
    var e = cfg.event || {}, act = $('actions'); act.textContent = '';
    if (/^https?:\/\//i.test(e.mapUrl || '')) {
      var m = document.createElement('a'); m.className = 'chip'; m.href = e.mapUrl; m.target = '_blank'; m.rel = 'noopener';
      m.innerHTML = PIN; m.append(t('directions')); act.append(m);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) {
      var c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; c.innerHTML = CAL; c.append(t('calendar')); c.onclick = calendar; act.append(c);
    }
    act.hidden = !act.children.length;
  }
  var PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-4-5-6.500-8-6.500-11.500a6.500 6.500 0 0 1 13 0C18.500 13 16 16 12 21Z"/><circle cx="12" cy="9.500" r="2.300"/></svg>';
  var CAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16v13.500H4ZM4 11h16M8.500 3.500v5M15.500 3.500v5"/></svg>';
  function calendar() {
    var e = cfg.event, d = e.date.split('-').map(Number), esc = function (s) { return String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'); };
    var z = function (x) { return x.toISOString().replace(/[-:]|\.\d+/g, ''); };
    /* Dubai is UTC+4 all year */
    var at = function (hm, add) { var p = hm.split(':').map(Number); return new Date(Date.UTC(d[0], d[1] - 1, d[2] + add, p[0] - 4, p[1])); };
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Darees//Invitation//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:darees-' + e.date + '@invitation', 'DTSTAMP:' + z(new Date())];
    if (ampm(e.time)) {
      L.push('DTSTART:' + z(at(e.time, 0)));
      if (ampm(e.endTime)) L.push('DTEND:' + z(at(e.endTime, at(e.endTime, 0) <= at(e.time, 0) ? 1 : 0)));
    } else L.push('DTSTART;VALUE=DATE:' + e.date.replace(/-/g, ''));
    L.push('SUMMARY:Darees ni Majlis', 'DESCRIPTION:' + esc('Hosted by ' + (cfg.hosts || []).join(', ')));
    if (e.venue) L.push('LOCATION:' + esc(e.venue));
    if (/^https?:/i.test(e.mapUrl || '')) L.push('URL:' + e.mapUrl);
    L.push('END:VEVENT', 'END:VCALENDAR', '');
    var u = URL.createObjectURL(new Blob([L.join('\r\n')], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
    a.href = u; a.download = 'darees.ics'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000);
  }

  /* ---------- reply ---------- */
  var form = $('form'), msg = $('message'), pick = { status: '' }, editing = true, busy = false, loadMsg = '', errKey = '', badLink = false;
  function fillForm() {
    pick = { status: saved ? saved.status : '' };
    msg.value = saved ? saved.message : '';
    all('[name=status]', form).forEach(function (r) { r.checked = r.value === pick.status; });
  }
  function renderRsvp() {
    var ready = loadState === 'ready';
    $('rsvpNote').textContent = loadState === 'none' ? t('needLink') : loadState === 'loading' ? t('loading') : loadState === 'error' ? (lang === 'en' && loadMsg || t(badLink ? 'needLink' : 'loadFail')) : '';
    $('rsvpRetry').hidden = loadState !== 'error' || badLink;
    $('rsvpIntro').hidden = loadState === 'none' || (ready && !editing); $('rsvpTitle').hidden = ready && !editing;
    form.hidden = !(ready && editing); $('done').hidden = !(ready && !editing);
    if (!ready) return;
    count(); setError(errKey);
    form.querySelector('#send span').textContent = t(busy ? 'sending' : 'send');
    if (!editing) {
      var y = saved.status === 'yes';
      $('doneTitle').textContent = t(y ? 'doneYes' : 'doneNo');
      $('doneText').textContent = t(y ? 'doneYesText' : 'doneNoText');
      $('donePress').textContent = t('press'); $('donePress').hidden = $('waAgain').hidden = !waUrl;
      $('doneChest').hidden = !y;
      $('doneMsg').textContent = saved.message; $('doneMsg').hidden = !saved.message; $('doneMsg').dir = 'auto';
    }
  }
  function count() { $('counter').textContent = msg.value.length + ' / 500'; }
  function setError(k) { errKey = k; $('formError').textContent = k ? (T.en[k] ? t(k) : k) : ''; }
  msg.addEventListener('input', function () { touched = true; count(); });
  form.addEventListener('change', function (e) { touched = true; if (e.target.name === 'status') { pick.status = e.target.value; setError(''); } });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return;
    if (!pick.status) return setError('pick');
    var yes = pick.status === 'yes';
    var r = { status: pick.status, men: yes ? 1 : 0, women: 0, message: msg.value.trim().slice(0, 500) };
    busy = true; setError(''); $('send').setAttribute('aria-busy', 'true'); renderRsvp();
    Promise.resolve().then(function () { return window.DareesAPI.reply(gid, r); }).then(function (g) {
      waUrl = goodUrl(g && g.whatsappUrl); if (waUrl) openWa();
      saved = r; editing = false; busy = false; touched = false; remember(); renderRsvp();
      var f = $('doneChest'); f.hidden = r.status !== 'yes'; f.classList.remove('in'); void f.offsetWidth; f.classList.add('in');
      $('done').focus({ preventScroll: true });
      var b = $('done').getBoundingClientRect(); if (b.top < 20 || b.top > innerHeight * .6) scrollTo({ top: scrollY + b.top - innerHeight * .16, behavior: calm ? 'auto' : 'smooth' });
    }).catch(function (x) { busy = false; errKey = lang === 'en' && x && x.message && !(x instanceof TypeError) ? x.message : 'fail'; renderRsvp(); })
      .then(function () { $('send').removeAttribute('aria-busy'); });
  });
  $('change').addEventListener('click', function () { editing = true; fillForm(); renderRsvp(); (form.querySelector(':checked') || form.elements[1]).focus({ preventScroll: true }); });
  $('waAgain').addEventListener('click', function () {
    if (waUrl && !openWa()) location.href = waUrl;
  });
  $('rsvpRetry').addEventListener('click', load);
  addEventListener('hashchange', function () { if (/[#&]g=/.test(location.hash)) location.reload(); });

  /* ---------- reveals ---------- */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
      e.target.classList.add('in'); io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -9% 0px', threshold: .08 }) : null;
  function watch(e) { if (io) io.observe(e); else e.classList.add('in'); }

  all('.rv, .q3').forEach(watch);
  setLang(lang); load();
  window.__dareesReady = true;
})();
