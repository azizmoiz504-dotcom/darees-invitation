/* Mini music player for the invitation: play or pause, mute, progress, tuck away.
   Nothing plays until a guest taps. Call DareesAudio.start() inside the tap that opens the invitation.
   With DAREES.audio.file set, there is no video at all. Otherwise the song comes from YouTube, whose own
   player sits in its place at the foot of the page (YouTube does not allow it to be hidden). */
(function () {
  'use strict';
  if (window.DareesAudio) return;

  var TIMEOUT = 8000, BLOCKED_AFTER = 4000;
  var cfg = (window.DAREES && window.DAREES.audio) || {};
  var TEXT = {
    en: { region: 'Music player', show: 'Show music player', hide: 'Tuck away the music player', play: 'Play', pause: 'Pause', mute: 'Mute', unmute: 'Turn sound on',
      loading: 'Loading…', tap: 'Tap play once more', fail: 'The music could not load. Tap to try again.', video: 'YouTube video player', music: 'Music' },
    ar: { region: 'مشغل الموسيقى', show: 'إظهار مشغل الموسيقى', hide: 'إخفاء مشغل الموسيقى', play: 'تشغيل', pause: 'إيقاف مؤقت', mute: 'كتم الصوت', unmute: 'تشغيل الصوت',
      loading: 'جارٍ التحميل…', tap: 'اضغط زر التشغيل مرة أخرى', fail: 'تعذّر تحميل الموسيقى. اضغط للمحاولة مرة أخرى.', video: 'مشغل فيديو يوتيوب', music: 'الموسيقى' }
  };
  function svg(c, d) { return '<svg class="' + c + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    play: svg('i-play', '<path class="s" d="M8 5.200v13.600l11-6.800z"/>'), pause: svg('i-pause', '<path class="s" d="M7 5h3.600v14H7zM13.400 5H17v14h-3.600z"/>'),
    on: svg('i-on', '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>'),
    off: svg('i-off', '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5"/>'),
    hide: svg('', '<path d="M6 9.500l6 6 6-6"/>'), note: svg('', '<path d="M9 17.500V5.800l10-2v11.700"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>')
  };
  var root, bar, pill, playBtn, muteBtn, hideBtn, line, fill, spot, frame, note;
  var state = 'ready', shown = false, muted = false, wanted = false, tries = 0; // ready | loading | playing | paused | tap | fail
  var player = null, playerReady = false, audio = null, session = 0, timer = 0, fade = 0, apiPromise = null;
  var title = cfg.title || 'Gair E Madhe Shahe Deen (Instrumental)', credit = cfg.credit || 'Bulbul Production';

  function videoId() { var id = String(cfg.youtubeId || ''); return /^[\w-]{11}$/.test(id) ? id : '_SFJaart6Zs'; }
  function t() { return /^ar/i.test(document.documentElement.lang) ? TEXT.ar : TEXT.en; }
  function render() {
    if (!root) return;
    var s = t(), busy = state === 'playing' || state === 'loading';
    root.setAttribute('data-state', state);
    root.classList.toggle('is-open', shown); root.classList.toggle('is-muted', muted);
    bar.setAttribute('aria-label', s.region); pill.setAttribute('aria-label', s.show); hideBtn.setAttribute('aria-label', s.hide);
    playBtn.setAttribute('aria-label', busy ? s.pause : s.play); playBtn.classList.toggle('is-on', busy);
    muteBtn.setAttribute('aria-label', muted ? s.unmute : s.mute);
    var l = s[state] && state !== 'ready' ? s[state] : credit, own = l === credit;
    if (line.textContent !== l) line.textContent = l;
    line.lang = own ? 'en' : document.documentElement.lang; line.dir = own ? 'ltr' : 'auto';
    if (note) note.textContent = s.music;
    var f = frame && frame.querySelector('iframe'); if (f && f.title !== s.video) f.title = s.video;
  }
  function set(next) { state = next; if (next === 'playing') tries = 0; render(); }

  /* YouTube */
  function loadApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve, reject) {
      var tag = document.createElement('script'), old = window.onYouTubeIframeAPIReady, done = false;
      function fail() {
        if (done) return;
        done = true; clearTimeout(limit); apiPromise = null; tag.remove(); reject();
      }
      var limit = setTimeout(fail, TIMEOUT);
      window.onYouTubeIframeAPIReady = function () {
        if (typeof old === 'function') old();
        if (!done) { done = true; clearTimeout(limit); resolve(); }
      };
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = fail;
      document.head.appendChild(tag);
    });
    return apiPromise;
  }


  function dropPlayer() {
    session++; clearTimeout(timer);
    var old = player; player = null; playerReady = false;
    try { if (old && old.destroy) old.destroy(); } catch (e) {}
    frame.textContent = '';
  }
  function failed() { dropPlayer(); set(wanted ? 'fail' : 'ready'); wanted = false; }
  function watchStart() { clearTimeout(timer); timer = setTimeout(function () { if (state === 'loading') { wanted = false; set('tap'); } }, BLOCKED_AFTER); }
  function makePlayer() {
    dropPlayer();
    var mine = session, f = document.createElement('iframe');
    var q = 'enablejsapi=1&playsinline=1&rel=0&hl=' + (t() === TEXT.ar ? 'ar' : 'en');
    if (/^https?:$/.test(location.protocol)) q += '&origin=' + encodeURIComponent(location.origin);
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture'); f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); f.setAttribute('allowfullscreen', '');
    f.src = 'https://www.youtube-nocookie.com/embed/' + videoId() + '?' + q;
    frame.appendChild(f); render();
    loadApi().then(function () {
      if (mine !== session) return;
      timer = setTimeout(function () { if (mine === session) failed(); }, TIMEOUT);
      player = new window.YT.Player(f, {
        host: 'https://www.youtube-nocookie.com',
        events: {
          onReady: function () {
            if (mine !== session) return;
            clearTimeout(timer); playerReady = true;
            if (wanted) { player.playVideo(); watchStart(); }
          },
          onStateChange: function (e) {
            if (mine !== session) return;
            if (e.data === 1) { clearTimeout(timer); wanted = true; shown = true; set('playing'); }
            else if (e.data === 2) { clearTimeout(timer); set('paused'); }
            else if (e.data === 0) { player.seekTo(0, true); player.playVideo(); }
          },
          onError: function () { if (mine === session) failed(); },
          onAutoplayBlocked: function () { if (mine === session && state === 'loading') { clearTimeout(timer); set('tap'); } }
        }
      });
    }).catch(function () { if (mine === session) failed(); });
  }

  /* the song as a file */
  function fileAudio() {
    if (audio) return audio;
    audio = document.createElement('audio'); audio.loop = true; audio.preload = 'auto'; audio.src = cfg.file;
    audio.addEventListener('playing', function () { set('playing'); });
    audio.addEventListener('pause', function () { if (state !== 'fail') set('paused'); });
    audio.addEventListener('error', function () { clearInterval(fade); if (wanted) set('fail'); });
    root.appendChild(audio); return audio;
  }
  function fadeIn(a) { // iPhones ignore volume and simply play at the phone's level
    clearInterval(fade); var from = Date.now(); a.volume = 0;
    fade = setInterval(function () { var k = Math.min(1, (Date.now() - from) / 1500); a.volume = .65 * k; if (k === 1) clearInterval(fade); }, 50);
  }

  function play() {
    wanted = true; set('loading');
    if (cfg.file) {
      var a = fileAudio(); if (a.error) a.load(); a.muted = muted; fadeIn(a);
      var p = a.play(); if (p) p.catch(function (e) { if (e.name !== 'AbortError') set(e.name === 'NotAllowedError' ? 'tap' : 'fail'); });
    } else if (playerReady) {
      if (++tries > 2) { tries = 0; set('tap'); spot.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } // the phone wants a tap on the video itself
      player.playVideo(); watchStart();
    } else if (!player && !frame.firstChild) makePlayer();
  }
  function pause() {
    wanted = false; clearTimeout(timer); clearInterval(fade);
    if (cfg.file) { if (audio) audio.pause(); } else if (playerReady) player.pauseVideo();
    if (state !== 'fail') set('paused');
  }
  function mute() {
    muted = !muted;
    if (audio) audio.muted = muted; else if (playerReady) { if (muted) player.mute(); else player.unMute(); }
    render();
  }
  function progress() {
    if (state !== 'playing' || document.hidden) return;
    var a = 0, b = 0;
    try { if (audio) { a = audio.currentTime; b = audio.duration; } else { a = player.getCurrentTime(); b = player.getDuration(); } } catch (e) {}
    if (b > 0) fill.style.transform = 'scaleX(' + Math.min(1, a / b) + ')';
  }
  function show(on, focus) { shown = on; render(); if (focus) (on ? playBtn : pill).focus({ preventScroll: true }); }
  function start() {
    if (!root) build();
    if (state === 'playing' || state === 'loading') return;
    shown = true; var ua = navigator.userActivation;
    if (ua && !ua.isActive) { render(); return; }
    play();
  }

  function build() {
    if (root) return;
    cfg = (window.DAREES && window.DAREES.audio) || cfg;
    root = document.createElement('div'); root.className = 'da';
    root.innerHTML = '<section class="da-bar"><button type="button" class="da-play">' + ICON.play + ICON.pause + '</button>' +
      '<div class="da-text"><p class="da-title" lang="en" dir="ltr"><span></span></p><p class="da-line" role="status"></p></div>' +
      '<button type="button" class="da-mute">' + ICON.on + ICON.off + '</button><button type="button" class="da-hide">' + ICON.hide + '</button>' +
      '<i class="da-track" aria-hidden="true"><b></b></i></section>' +
      '<button type="button" class="da-pill"><span class="da-eq" aria-hidden="true"><i></i><i></i><i></i></span>' + ICON.note + '</button>';
    function $(s) { return root.querySelector(s); }
    bar = $('.da-bar'); pill = $('.da-pill'); playBtn = $('.da-play'); muteBtn = $('.da-mute'); hideBtn = $('.da-hide'); line = $('.da-line'); fill = $('.da-track b');
    $('.da-title span').textContent = title;
    playBtn.onclick = function () { if (state === 'playing' || state === 'loading') pause(); else play(); };
    muteBtn.onclick = mute; hideBtn.onclick = function () { show(false, true); }; pill.onclick = function () { show(true, true); if (state === 'ready') play(); };
    addEventListener('pagehide', function () { if (state === 'playing') pause(); });
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    if (!cfg.file) {
      spot = document.createElement('section'); spot.className = 'da-spot';
      spot.innerHTML = '<p class="da-note"></p><div class="da-frame"></div><p class="da-cap" lang="en" dir="ltr"></p>';
      note = spot.querySelector('.da-note'); frame = spot.querySelector('.da-frame'); spot.querySelector('.da-cap').textContent = title + ', ' + credit;
      (document.querySelector('main') || document.body).appendChild(spot);
    }
    document.body.appendChild(root); render(); setInterval(progress, 500);
    /* get the song ready early (silent), so the opening tap can start it at once */
    var warm = function () { if (cfg.file) fileAudio(); else if (!frame.firstChild) makePlayer(); };
    if (document.readyState === 'complete') warm(); else addEventListener('load', function () { setTimeout(warm, 300); });
  }

  window.DareesAudio = { start: start, open: function () { show(true); }, close: function () { show(false); }, toggle: function () { show(!shown); }, get playing() { return state === 'playing'; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
