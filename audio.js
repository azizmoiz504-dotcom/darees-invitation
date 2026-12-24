/* Small music controls: play or pause, mute, tuck away. Nothing plays until a guest taps.
   Call DareesAudio.start() inside the tap that opens the invitation. The song is DAREES.audio.file. */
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
  var root, playBtn, muteBtn, fill, audio, busy = false, fade = 0;
  function render() {
    root.classList.toggle('is-on', busy); root.classList.toggle('is-muted', audio.muted);
    playBtn.setAttribute('aria-label', busy ? 'Pause music' : 'Play music'); muteBtn.setAttribute('aria-label', audio.muted ? 'Turn sound on' : 'Mute');
  }
  function play() {
    if (!root) return;
    busy = true; if (audio.error) audio.load(); if (from && audio.currentTime < from) audio.currentTime = from;
    clearInterval(fade); var t0 = Date.now(); audio.volume = 0; // iPhones ignore volume and simply play at the phone's level
    fade = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / 1200); audio.volume = .7 * k; if (k === 1) clearInterval(fade); }, 50);
    var p = audio.play(); if (p) p.catch(function () { busy = false; render(); }); render();
  }
  function pause() { clearInterval(fade); busy = false; audio.pause(); render(); }
  function build() {
    cfg = (window.DAREES && window.DAREES.audio) || cfg; if (root || !cfg.file) return;
    from = Math.max(0, +cfg.startAt || 0);
    root = document.createElement('div'); root.className = 'da'; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Music');
    root.innerHTML = '<button type="button" class="da-play">' + ICON.play + ICON.pause + '</button><i class="da-track" aria-hidden="true"><b></b></i><button type="button" class="da-mute">' + ICON.on + ICON.off + '</button>';
    playBtn = root.querySelector('.da-play'); muteBtn = root.querySelector('.da-mute'); fill = root.querySelector('b');
    audio = document.createElement('audio'); audio.preload = 'auto'; audio.src = cfg.file; root.appendChild(audio);
    audio.addEventListener('ended', function () { audio.currentTime = from; play(); });
    audio.addEventListener('pause', function () { if (!audio.ended) { busy = false; render(); } });
    audio.addEventListener('playing', function () { busy = true; render(); });
    audio.addEventListener('timeupdate', function () { var d = audio.duration - from; if (d > 0) fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (audio.currentTime - from) / d)) + ')'; });
    playBtn.onclick = function () { if (busy) pause(); else play(); };
    muteBtn.onclick = function () { audio.muted = !audio.muted; render(); };
    addEventListener('pagehide', function () { if (busy) pause(); });
    render(); document.body.appendChild(root);
  }
  window.DareesAudio = { start: function () { if (!root) build(); if (root && !busy) play(); }, get playing() { return busy; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
