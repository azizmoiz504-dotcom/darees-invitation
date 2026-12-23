/* Music player for the invitation. Nothing plays until a guest taps.
   Call DareesAudio.start() inside the tap that opens the invitation. */
(function () {
  'use strict';
  if (window.DareesAudio) return;

  var TIMEOUT = 6000, BLOCKED_AFTER = 3500;
  var cfg = (window.DAREES && window.DAREES.audio) || {};
  var TEXT = {
    en: {
      open: 'Play music', stop: 'Pause music', close: 'Close music player', region: 'Music player',
      play: 'Play', pause: 'Pause', retry: 'Try again', loading: 'Loading the music', playing: 'Now playing',
      paused: 'Paused', ready: 'Tap play to listen', by: 'By ',
      tap: 'Tap the play button on the video to begin.',
      fail: 'The music could not load here. You can still enjoy it on YouTube.',
      failFile: 'The music could not play just now. Please try again.',
      link: 'Listen on YouTube', video: 'YouTube video player'
    },
    ar: {
      open: 'تشغيل الموسيقى', stop: 'إيقاف الموسيقى مؤقتًا', close: 'إغلاق مشغل الموسيقى', region: 'مشغل الموسيقى',
      play: 'تشغيل', pause: 'إيقاف مؤقت', retry: 'إعادة المحاولة', loading: 'جارٍ تحميل الموسيقى', playing: 'قيد التشغيل',
      paused: 'متوقف مؤقتًا', ready: 'اضغط على زر التشغيل للاستماع', by: 'أداء ',
      tap: 'اضغط على زر التشغيل في الفيديو للبدء.',
      fail: 'تعذّر تحميل الموسيقى هنا. يمكنكم الاستماع إليها على يوتيوب.',
      failFile: 'تعذّر تشغيل الموسيقى الآن. يُرجى المحاولة مرة أخرى.',
      link: 'الاستماع على يوتيوب', video: 'مشغل فيديو يوتيوب'
    }
  };
  var ICON = {
    note: '<svg class="da-note" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5V5.8l10-2v11.7"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/></svg>',
    bars: '<span class="da-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>',
    play: '<svg class="da-i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.5v13l10-6.5z"/></svg>',
    pause: '<svg class="da-i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>'
  };

  var root, btn, card, frame, playBtn, closeBtn, status, link, titleEl, byEl;
  var isOpen = false, mini = false, quiet = false, pulse = false, fade = 0, state = 'ready'; // ready | loading | playing | paused | tap | fail
  var player = null, playerReady = false, audio = null, session = 0, timer = 0, apiPromise = null;

  function videoId() {
    var id = String(cfg.youtubeId || '');
    return /^[\w-]{11}$/.test(id) ? id : '_SFJaart6Zs';
  }
  function t() { return /^ar/i.test(document.documentElement.lang) ? TEXT.ar : TEXT.en; }

  function render() {
    if (!root) return;
    var s = t(), on = state === 'playing';
    root.setAttribute('data-state', state);
    root.classList.toggle('is-open', isOpen);
    root.classList.toggle('is-mini', mini);
    root.classList.toggle('is-pulse', pulse && !on);
    root.classList.toggle('is-ar', s === TEXT.ar);
    if (cfg.file) btn.setAttribute('aria-label', on || state === 'loading' ? s.stop : s.open);
    else {
      btn.setAttribute('aria-expanded', String(isOpen));
      btn.setAttribute('aria-label', isOpen ? s.close : s.open);
    }
    card.setAttribute('aria-label', s.region);
    closeBtn.setAttribute('aria-label', s.close);
    var busy = on || state === 'loading';
    playBtn.setAttribute('aria-label', busy ? s.pause : state === 'fail' ? s.retry : s.play);
    playBtn.classList.toggle('is-on', busy);
    byEl.textContent = s.by;
    link.textContent = s.link;
    link.hidden = !!cfg.file || (state !== 'fail' && state !== 'tap');
    frame.hidden = !!cfg.file || !frame.firstChild;
    var line = state === 'fail' && cfg.file ? s.failFile : s[state];
    if (status.textContent !== line) status.textContent = line;
    var f = frame.querySelector('iframe');
    if (f && f.title !== s.video) f.title = s.video;
  }
  function set(next) {
    state = next;
    if (next === 'playing') { pulse = false; quiet = false; }
    else if (next === 'tap') pulse = true;
    render();
  }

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
    session++;
    clearTimeout(timer);
    var old = player;
    player = null; playerReady = false;
    try { if (old && old.destroy) old.destroy(); } catch (e) {}
    frame.textContent = '';
  }
  function failed() {
    dropPlayer();
    if (mini) { // tuck the small player away; the round button then offers the full card
      mini = false; isOpen = false; pulse = true;
      set('ready');
    } else set('fail');
  }

  function watchStart() { // iOS may refuse the first tap: ask for a tap on the video itself
    clearTimeout(timer);
    timer = setTimeout(function () { if (isOpen && state === 'loading') set('tap'); }, BLOCKED_AFTER);
  }

  function makePlayer() {
    dropPlayer();
    var mine = session;
    set('loading');
    var f = document.createElement('iframe');
    var q = 'enablejsapi=1&playsinline=1&rel=0&hl=' + (t() === TEXT.ar ? 'ar' : 'en');
    if (/^https?:$/.test(location.protocol)) q += '&origin=' + encodeURIComponent(location.origin);
    f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.setAttribute('allowfullscreen', '');
    f.width = '100%'; f.height = '200';
    f.src = 'https://www.youtube-nocookie.com/embed/' + videoId() + '?' + q;
    frame.appendChild(f);
    render();

    loadApi().then(function () {
      if (mine !== session) return;
      timer = setTimeout(function () { if (mine === session) failed(); }, TIMEOUT);
      player = new window.YT.Player(f, {
        host: 'https://www.youtube-nocookie.com',
        events: {
          onReady: function () {
            if (mine !== session) return;
            clearTimeout(timer);
            playerReady = true;
            if (state !== 'loading') return;
            player.playVideo();
            watchStart();
          },
          onStateChange: function (e) {
            if (mine !== session) return;
            if (e.data === 1) {
              clearTimeout(timer);
              if (isOpen) set('playing'); else player.pauseVideo();
            } else if (e.data === 2) {
              clearTimeout(timer);
              set('paused');
            } else if (e.data === 0 && isOpen) {
              player.seekTo(0, true);
              player.playVideo();
            }
          },
          onError: function () { if (mine === session) failed(); }, // 2, 5, 100, 101, 150, 153
          onAutoplayBlocked: function () {
            if (mine === session && state === 'loading') { clearTimeout(timer); set('tap'); }
          }
        }
      });
    }).catch(function () { if (mine === session) failed(); });
  }

  /* Local file */
  function fileAudio() {
    if (audio) return audio;
    audio = document.createElement('audio');
    audio.loop = true;
    audio.preload = 'none';
    audio.src = cfg.file;
    audio.addEventListener('playing', function () { set('playing'); });
    audio.addEventListener('pause', function () { if (state !== 'fail') set('paused'); });
    audio.addEventListener('error', fileFailed);
    root.appendChild(audio);
    return audio;
  }

  function fileFailed() {
    clearInterval(fade);
    if (quiet) { quiet = false; pulse = true; set('ready'); return; }
    isOpen = true; // show the friendly line
    set('fail');
  }
  function fadeIn(a) { // iPhones ignore volume and simply play at the phone's level
    clearInterval(fade);
    var from = Date.now();
    a.volume = 0;
    fade = setInterval(function () {
      var k = Math.min(1, (Date.now() - from) / 1500);
      a.volume = 0.6 * k;
      if (k === 1) clearInterval(fade);
    }, 50);
  }

  function play() {
    if (cfg.file) {
      var a = fileAudio();
      if (a.error) a.load();
      set('loading');
      fadeIn(a);
      var p = a.play();
      if (p) p.catch(function (e) {
        if (e.name === 'NotAllowedError') { pulse = true; set('ready'); }
        else if (e.name !== 'AbortError' && state === 'loading') fileFailed();
      });
    } else if (player && playerReady) {
      set('loading');
      player.playVideo();
      watchStart();
    } else makePlayer();
  }
  function pause() {
    clearTimeout(timer);
    clearInterval(fade);
    if (cfg.file) {
      if (audio) audio.pause();
      if (state === 'loading') set('paused');
    } else if (playerReady) {
      player.pauseVideo();
      if (state !== 'fail') set('paused');
    } else if (state === 'loading') { // not ready yet, so it cannot be paused: remove it
      dropPlayer();
      set('ready');
    }
  }

  /* Card */
  function tapped() { var ua = navigator.userActivation; return !ua || ua.isActive; }
  function start() {
    if (!root) build();
    if (state === 'playing' || state === 'loading') return;
    if (!tapped()) { pulse = true; render(); return; }
    quiet = true;
    if (!cfg.file) { mini = true; isOpen = true; render(); }
    play();
  }
  function open() {
    if (!root || isOpen) return;
    isOpen = true;
    pulse = false;
    render();
    playBtn.focus({ preventScroll: true });
    // Only a real tap may start sound, even if other code calls open().
    if (state !== 'playing' && state !== 'loading' && tapped()) play();
  }
  function close() {
    if (!root || !isOpen) return;
    var hadFocus = card.contains(document.activeElement);
    isOpen = false;
    if (!cfg.file) pause(); // YouTube must never play out of sight
    if (state === 'fail' || state === 'tap') state = 'ready';
    render();
    if (hadFocus) btn.focus({ preventScroll: true });
  }
  function toggle() { if (isOpen) close(); else open(); }

  function press() { // the round button
    if (!cfg.file) toggle();
    else if (state === 'playing' || state === 'loading') pause();
    else { pulse = false; isOpen = false; play(); }
  }

  function build() {
    if (root) return;
    cfg = (window.DAREES && window.DAREES.audio) || cfg;
    root = document.createElement('div');
    root.className = 'da';
    root.innerHTML =
      '<section class="da-card" id="da-card" role="dialog">' +
        '<div class="da-head"><div class="da-text">' +
          '<p class="da-title" lang="en" dir="ltr"></p>' +
          '<p class="da-credit"><span class="da-by"></span><bdi lang="en"></bdi></p>' +
        '</div><button type="button" class="da-x">' + ICON.close + '</button></div>' +
        '<div class="da-frame"></div>' +
        '<div class="da-foot"><button type="button" class="da-play">' + ICON.play + ICON.pause + '</button>' +
          '<div class="da-info"><p class="da-status" role="status"></p>' +
          '<a class="da-link" target="_blank" rel="noopener"></a></div></div>' +
      '</section>' +
      '<button type="button" class="da-btn" aria-controls="da-card">' + ICON.note + ICON.bars + '</button>';
    function $(s) { return root.querySelector(s); }
    btn = $('.da-btn'); card = $('.da-card'); frame = $('.da-frame'); playBtn = $('.da-play');
    closeBtn = $('.da-x'); status = $('.da-status'); link = $('.da-link'); titleEl = $('.da-title'); byEl = $('.da-by');
    titleEl.textContent = cfg.title || 'Gair E Madhe Shahe Deen (Instrumental)';
    $('bdi').textContent = cfg.credit || 'Bulbul Production';
    link.href = 'https://www.youtube.com/watch?v=' + videoId();

    btn.addEventListener('click', press);
    closeBtn.addEventListener('click', close);
    playBtn.addEventListener('click', function () {
      if (state === 'playing' || state === 'loading') pause(); else play();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) close(); });
    window.addEventListener('pagehide', pause);
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
    render();
    document.body.appendChild(root);
    if (cfg.file) btn.removeAttribute('aria-controls');
    else { // fetch the player code early (no video, no sound) so the opening tap can start it
      var warm = function () { loadApi().catch(function () {}); };
      if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 2500 }); else setTimeout(warm, 800);
    }
  }

  window.DareesAudio = { start: start, open: open, close: close, toggle: toggle, get playing() { return state === 'playing'; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
