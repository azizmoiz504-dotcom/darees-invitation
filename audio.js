/* Small music controls: play or pause, mute, and a progress line. Nothing plays until a guest taps.
   The song comes from YouTube's own player, which sits small and visible at the foot of the page
   (YouTube does not allow it to be hidden). If DAREES.audio.file is set, that file plays and there is no video. */
(function () {
  'use strict';
  if (window.DareesAudio) return;
  var cfg = (window.DAREES && window.DAREES.audio) || {}, from = Math.max(0, +cfg.startAt || 0);
  function svg(c, d) { return '<svg class="' + c + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    play: svg('i-play', '<path class="s" d="M8 5.200v13.600l11-6.800z"/>'), pause: svg('i-pause', '<path class="s" d="M7 5h3.600v14H7zM13.400 5H17v14h-3.600z"/>'),
    on: svg('i-on', '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>'),
    off: svg('i-off', '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5"/>')
  };
  var ytId = /^[\w-]{11}$/.test(cfg.youtubeId || '') ? cfg.youtubeId : '';
  var root, spot, frame, playBtn, muteBtn, fill, audio, yt, ready = false, on = false, want = false, muted = false, fade = 0, wait = 0;
  function render() {
    root.classList.toggle('is-on', on || want); root.classList.toggle('is-muted', muted);
    playBtn.setAttribute('aria-label', on || want ? 'Pause music' : 'Play music'); muteBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute');
  }
  function play() {
    if (!root) return;
    want = true; render();
    if (audio) {
      if (audio.error) audio.load(); if (audio.currentTime < from) audio.currentTime = from;
      clearInterval(fade); var t0 = Date.now(); audio.volume = 0; // iPhones ignore volume and simply play at the phone's level
      fade = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / 900); audio.volume = .7 * k; if (k === 1) clearInterval(fade); }, 50);
      var p = audio.play(); if (p) p.catch(function () { want = false; render(); });
    } else if (ready) {
      if (yt.getCurrentTime() < from - .3) yt.seekTo(from, true);
      yt.playVideo(); clearTimeout(wait);
      wait = setTimeout(function () { if (!on) { want = false; render(); root.classList.add('is-ask'); } }, 5000); // this phone wants one more tap
    }
  }
  function pause() { want = false; on = false; clearInterval(fade); clearTimeout(wait); if (audio) audio.pause(); else if (ready) yt.pauseVideo(); render(); }
  function mute() { muted = !muted; if (audio) audio.muted = muted; else if (ready) { if (muted) yt.mute(); else yt.unMute(); } render(); }
  function makeYt() {
    var f = document.createElement('iframe');
    f.title = 'YouTube video player'; f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture'); f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); f.setAttribute('allowfullscreen', '');
    f.src = 'https://www.youtube-nocookie.com/embed/' + ytId + '?enablejsapi=1&playsinline=1&rel=0&start=' + Math.floor(from) + (/^https?:$/.test(location.protocol) ? '&origin=' + encodeURIComponent(location.origin) : '');
    frame.appendChild(f);
    function gone() { root.remove(); spot.remove(); root = null; }
    function go() {
      yt = new window.YT.Player(f, { host: 'https://www.youtube-nocookie.com', events: {
        onReady: function () { ready = true; if (muted) yt.mute(); if (want) play(); },
        onStateChange: function (e) {
          if (e.data === 1) { clearTimeout(wait); on = true; want = true; root.classList.remove('is-ask'); }
          else if (e.data === 2) { on = false; want = false; }
          else if (e.data === 0) { yt.seekTo(from, true); yt.playVideo(); return; }
          render();
        },
        onError: gone } });
    }
    if (window.YT && window.YT.Player) return go();
    window.onYouTubeIframeAPIReady = go;
    var tag = document.createElement('script'); tag.src = 'https://www.youtube.com/iframe_api'; tag.async = true; tag.onerror = gone; document.head.appendChild(tag);
  }
  function tick() {
    if (!root || !on || document.hidden) return; var t = 0, d = 0;
    if (audio) { t = audio.currentTime; d = audio.duration; } else if (ready) { t = yt.getCurrentTime(); d = yt.getDuration(); }
    if (d > from) fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (t - from) / (d - from))) + ')';
  }
  function build() {
    cfg = (window.DAREES && window.DAREES.audio) || cfg; if (root || !(cfg.file || ytId)) return;
    root = document.createElement('div'); root.className = 'da'; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Music');
    root.innerHTML = '<button type="button" class="da-play">' + ICON.play + ICON.pause + '</button><i class="da-track" aria-hidden="true"><b></b></i><button type="button" class="da-mute">' + ICON.on + ICON.off + '</button>';
    playBtn = root.querySelector('.da-play'); muteBtn = root.querySelector('.da-mute'); fill = root.querySelector('b');
    if (cfg.file) {
      audio = document.createElement('audio'); audio.preload = 'auto'; audio.src = cfg.file; root.appendChild(audio);
      audio.addEventListener('ended', function () { audio.currentTime = from; play(); });
      audio.addEventListener('pause', function () { if (!audio.ended) { on = false; want = false; render(); } });
      audio.addEventListener('playing', function () { on = true; render(); });
    } else {
      spot = document.createElement('div'); spot.className = 'da-spot'; frame = document.createElement('div'); frame.className = 'da-frame'; spot.appendChild(frame);
      (document.querySelector('.reply-in') || document.body).appendChild(spot);
      if (document.readyState === 'complete') makeYt(); else addEventListener('load', function () { setTimeout(makeYt, 200); });
    }
    playBtn.onclick = function () { if (on || want) pause(); else play(); };
    muteBtn.onclick = mute; setInterval(tick, 500);
    addEventListener('pagehide', function () { if (on) pause(); });
    render(); document.body.appendChild(root);
  }
  window.DareesAudio = { start: function () { if (!root) build(); if (root && !on) play(); }, get playing() { return on; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
