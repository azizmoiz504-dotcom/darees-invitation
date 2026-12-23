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
      coverLine: 'You are invited', coverTap: 'Tap to open', skip: 'Skip', heroWith: 'A happy gathering with', heroNames: 'Mustafa, Abbas & Huzaifa', cue: 'Your invitation',
      dear: 'Dear', generic: 'You are warmly invited',
      inv1: 'Some days feel complete only when the people we care about are in the room.',
      inv2: 'We are holding a Darees and would be so happy to have you with us, to sit together, share the blessings of the gathering and enjoy one another’s company.',
      countsTitle: 'This invitation is for', man: 'man', men: 'men', woman: 'woman', women: 'women',
      hostsTitle: 'Hosted with joy by',
      soonTitle: 'Details coming soon', soonNote: 'We are still choosing the day and the place. They will open here on this page, so please keep your link.',
      setTitle: 'When and where', partNote: 'The rest will open here soon, so please keep your link.', fullNote: 'We can’t wait to see you.',
      date: 'Date', time: 'Time', venue: 'Place', directions: 'Directions', calendar: 'Add to calendar', soonCal: 'The date will be shared soon. Then this button saves it to your calendar.', soonMap: 'The place will be shared soon. Then this button opens the map.', until: 'until',
      rsvpTitle: 'Will you join us?', rsvpIntro: 'A quick reply helps us prepare for everyone.',
      needLink: 'To reply, please open the personal link that was sent to you. If you can’t find it, any of the hosts can send it again.',
      loading: 'Finding your invitation…', loadFail: 'We couldn’t load your invitation just now.', tryAgain: 'Try again',
      yes: 'Yes, with joy', no: 'Sorry, I can’t come', menComing: 'Men', womenComing: 'Women', upTo: 'up to {n}', less: 'Fewer', more: 'More',
      msgLabel: 'A message for the hosts (optional)', send: 'Send reply on WhatsApp', sending: 'Opening WhatsApp…', again: 'Open WhatsApp again',
      pick: 'Please choose yes or no first.', atLeast: 'Please add at least one person who is coming.', fail: 'Your reply didn’t go through. Please try again.',
      doneYes: 'So glad you’re coming', doneYesText: 'Coming: {c}.', doneNo: 'You’ll be missed', doneNoText: 'Thank you for letting us know.', press: 'Press send in WhatsApp to deliver your reply.',
      and: ' and ', change: 'Change my reply',
      thanks: 'Thank you for being part of our happiness.', love: 'With love,', emblem: 'Mustafa, Abbas and Huzaifa, inside a wreath of flowers'
    },
    ar: {
      coverLine: 'أنتم مدعوون', coverTap: 'اضغط للفتح', skip: 'تخطي', heroWith: 'لقاء سعيد مع', heroNames: 'مصطفى وعباس وحذيفة', cue: 'دعوتكم',
      dear: 'إلى', generic: 'يسعدنا أن ندعوكم',
      inv1: 'بعض الأيام لا تكتمل فرحتها إلا بحضور من نحب.',
      inv2: 'نقيم دريساً ويسعدنا كثيراً أن تكونوا معنا، لنجتمع ونتشارك بركة المجلس وفرحة اللقاء.',
      countsTitle: 'هذه الدعوة لعدد', man: 'رجال', men: 'رجال', woman: 'نساء', women: 'نساء',
      hostsTitle: 'يستضيفكم بكل سرور',
      soonTitle: 'التفاصيل قريباً', soonNote: 'ما زلنا نختار اليوم والمكان. ستظهر التفاصيل في هذه الصفحة، فاحتفظوا بالرابط من فضلكم.',
      setTitle: 'الموعد والمكان', partNote: 'ستظهر بقية التفاصيل هنا قريباً، فاحتفظوا بالرابط من فضلكم.', fullNote: 'نتطلع إلى لقائكم.',
      date: 'التاريخ', time: 'الوقت', venue: 'المكان', directions: 'الاتجاهات', calendar: 'أضف إلى التقويم', soonCal: 'سيُعلن الموعد قريباً، وعندها يحفظه هذا الزر في تقويمك.', soonMap: 'سيُعلن المكان قريباً، وعندها يفتح هذا الزر الخريطة.', until: 'حتى',
      rsvpTitle: 'هل ستشاركوننا الفرحة؟', rsvpIntro: 'ردكم يساعدنا على الاستعداد لاستقبال الجميع.',
      needLink: 'للرد على الدعوة، افتحوا الرابط الشخصي الذي أرسل إليكم. وإن لم تجدوه، يمكن لأي من المضيفين إرساله مرة أخرى.',
      loading: 'نبحث عن دعوتكم…', loadFail: 'تعذر تحميل دعوتكم الآن.', tryAgain: 'حاول مرة أخرى',
      yes: 'نعم، بكل سرور', no: 'أعتذر عن الحضور', menComing: 'الرجال', womenComing: 'النساء', upTo: 'حتى {n}', less: 'أقل', more: 'أكثر',
      msgLabel: 'رسالة إلى المضيفين (اختياري)', send: 'أرسل الرد عبر واتساب', sending: 'جارٍ فتح واتساب…', again: 'افتح واتساب مرة أخرى',
      pick: 'اختاروا نعم أو لا أولاً من فضلكم.', atLeast: 'أضيفوا شخصاً واحداً على الأقل من فضلكم.', fail: 'لم يصل ردكم. حاولوا مرة أخرى من فضلكم.',
      doneYes: 'سعداء بحضوركم', doneYesText: 'الحضور: {c}.', doneNo: 'سنفتقدكم', doneNoText: 'شكراً لإخبارنا.', press: 'اضغطوا زر الإرسال في واتساب ليصلنا ردكم.',
      and: '، ', change: 'تغيير الرد',
      thanks: 'شكراً لأنكم جزء من فرحتنا.', love: 'مع المحبة،', emblem: 'مصطفى وعباس وحذيفة داخل إكليل من الزهور'
    }
  };
  var lang = store('localStorage', 'darees-lang') === 'ar' ? 'ar' : 'en';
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
  function clearName(el) { el.removeAttribute('lang'); el.classList.remove('ar', 'long', 'wait'); }

  function setLang(l) {
    lang = l; root.lang = l; root.dir = l === 'ar' ? 'rtl' : 'ltr';
    all('[data-i18n]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i18n')); });
    var b = $('lang'); b.textContent = l === 'ar' ? 'English' : 'العربية'; b.lang = l === 'ar' ? 'en' : 'ar';
    $('emblem').setAttribute('aria-label', t('emblem'));
    renderDetails(); renderGuest(); renderRsvp();
  }

  /* ---------- small line drawings (outline, then colour) ---------- */
  function P(d, fill, i, op) {
    return (fill ? '<path class="fl" style="--i:' + i + '" fill="' + fill + '"' + (op ? ' fill-opacity="' + op + '"' : '') + ' d="' + d + '"/>' : '') +
      '<path class="ln" pathLength="1" style="--i:' + i + '" d="' + d + '"/>';
  }
  function G(x, y, r, s, inner) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + s + ')">' + inner + '</g>'; }
  var LEAF = 'M0 0C-11-9-13-27 0-46 13-27 11-9 0 0Z', VEIN = 'M0 0C1-14 0-26 0-40M0-14l-6-6M0-14l6-6M0-24l-5-6M0-24l5-6';
  function leaf(x, y, r, s, i, c) { return G(x, y, r, s, P(LEAF, c || '#a3ad84', i, .85) + P(VEIN, '', i + 2)); }
  function star(x, y, r, s, i, c) {
    var o = '', k; for (k = 0; k < 5; k++) o += G(0, 0, k * 72, 1, P('M0-5C-15-15-15-32 0-54 15-32 15-15 0-5Z', c, i + k) + P('M0-12C1-22 0-30 0-42M-4-18c-2-6-2-10-2-15M4-18c2-6 2-10 2-15', '', i + k + 4));
    for (k = 0; k < 5; k++) o += G(0, 0, k * 72 + 36, 1, P('M0 0V-13M-2-15a2 2 0 1 0 4 0a2 2 0 1 0-4 0', '#e7cf94', i + 10));
    return G(x, y, r, s, o + P('M-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z', '#e7cf94', i + 9));
  }
  function rose(x, y, r, s, i, c, c2) {
    var o = '', k, pt = function (R, w) { return 'M0-4C-' + w + '-' + R * .3 + '-' + w * 1.05 + '-' + R * .86 + '-' + w * .38 + '-' + R + 'Q0-' + R * .9 + ' ' + w * .38 + '-' + R + 'C' + w * 1.05 + '-' + R * .86 + ' ' + w + '-' + R * .3 + ' 0-4Z'; };
    for (k = 0; k < 6; k++) o += G(0, 0, k * 60, 1, P(pt(58, 36), c, i + k));
    for (k = 0; k < 5; k++) o += G(0, 0, k * 72 + 30, 1, P(pt(42, 28), c2, i + 5 + k));
    for (k = 0; k < 4; k++) o += G(0, 0, k * 90 + 12, 1, P(pt(27, 20), c, i + 9 + k));
    o += P('M-9 2C-10-9 6-13 10-3 12 7-2 13-7 5-9-2 0-8 4-2 6 3-1 6-3 2', '', i + 13);
    return G(x, y, r, s, o);
  }
  function svg(vb, inner) { return '<svg viewBox="' + vb + '" aria-hidden="true">' + inner + '</svg>'; }
  function sprig(c) {
    var o = P('M58 192C74 150 92 100 146 30', '', 0), L = [[64, 176, -62, .95], [70, 160, 78, 1.05], [76, 146, -48, 1.15], [84, 127, 88, 1.15], [93, 110, -40, 1.1], [102, 93, 92, 1.05], [112, 77, -30, .95], [123, 60, 94, .85], [131, 49, -22, .75], [145, 31, 38, .8]];
    L.forEach(function (l, k) { o += leaf(l[0], l[1], l[2], l[3], 2 + k * 2, k % 3 ? c : '#a3ad84'); });
    return o;
  }
  var FLOWER = {
    rose: function () { return svg('0 0 200 200', leaf(62, 130, -122, 1.35, 8) + leaf(80, 150, -160, 1.2, 10) + leaf(140, 128, 118, 1.35, 9) + leaf(136, 62, 52, 1.1, 11) + rose(100, 96, 0, 1.12, 0, '#e39a9a', '#d07f83')); },
    star: function () {
      return svg('0 0 200 200', P('M100 190C96 150 92 130 84 92M97 160C112 140 130 134 148 128M95 146C78 142 58 142 44 150', '', 0) + leaf(98, 172, 62, 1, 6) + leaf(97, 164, -70, 1.05, 7) +
        star(82, 70, -8, 1.1, 2, '#a48fc6') + star(152, 122, 24, .68, 8, '#8f78b5') + star(38, 150, -20, .52, 10, '#bba9d6'));
    },
    sprig: function () { return svg('0 0 200 200', sprig('#8d9a6b')); }
  };
  /* closed bud = not decided yet; open flower = known */
  function bud(c, c2, lean) {
    return svg('0 0 120 190', '<g transform="translate(' + (lean < 0 ? '120 0) scale(-1 1' : '0 0') + ')">' + P('M52 188C48 150 54 118 64 84', '', 0) + leaf(50, 158, -56, 1.05, 4) + leaf(53, 136, 62, .95, 6) +
      G(66, 82, 10, 1.05, P('M0 0C-22-8-24-38-2-64 24-40 22-8 0 0Z', c, 6) + P('M0 0C-10-14-12-40-2-64M0 0C16-14 16-34 6-54', '', 8) + P('M0 4C-14 0-20-12-19-26-12-18-7-15-3-4-2-16 0-22 3-28 5-18 6-10 5-4 9-14 14-18 20-24 20-10 14 0 0 4Z', '#a3ad84', 9)) + '</g>');
  }
  function open(kind) {
    var stem = P('M52 188C48 150 54 118 62 80', '', 0) + leaf(50, 158, -56, 1.05, 4) + leaf(53, 136, 62, .95, 6);
    return svg('0 0 120 190', stem + (kind === 1 ? star(62, 62, 8, 1, 3, '#a48fc6') : rose(62, 62, 0, .92, 3, kind ? '#f3b0a6' : '#e39a9a', kind ? '#f6d9d1' : '#d07f83')));
  }

  /* ---------- fast stroke drawing: one canvas, only new ink is added each frame ---------- */
  function parse(data) {
    return (Array.isArray(data) ? data : data.strokes || []).map(function (s) {
      if (typeof s === 'string') return { d: s, l: 0 };
      if (!Array.isArray(s)) return { d: s.d, l: +s.length || +s.l || 0 };
      var i = s.findIndex(function (x) { return typeof x === 'string'; });
      return { d: s[i], l: +s[i + 1] || 0 };
    }).filter(function (s) { return s.d; });
  }
  function firstPoint(d) { var m = d.match(/-?\d*\.?\d+/g) || [0, 0]; return [+m[0], +m[1]]; }
  var live = [];
  function inkDrawing(canvas, strokes, opt) {
    var w = canvas.offsetWidth, h = canvas.offsetHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    var c = canvas.getContext('2d'), k = canvas.width / opt.vw, finish = false, start = 0;
    if (!k) return Promise.resolve();
    c.setTransform(k, 0, 0, canvas.height / opt.vh, 0, 0);
    c.strokeStyle = opt.color; c.lineWidth = opt.width / (k / dpr); c.lineJoin = 'round'; c.lineCap = 'butt';
    var probe = document.createElementNS(NS, 'path');
    var items = strokes.map(function (s) {
      var l = s.l; if (!l) { probe.setAttribute('d', s.d); l = probe.getTotalLength(); }
      return { p: new Path2D(s.d), l: l, at: Math.max(0, Math.min(1, opt.delayOf(s))) * .66, done: 0 };
    });
    return new Promise(function (ok) {
      function frame(now) {
        if (!start) start = now;
        var q = finish || calm ? 1 : Math.min(1, (now - start) / opt.time);
        items.forEach(function (s) {
          if (s.done >= s.l) return;
          var u = Math.max(0, Math.min(1, (q - s.at) / .34)), to = q === 1 ? s.l : s.l * (1 - Math.pow(1 - u, 2));
          if (to <= s.done) return;
          var from = Math.max(0, s.done - .6);
          if (to >= s.l && from === 0) c.setLineDash([]); else { c.setLineDash([to - from, s.l * 2 + 10]); c.lineDashOffset = -from; }
          c.stroke(s.p); s.done = to;
        });
        if (q < 1) requestAnimationFrame(frame); else ok();
      }
      requestAnimationFrame(frame);
      live.push(function () { finish = true; });
    });
  }
  var NS = 'http://www.w3.org/2000/svg';
  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  var vineData = getJSON('assets/vine.json').then(function (v) { return { w: v.w || 350, h: v.h || 1000, s: parse(v) }; }).catch(function () { return null; });
  function drawVine(canvas, time) {
    return vineData.then(function (v) {
      if (!v || !canvas.isConnected) return;
      canvas.style.aspectRatio = v.w + '/' + v.h;
      return inkDrawing(canvas, v.s, { vw: v.w, vh: v.h, color: '#e7cf94', width: .9, time: time, delayOf: function (s) { return 1 - firstPoint(s.d)[1] / v.h; } });
    });
  }

  /* ---------- emblem ---------- */
  var emblem = $('emblem'), wreath = emblem.querySelector('.emblem-wreath'), lines = emblem.querySelector('.emblem-lines'), shine = emblem.querySelector('.emblem-shine');
  var emblemStarted = false;
  var wreathData = getJSON('assets/emblem.json').then(parse).catch(function () { return null; });
  function bloomWreath(fast) {
    if (wreath.classList.contains('bloom') || wreath.classList.contains('full')) return;
    lines.classList.add('done');
    if (fast || calm) { wreath.classList.add('full'); return; }
    wreath.classList.add('bloom');
    wreath.addEventListener('animationend', function () { wreath.classList.add('full'); shine.classList.add('go'); }, { once: true });
    shine.addEventListener('animationend', function () { shine.remove(); });
  }
  function startEmblem(fast) {
    if (emblemStarted) return; emblemStarted = true;
    var safety = setTimeout(function () { bloomWreath(); }, 1500);
    if (fast || calm) { clearTimeout(safety); bloomWreath(true); }
    else wreathData.then(function (s) {
      if (!s || wreath.classList.contains('bloom')) return;
      clearTimeout(safety);
      setTimeout(function () { bloomWreath(); }, 1050);
      return inkDrawing(lines, s, { vw: 1000, vh: 1000, color: '#c39b48', width: 1, time: 1700, delayOf: function (o) {
        var p = firstPoint(o.d), a = Math.atan2(p[1] - 500, p[0] - 500), d = Math.abs(a - Math.PI * .75); if (d > Math.PI) d = Math.PI * 2 - d;
        return d / Math.PI;
      } });
    });
  }

  /* ---------- opening ---------- */
  var cover = $('cover'), covering = !root.classList.contains('seen') && !calm, coverTimer;
  function music() { try { if (window.DareesAudio && window.DareesAudio.start) window.DareesAudio.start(); } catch (e) {} }
  var SKIPS = ['wheel', 'keydown'];
  function leave(quick) {
    if (!covering) return; covering = false; clearTimeout(coverTimer);
    store('sessionStorage', 'darees-open', '1');
    cover.classList.add(quick ? 'quick' : 'open');
    if (quick) startEmblem(true); else setTimeout(startEmblem, 420);
    setTimeout(function () { root.classList.add('seen'); cover.remove(); }, quick ? 320 : 1250);
    SKIPS.forEach(function (e) { removeEventListener(e, onSkip); });
  }
  function onSkip(e) {
    if (e.type === 'keydown' && (e.key === 'Tab' || e.key === 'Shift' || ((e.key === 'Enter' || e.key === ' ') && cover.contains(e.target)))) return;
    if (e.type === 'keydown') music();
    leave(true);
  }
  if (covering) {
    $('coverOpen').addEventListener('click', function () { music(); leave(false); });
    $('coverSkip').addEventListener('click', function () { music(); leave(true); });
    SKIPS.forEach(function (e) { addEventListener(e, onSkip, { passive: true }); });
    all('canvas.cover-vine').forEach(function (c) { drawVine(c, 1900); });
  } else { cover.remove(); startEmblem(); }
  /* a tap while the emblem is still drawing completes it */
  addEventListener('pointerdown', function () { if (emblemStarted) { live.forEach(function (f) { f(); }); live = []; } }, { passive: true });

  /* ---------- guest ---------- */
  function renderGuest() {
    var h = $('dear'), dw = $('dearWord'), cn = $('coverName');
    clearName(h); if (cn) clearName(cn);
    $('counts').hidden = true;
    if (guest) {
      dw.hidden = false; putName(h, guest.name); h.classList.toggle('long', guest.name.length > 20);
      if (cn) putName(cn, guest.name);
      var row = $('countsRow'); row.textContent = '';
      [['men', 'man'], ['women', 'woman']].forEach(function (k) {
        var n = guest[k[0]]; if (!n) return;
        var d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
        d.className = 'count'; b.textContent = n; s.textContent = t(n === 1 ? k[1] : k[0]); d.append(b, s); row.append(d);
      });
      $('counts').hidden = !row.children.length;
    } else {
      dw.hidden = true; h.textContent = t('generic');
      if (cn) cn.textContent = '';
      if (loadState === 'loading') { h.classList.add('wait'); if (cn) cn.classList.add('wait'); }
    }
  }
  function num(v) { v = Math.floor(+v); return v > 0 ? v : 0; }
  function load() {
    if (!gid) { loadState = 'none'; renderGuest(); renderRsvp(); return; }
    loadState = 'loading'; renderGuest(); renderRsvp();
    var slow = setTimeout(function () { $('dear').classList.remove('wait'); }, 2500);
    Promise.resolve().then(function () { return window.DareesAPI.getGuest(gid); }).then(function (g) {
      if (!g || !g.name) throw new Error(T.en.needLink);
      guest = { name: String(g.name), men: num(g.men), women: num(g.women) };
      waUrl = goodUrl(g.whatsappUrl);
      if (g.status === 'yes' || g.status === 'no') saved = { status: g.status, men: Math.min(num(g.menComing), guest.men), women: Math.min(num(g.womenComing), guest.women), message: String(g.message || '') };
      loadState = 'ready'; editing = !saved; fillForm(); renderGuest();
      [$('dear'), $('coverName')].forEach(function (e) { if (!e) return; e.classList.add('wait'); void e.offsetWidth; e.classList.remove('wait'); });
    }).catch(function (e) { loadState = 'error'; badLink = !!e && e.code === 'notfound'; loadMsg = e instanceof TypeError ? '' : e && e.message; renderGuest(); })
      .then(function () { clearTimeout(slow); renderRsvp(); });
  }

  /* ---------- details ---------- */
  function ampm(hm) {
    var m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); if (!m) return '';
    var h = +m[1] % 24;
    return (h % 12 || 12) + ':' + m[2] + ' ' + (lang === 'ar' ? (h < 12 ? 'صباحاً' : 'مساءً') : (h < 12 ? 'am' : 'pm'));
  }
  function renderDetails() {
    var e = cfg.event || {}, dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date || ''), tm = ampm(e.time), venue = (e.venue || '').trim(), box = $('facts');
    var dt = '', sub = '';
    if (dm) dt = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+dm[1], dm[2] - 1, +dm[3])));
    if (dm && e.hijri) sub = String(e.hijri);
    var tsub = tm && ampm(e.endTime) ? t('until') + ' ' + ampm(e.endTime) : '';
    var rows = [['date', dt, sub, bud('#e39a9a', '', 1), 0], ['time', tm, tsub, bud('#a48fc6', '', -1), 1], ['venue', venue, '', bud('#f3b0a6', '', 1), 2]];
    var known = rows.filter(function (r) { return r[1]; }).length;
    $('detailsTitle').textContent = t(known ? 'setTitle' : 'soonTitle');
    $('detailsNote').textContent = t(known === 3 ? 'fullNote' : known ? 'partNote' : 'soonNote');
    box.classList.toggle('known', !!known);
    var seen = !!box.querySelector('.draw.in'); box.textContent = '';
    rows.forEach(function (r) {
      var d = document.createElement('div'), f = document.createElement('dd'), a = document.createElement('dt'), b = document.createElement('dd');
      d.className = 'fact'; f.className = 'draw' + (seen ? ' in' : ''); f.setAttribute('aria-hidden', 'true'); f.innerHTML = r[1] ? open(r[4]) : r[3];
      a.textContent = t(r[0]);
      if (r[1]) { b.textContent = r[1]; if (r[2]) { var s = document.createElement('small'); s.textContent = r[2]; b.append(s); } }
      else { b.className = known ? '' : 'sr'; b.textContent = known ? (lang === 'ar' ? 'قريباً' : 'Coming soon') : t('soonTitle'); }
      d.append(f, a, b); box.append(d); if (!seen) watch(f);
    });
    var act = $('factsActions'); act.textContent = '';
    if (/^https?:\/\//i.test(e.mapUrl || '')) {
      var m = document.createElement('a'); m.className = 'btn btn-solid'; m.href = e.mapUrl; m.target = '_blank'; m.rel = 'noopener';
      m.innerHTML = PIN; m.append(t('directions')); act.append(m);
    }
    if (!act.children.length) {
      var ds = document.createElement('button'); ds.type = 'button'; ds.className = 'btn btn-line soon';
      ds.innerHTML = PIN; ds.append(t('directions')); ds.onclick = function () { hint('soonMap'); }; act.append(ds);
    }
    var c = document.createElement('button'); c.type = 'button'; c.className = 'btn btn-line' + (dm ? '' : ' soon');
    c.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16v13.500H4ZM4 11h16M8.500 3.500v5M15.500 3.500v5"/></svg>'; c.append(t('calendar'));
    c.onclick = dm ? calendar : function () { hint('soonCal'); }; act.append(c);
    $('factsHint').textContent = '';
    act.hidden = !act.children.length;
  }
  var PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-4-5-6.500-8-6.500-11.500a6.500 6.500 0 0 1 13 0C18.500 13 16 16 12 21Z"/><circle cx="12" cy="9.500" r="2.300"/></svg>';
  function hint(k) { var p = $('factsHint'); p.textContent = t(k); p.classList.remove('show'); void p.offsetWidth; p.classList.add('show'); }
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
    L.push('SUMMARY:Darees', 'DESCRIPTION:' + esc('Hosted by Mustafa Nakhuda, Abbas Bhikapurwala and Huzaifa Rampurwala'));
    if (e.venue) L.push('LOCATION:' + esc(e.venue));
    if (/^https?:/i.test(e.mapUrl || '')) L.push('URL:' + e.mapUrl);
    L.push('END:VEVENT', 'END:VCALENDAR', '');
    var u = URL.createObjectURL(new Blob([L.join('\r\n')], { type: 'text/calendar;charset=utf-8' })), a = document.createElement('a');
    a.href = u; a.download = 'darees.ics'; document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000);
  }

  /* ---------- reply ---------- */
  var form = $('form'), msg = $('message'), pick = { status: '', men: 0, women: 0 }, editing = true, busy = false, loadMsg = '', errKey = '', badLink = false;
  function fillForm() {
    pick = saved ? { status: saved.status, men: saved.men, women: saved.women } : { status: '', men: guest.men, women: guest.women };
    if (pick.status === 'no') { pick.men = guest.men; pick.women = guest.women; }
    msg.value = saved ? saved.message : '';
    all('[name=status]', form).forEach(function (r) { r.checked = r.value === pick.status; });
  }
  function people(p) {
    var o = [];
    if (lang === 'ar') { if (p.men) o.push(t('menComing') + ': ' + p.men); if (p.women) o.push(t('womenComing') + ': ' + p.women); }
    else { if (p.men) o.push(p.men + ' ' + t(p.men === 1 ? 'man' : 'men')); if (p.women) o.push(p.women + ' ' + t(p.women === 1 ? 'woman' : 'women')); }
    return o.join(t('and'));
  }
  function renderRsvp() {
    var ready = loadState === 'ready';
    $('rsvpNote').textContent = loadState === 'none' ? t('needLink') : loadState === 'loading' ? t('loading') : loadState === 'error' ? (lang === 'en' && loadMsg || t(badLink ? 'needLink' : 'loadFail')) : '';
    $('rsvpRetry').hidden = loadState !== 'error' || badLink;
    $('rsvpIntro').hidden = loadState === 'none';
    form.hidden = !(ready && editing); $('done').hidden = !(ready && !editing);
    if (!ready) return;
    steps(); count(); setError(errKey);
    form.querySelector('#send span').textContent = t(busy ? 'sending' : 'send');
    if (!editing) {
      var y = saved.status === 'yes';
      $('doneTitle').textContent = t(y ? 'doneYes' : 'doneNo');
      $('doneText').textContent = t(y ? 'doneYesText' : 'doneNoText').replace('{c}', people(saved));
      $('donePress').textContent = t('press'); $('donePress').hidden = $('waAgain').hidden = !waUrl;
      $('doneMsg').textContent = saved.message; $('doneMsg').hidden = !saved.message; $('doneMsg').dir = 'auto';
    }
  }
  function steps() {
    var box = $('steps'); box.hidden = pick.status !== 'yes'; box.textContent = '';
    [['men', 'menComing'], ['women', 'womenComing']].forEach(function (k) {
      var max = guest[k[0]]; if (!max) return;
      var row = document.createElement('div'), lab = document.createElement('span'), sm = document.createElement('small'), st = document.createElement('div'), out = document.createElement('output');
      row.className = 'step'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', t(k[1]));
      lab.className = 'step-label'; lab.textContent = t(k[1]); sm.textContent = t('upTo').replace('{n}', max); lab.append(sm);
      st.className = 'stepper'; out.textContent = pick[k[0]];
      var mk = function (by) {
        var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', t(k[1]) + ': ' + t(by < 0 ? 'less' : 'more'));
        b.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 9h14' + (by > 0 ? 'M9 2v14' : '') + '"/></svg>';
        b.onclick = function () { var v = pick[k[0]] + by; if (v < 0 || v > max || busy) return; pick[k[0]] = v; out.textContent = v; ends(); setError(''); };
        return b;
      };
      var a = mk(-1), z = mk(1);
      function ends() { a.setAttribute('aria-disabled', pick[k[0]] <= 0); z.setAttribute('aria-disabled', pick[k[0]] >= max); }
      ends(); st.append(a, out, z); row.append(lab, st); box.append(row);
    });
  }
  function count() { $('counter').textContent = msg.value.length + ' / 500'; }
  function setError(k) { errKey = k; $('formError').textContent = k ? (T.en[k] ? t(k) : k) : ''; }
  msg.addEventListener('input', count);
  form.addEventListener('change', function (e) { if (e.target.name === 'status') { pick.status = e.target.value; setError(''); steps(); } });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return;
    if (!pick.status) return setError('pick');
    var yes = pick.status === 'yes';
    if (yes && !(pick.men + pick.women)) return setError('atLeast');
    var r = { status: pick.status, men: yes ? pick.men : 0, women: yes ? pick.women : 0, message: msg.value.trim().slice(0, 500) };
    busy = true; setError(''); $('send').setAttribute('aria-busy', 'true'); renderRsvp();
    Promise.resolve().then(function () { return window.DareesAPI.reply(gid, r); }).then(function (g) {
      waUrl = goodUrl(g && g.whatsappUrl); if (waUrl) openWa();
      saved = r; editing = false; busy = false; renderRsvp();
      var f = $('doneFlower'); f.classList.remove('in'); f.innerHTML = r.status === 'yes' ? FLOWER.rose() : FLOWER.sprig(); void f.offsetWidth; f.classList.add('in');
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
      all('.draw', e.target).forEach(function (d) { d.classList.add('in'); });
    });
  }, { rootMargin: '0px 0px -9% 0px', threshold: .08 }) : null;
  function watch(e) { if (io) io.observe(e); else e.classList.add('in'); }

  all('[data-flower]').forEach(function (e) { e.innerHTML = FLOWER[e.getAttribute('data-flower')](); if (!io) e.classList.add('in'); });
  $('doneFlower').innerHTML = FLOWER.rose(); $('doneFlower').classList.add('in');
  all('.rv').forEach(watch);
  $('lang').addEventListener('click', function () { var l = lang === 'en' ? 'ar' : 'en'; store('localStorage', 'darees-lang', l); setLang(l); });
  setLang(lang); load();
  window.__dareesReady = true;

  /* closing vines draw when they come into view */
  var foot = $('closing'), footDone = false;
  function footVines() { if (footDone) return; footDone = true; all('canvas.closing-vine').forEach(function (c) { drawVine(c, 2600); }); }
  if (io) new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); footVines(); } }, { threshold: .15 }).observe(foot); else footVines();

  all('.vine img').forEach(function (i) {
    var set = function () { if (i.naturalWidth) i.parentNode.style.setProperty('--vine-ar', i.naturalWidth / i.naturalHeight); };
    if (i.complete) set(); i.addEventListener('load', set);
  });
  all('img').forEach(function (i) { i.addEventListener('error', function () { i.style.visibility = 'hidden'; }); if (i.complete && !i.naturalWidth && i.loading !== 'lazy') i.style.visibility = 'hidden'; });

  /* ---------- hero depth + petals ---------- */
  if (calm) return;
  var hero = $('hero'), vl = hero.querySelector('.vine-l'), vr = hero.querySelector('.vine-r'), tick = false, heroOn = true;
  addEventListener('scroll', function () {
    if (tick || !heroOn) return; tick = true;
    requestAnimationFrame(function () { tick = false; var y = Math.max(0, scrollY); vl.style.transform = 'translate3d(0,' + y * -.02 + 'px,0)'; vr.style.transform = 'translate3d(0,' + y * (innerWidth < 960 ? -.02 : -.06) + 'px,0)'; });
  }, { passive: true });

  var pc = $('petals'), cx = pc.getContext('2d'), ps = [], imgs = [], raf = 0, W, H, D, last = 0;
  function size() { D = Math.min(devicePixelRatio || 1, 2); W = pc.clientWidth; H = pc.clientHeight; pc.width = W * D; pc.height = H * D; }
  function petal(first) { return { im: Math.random() * 6 | 0, x: Math.random() * W, y: first ? Math.random() * H : -40, s: 13 + Math.random() * 13, v: 11 + Math.random() * 13, a: Math.random() * 6, w: .15 + Math.random() * .3, p: Math.random() * 6, o: 0 }; }
  function drift(now) {
    raf = 0; if (!heroOn || document.hidden) return;
    var dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
    ps.forEach(function (p, i) {
      p.y += p.v * dt; p.p += dt * .7; p.a += p.w * dt; p.x += Math.sin(p.p) * 9 * dt; p.o = Math.min(.8, p.o + dt * .4);
      if (p.y > H + 40) ps[i] = petal();
      var im = imgs[p.im]; if (!im || !im.naturalWidth) return;
      var h = p.s * im.naturalHeight / im.naturalWidth;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, .7 + .3 * Math.cos(p.p * .8)); cx.globalAlpha = p.o; cx.drawImage(im, -p.s / 2, -h / 2, p.s, h); cx.restore();
    });
    raf = requestAnimationFrame(drift);
  }
  function wake() { if (!raf && heroOn && !document.hidden && ps.length) { last = performance.now(); raf = requestAnimationFrame(drift); } }
  setTimeout(function () {
    for (var i = 1; i < 7; i++) { var im = new Image(); im.src = 'assets/petal-' + i + '.webp'; imgs.push(im); }
    size(); for (i = 0; i < (W < 700 ? 6 : 8); i++) ps.push(petal(true)); wake();
  }, covering ? 3200 : 1500);
  addEventListener('resize', function () { if (ps.length && (pc.clientWidth !== W || Math.abs(pc.clientHeight - H) > 120)) size(); });
  document.addEventListener('visibilitychange', wake);
  if (io) new IntersectionObserver(function (e) { heroOn = e[0].isIntersecting; wake(); }).observe(hero);
})();
