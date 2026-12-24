/* Small music controls: play or pause, mute, and a progress line. Nothing plays until a guest taps.
   The song is the file named in config.js. */
(function () {
  'use strict';
  if (window.DareesAudio) return;
  var cfg = (window.DAREES && window.DAREES.audio) || {};
  function svg(c, d) { return '<svg class="' + c + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    play: svg('i-play', '<path class="s" d="M8 5.200v13.600l11-6.800z"/>'), pause: svg('i-pause', '<path class="s" d="M7 5h3.600v14H7zM13.400 5H17v14h-3.600z"/>'),
    on: svg('i-on', '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>'),
    off: svg('i-off', '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5"/>')
  };
  var root, playBtn, muteBtn, fill, audio, on = false, want = false, muted = false, fade = 0;
  function render() {
    root.classList.toggle('is-on', on || want); root.classList.toggle('is-muted', muted);
    playBtn.setAttribute('aria-label', on || want ? 'Pause music' : 'Play music'); muteBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute');
  }
  function play() {
    if (!root) return;
    want = true; render(); if (audio.error) audio.load();
    clearInterval(fade); var t0 = Date.now(); audio.volume = .1; // iPhones ignore volume and simply play at the phone's level
    fade = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / 300); audio.volume = .1 + .65 * k; if (k === 1) clearInterval(fade); }, 30);
    var p = audio.play(); if (p) p.catch(function () { want = false; render(); });
  }
  function pause() { want = on = false; clearInterval(fade); audio.pause(); render(); }
  function mute() { muted = !muted; audio.muted = muted; render(); }
  function tick() { if (on && !document.hidden && audio.duration) fill.style.transform = 'scaleX(' + Math.min(1, audio.currentTime / audio.duration) + ')'; }
  function build() {
    cfg = (window.DAREES && window.DAREES.audio) || cfg; if (root || !cfg.file) return;
    root = document.createElement('div'); root.className = 'da'; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Music');
    root.innerHTML = '<button type="button" class="da-play">' + ICON.play + ICON.pause + '</button><i class="da-track" aria-hidden="true"><b></b></i><button type="button" class="da-mute">' + ICON.on + ICON.off + '</button>';
    playBtn = root.querySelector('.da-play'); muteBtn = root.querySelector('.da-mute'); fill = root.querySelector('b');
    audio = document.createElement('audio'); audio.preload = 'metadata'; audio.src = cfg.file; audio.loop = true; root.appendChild(audio);
    addEventListener('load', function () { audio.preload = 'auto'; }); // the card comes first, then the song
    audio.addEventListener('pause', function () { on = want = false; render(); });
    audio.addEventListener('playing', function () { on = true; render(); });
    playBtn.onclick = function () { if (on || want) pause(); else play(); };
    muteBtn.onclick = mute; setInterval(tick, 500);
    addEventListener('pagehide', function () { if (on) pause(); });
    render(); document.body.appendChild(root);
  }
  window.DareesAudio = { start: function () { if (!root) build(); if (root && !on) play(); }, get playing() { return on; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
