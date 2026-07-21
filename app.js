(() => {
  'use strict';

  const { parseDiff, eventNote, eventColor, hash } = window.HunkwaveEngine;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const SAMPLE = `diff --git a/src/pulse.js b/src/pulse.js
index 8c1a2d3..f46be81 100644
--- a/src/pulse.js
+++ b/src/pulse.js
@@ -4,8 +4,12 @@ export function createPulse(signal) {
-  const strength = signal.value;
-  return strength > 0.5;
+  const strength = clamp(signal.value, 0, 1);
+  const threshold = signal.kind === 'ambient' ? 0.32 : 0.5;
+
+  return {
+    active: strength > threshold,
+    confidence: Math.round(strength * 100)
+  };
 }
 
+const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
diff --git a/styles/pulse.css b/styles/pulse.css
index 21fd8a1..ea9231f 100644
--- a/styles/pulse.css
+++ b/styles/pulse.css
@@ -10,6 +10,10 @@
 .pulse {
   border-radius: 50%;
-  background: #fff;
+  background: var(--signal-color, #69f0cf);
+  box-shadow: 0 0 24px color-mix(in srgb, var(--signal-color) 45%, transparent);
+  transform: scale(var(--signal-strength, 1));
+  transition: transform 180ms ease;
 }
diff --git a/README.md b/README.md
index 70a9b22..392bde8 100644
--- a/README.md
+++ b/README.md
@@ -18,3 +18,5 @@ Start the development server.
 npm run dev
 \`\`\`
+
+Signals can now define independent thresholds and visual strength.`;

  const els = {
    input: $('#diffInput'), editor: $('#editorShell'), lineCount: $('#lineCount'), error: $('#inputError'),
    compose: $('#composeButton'), canvas: $('#scoreCanvas'), canvasShell: $('#canvasShell'), empty: $('#emptyScore'),
    tip: $('#canvasTip'), status: $('#statusPill'), seed: $('#seedLabel'), tracks: $('#trackList'),
    play: $('#playButton'), scrubber: $('#scrubber'), timecode: $('#timecode'), duration: $('#durationLabel'),
    bpm: $('#bpmInput'), bpmLabel: $('#bpmLabel'), mute: $('#muteButton'), dialog: $('#shortcutDialog'),
    toast: $('#toast')
  };
  const ctx = els.canvas.getContext('2d');
  const state = {
    score: null,
    scale: 'minor',
    bpm: 112,
    cursor: 0,
    playing: false,
    startTime: 0,
    lastSounded: -1,
    raf: 0,
    hover: null,
    muted: false,
    audio: null,
    master: null
  };

  function updateInputMeta() {
    const count = els.input.value ? els.input.value.split('\n').length : 0;
    els.lineCount.textContent = `${count} line${count === 1 ? '' : 's'}`;
  }

  function compose() {
    stop(false);
    const score = parseDiff(els.input.value);
    if (!score.events.length || !score.files.length) {
      els.error.textContent = 'No playable unified diff found. Include file and @@ hunk headers.';
      els.editor.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 180 });
      return;
    }
    state.score = score;
    state.cursor = 0;
    state.lastSounded = -1;
    els.error.textContent = '';
    els.empty.classList.add('hidden');
    els.play.disabled = false;
    els.scrubber.disabled = false;
    els.status.classList.add('ready');
    els.status.querySelector('span').textContent = 'Score ready';
    els.seed.textContent = `seed / ${score.seed}`;
    updateMetrics();
    updateTrackList();
    updateDuration();
    updateTransport();
    draw();
    showToast(`Composed ${score.events.length} change events`);
  }

  function changeCharacter() {
    const { additions, deletions, lines } = state.score.stats;
    const changed = additions + deletions;
    if (changed / Math.max(1, lines) < .28) return 'Context drift';
    if (additions > deletions * 2.2) return 'Expansion';
    if (deletions > additions * 2.2) return 'Reduction';
    if (Math.abs(additions - deletions) <= Math.max(2, changed * .16)) return 'Balanced pulse';
    return additions > deletions ? 'Forward swell' : 'Soft retreat';
  }

  function updateMetrics() {
    const stats = state.score.stats;
    $('#filesMetric').textContent = stats.files;
    $('#hunksMetric').textContent = stats.hunks;
    $('#addsMetric').textContent = `+${stats.additions}`;
    $('#deletesMetric').textContent = `−${stats.deletions}`;
    $('#characterMetric').textContent = changeCharacter();
  }

  function trackColor(file) {
    const hue = 165 + (hash(file.path) % 105);
    return `hsl(${hue} 72% 68%)`;
  }

  function updateTrackList() {
    els.tracks.innerHTML = state.score.files.map((file) =>
      `<span class="track-chip" style="--track:${trackColor(file)}"><i></i>${escapeHtml(file.name)} <b>+${file.additions}/−${file.deletions}</b></span>`
    ).join('');
  }

  function escapeHtml(value) {
    return value.replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  }

  function stepSeconds() { return 60 / state.bpm / 4; }
  function scoreDuration() { return (state.score?.events.length || 0) * stepSeconds(); }
  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(seconds || 0));
    return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
  }

  function updateDuration() { els.duration.textContent = formatTime(scoreDuration()); }
  function updateTransport() {
    const count = state.score?.events.length || 0;
    const progress = count ? state.cursor / Math.max(1, count - 1) : 0;
    els.scrubber.value = Math.round(progress * 1000);
    els.timecode.textContent = formatTime(state.cursor * stepSeconds());
    els.play.classList.toggle('playing', state.playing);
    els.play.setAttribute('aria-label', state.playing ? 'Pause score' : 'Play score');
  }

  function ensureAudio() {
    if (state.audio) return state.audio;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error('Web Audio is not available in this browser.');
    state.audio = new AudioContext();
    state.master = state.audio.createGain();
    state.master.gain.value = state.muted ? 0 : .38;
    state.master.connect(state.audio.destination);
    return state.audio;
  }

  function soundEvent(event) {
    if (state.muted) return;
    const audio = ensureAudio();
    const note = eventNote(event, state.scale);
    const now = audio.currentTime;
    const gain = audio.createGain();
    const oscillator = audio.createOscillator();
    const panner = typeof audio.createStereoPanner === 'function' ? audio.createStereoPanner() : null;
    oscillator.type = event.kind === 'add' ? 'triangle' : event.kind === 'delete' ? 'sine' : 'square';
    oscillator.frequency.setValueAtTime(event.kind === 'context' ? 105 + (event.fingerprint % 75) : note.frequency, now);
    const peak = event.kind === 'context' ? .022 : .075 + event.weight * .055;
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, now + note.duration);
    if (panner) {
      panner.pan.value = note.pan;
      oscillator.connect(gain).connect(panner).connect(state.master);
    } else oscillator.connect(gain).connect(state.master);
    oscillator.start(now);
    oscillator.stop(now + note.duration + .02);
  }

  async function togglePlay() {
    if (!state.score) return;
    if (state.playing) return stop(false);
    try {
      const audio = ensureAudio();
      await audio.resume();
      if (state.cursor >= state.score.events.length - 1) state.cursor = 0;
      state.playing = true;
      state.lastSounded = Math.floor(state.cursor) - 1;
      state.startTime = audio.currentTime - state.cursor * stepSeconds();
      els.status.querySelector('span').textContent = 'Playing fingerprint';
      updateTransport();
      animate();
    } catch (error) {
      showToast(error.message);
    }
  }

  function stop(reset) {
    state.playing = false;
    if (reset) {
      state.cursor = 0;
      state.lastSounded = -1;
    }
    els.status.querySelector('span').textContent = state.score ? 'Score ready' : 'Waiting for patch';
    updateTransport();
    draw();
  }

  function animate() {
    if (!state.playing || !state.score) { state.raf = 0; return; }
    const audio = ensureAudio();
    const exact = (audio.currentTime - state.startTime) / stepSeconds();
    const index = Math.floor(exact);
    if (index >= state.score.events.length) {
      stop(true);
      return;
    }
    state.cursor = Math.max(0, exact);
    for (let next = state.lastSounded + 1; next <= index; next += 1) {
      const event = state.score.events[next];
      if (event) soundEvent(event);
    }
    state.lastSounded = Math.max(state.lastSounded, index);
    updateTransport();
    draw();
    state.raf = requestAnimationFrame(animate);
  }

  function resizeCanvas() {
    const rect = els.canvasShell.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (els.canvas.width !== width || els.canvas.height !== height) {
      els.canvas.width = width;
      els.canvas.height = height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }
  }

  function eventPoint(event, width, height) {
    const padX = 40;
    const padY = 38;
    const count = Math.max(1, state.score.events.length - 1);
    const tracks = Math.max(1, state.score.files.length);
    const trackGap = tracks === 1 ? 0 : (height - padY * 2) / (tracks - 1);
    const baseY = tracks === 1 ? height / 2 : padY + event.fileIndex * trackGap;
    const direction = event.kind === 'add' ? -1 : event.kind === 'delete' ? 1 : 0;
    const amplitude = direction * (10 + event.density * 22 + event.weight * 9);
    return { x: padX + (event.id / count) * (width - padX * 2), y: baseY + amplitude, baseY };
  }

  function roundedLine(x1, y1, x2, y2, width, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    const rect = els.canvasShell.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    ctx.clearRect(0, 0, width, height);
    if (!state.score) return;

    const tracks = Math.max(1, state.score.files.length);
    const padY = 38;
    const trackGap = tracks === 1 ? 0 : (height - padY * 2) / (tracks - 1);
    state.score.files.forEach((file, index) => {
      const y = tracks === 1 ? height / 2 : padY + index * trackGap;
      roundedLine(22, y, width - 22, y, 1, trackColor(file), .22);
      ctx.fillStyle = 'rgba(180,187,201,.44)';
      ctx.font = '7px "SFMono-Regular", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(file.name.length > 24 ? `${file.name.slice(0, 22)}…` : file.name, 24, Math.max(10, y - 8));
    });

    const current = Math.floor(state.cursor);
    state.score.events.forEach((event) => {
      const point = eventPoint(event, width, height);
      const played = event.id <= current;
      const hovered = state.hover?.id === event.id;
      const pulseWidth = 2 + event.weight * 4;
      const length = event.kind === 'context' ? 4 : 8 + event.weight * 13;
      if (event.kind !== 'context') roundedLine(point.x, point.baseY, point.x, point.y, 1, eventColor(event), played ? .32 : .11);
      ctx.save();
      ctx.globalAlpha = played ? .95 : .32;
      ctx.strokeStyle = eventColor(event);
      ctx.lineWidth = hovered ? pulseWidth + 2 : pulseWidth;
      ctx.lineCap = 'round';
      ctx.shadowBlur = hovered || event.id === current ? 14 : played ? 4 : 0;
      ctx.shadowColor = eventColor(event);
      ctx.beginPath();
      ctx.moveTo(point.x, point.y - length / 2);
      ctx.lineTo(point.x, point.y + length / 2);
      ctx.stroke();
      ctx.restore();
    });

    if (state.score.events.length) {
      const playhead = eventPoint({ ...state.score.events[Math.min(current, state.score.events.length - 1)], id: state.cursor }, width, height);
      const gradient = ctx.createLinearGradient(0, 8, 0, height - 8);
      gradient.addColorStop(0, 'rgba(214,244,109,0)');
      gradient.addColorStop(.25, 'rgba(214,244,109,.8)');
      gradient.addColorStop(.75, 'rgba(214,244,109,.8)');
      gradient.addColorStop(1, 'rgba(214,244,109,0)');
      roundedLine(playhead.x, 8, playhead.x, height - 8, 1, gradient, .72);
    }
  }

  function canvasCoordinates(event) {
    const rect = els.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, width: rect.width, height: rect.height };
  }

  function closestEvent(point) {
    if (!state.score) return null;
    let closest = null;
    let distance = Infinity;
    state.score.events.forEach((event) => {
      const position = eventPoint(event, point.width, point.height);
      const next = Math.hypot(position.x - point.x, position.y - point.y);
      if (next < 16 && next < distance) { closest = event; distance = next; }
    });
    return closest;
  }

  function seek(progress) {
    if (!state.score) return;
    state.cursor = Math.max(0, Math.min(state.score.events.length - 1, progress * (state.score.events.length - 1)));
    state.lastSounded = Math.floor(state.cursor) - 1;
    if (state.playing) state.startTime = ensureAudio().currentTime - state.cursor * stepSeconds();
    updateTransport();
    draw();
  }

  function exportPng() {
    if (!state.score) return showToast('Compose a patch first');
    draw();
    const link = document.createElement('a');
    link.download = `hunkwave-${state.score.seed}.png`;
    link.href = els.canvas.toDataURL('image/png');
    link.click();
    showToast('Fingerprint PNG exported');
  }

  async function copySeed() {
    if (!state.score) return showToast('Compose a patch first');
    try {
      await navigator.clipboard.writeText(state.score.seed);
      showToast('Fingerprint seed copied');
    } catch { showToast(`Seed: ${state.score.seed}`); }
  }

  let toastTimer;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 1800);
  }

  els.compose.addEventListener('click', compose);
  $('#exampleButton').addEventListener('click', () => { els.input.value = SAMPLE; updateInputMeta(); compose(); });
  els.input.addEventListener('input', updateInputMeta);
  els.input.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      const start = els.input.selectionStart;
      els.input.setRangeText('  ', start, els.input.selectionEnd, 'end');
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') compose();
  });

  ['dragenter', 'dragover'].forEach((name) => els.editor.addEventListener(name, (event) => {
    event.preventDefault();
    els.editor.classList.add('dragging');
  }));
  ['dragleave', 'drop'].forEach((name) => els.editor.addEventListener(name, (event) => {
    event.preventDefault();
    els.editor.classList.remove('dragging');
  }));
  els.editor.addEventListener('drop', (event) => {
    const file = event.dataTransfer.files[0];
    if (!file) return;
    if (file.size > 2_000_000) return showToast('Keep patches under 2 MB');
    const reader = new FileReader();
    reader.onload = () => { els.input.value = String(reader.result); updateInputMeta(); compose(); };
    reader.readAsText(file);
  });

  els.play.addEventListener('click', togglePlay);
  els.scrubber.addEventListener('input', () => seek(Number(els.scrubber.value) / 1000));
  els.bpm.addEventListener('input', () => {
    const wasPlaying = state.playing;
    const progress = state.score ? state.cursor / Math.max(1, state.score.events.length - 1) : 0;
    state.bpm = Number(els.bpm.value);
    els.bpmLabel.textContent = `${state.bpm} BPM`;
    updateDuration();
    if (wasPlaying) state.startTime = ensureAudio().currentTime - state.cursor * stepSeconds();
    seek(progress);
  });
  $$('.scale-control button').forEach((button) => button.addEventListener('click', () => {
    $$('.scale-control button').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    state.scale = button.dataset.scale;
    showToast(`${button.textContent} scale selected`);
  }));
  els.mute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.mute.classList.toggle('muted', state.muted);
    els.mute.setAttribute('aria-pressed', String(state.muted));
    if (state.master) state.master.gain.setTargetAtTime(state.muted ? 0 : .38, state.audio.currentTime, .015);
  });
  $('#exportButton').addEventListener('click', exportPng);
  $('#copySeedButton').addEventListener('click', copySeed);

  els.canvas.addEventListener('pointermove', (event) => {
    const point = canvasCoordinates(event);
    const found = closestEvent(point);
    state.hover = found;
    if (found) {
      els.tip.style.display = 'block';
      els.tip.style.left = `${Math.min(point.x + 12, point.width - 292)}px`;
      els.tip.style.top = `${Math.max(8, point.y - 42)}px`;
      const marker = found.kind === 'add' ? '+' : found.kind === 'delete' ? '−' : '·';
      els.tip.textContent = `${marker} ${found.file} · ${found.hunk} · line ${found.sourceLine}`;
    } else els.tip.style.display = 'none';
    draw();
  });
  els.canvas.addEventListener('pointerleave', () => { state.hover = null; els.tip.style.display = 'none'; draw(); });
  els.canvas.addEventListener('click', (event) => {
    if (!state.score) return;
    const point = canvasCoordinates(event);
    const progress = Math.max(0, Math.min(1, (point.x - 40) / Math.max(1, point.width - 80)));
    seek(progress);
    const selected = closestEvent(point);
    if (selected) soundEvent(selected);
  });

  $('#shortcutButton').addEventListener('click', () => els.dialog.showModal());
  $('#dialogClose').addEventListener('click', () => els.dialog.close());
  els.dialog.addEventListener('click', (event) => { if (event.target === els.dialog) els.dialog.close(); });
  document.addEventListener('keydown', (event) => {
    const typing = ['TEXTAREA', 'INPUT'].includes(document.activeElement?.tagName);
    if (event.code === 'Space' && !typing) { event.preventDefault(); togglePlay(); }
    if (event.key.toLowerCase() === 'r' && !typing) { stop(true); showToast('Score restarted'); }
    if (event.key.toLowerCase() === 'e' && !typing) exportPng();
    if (event.key === '/' && !typing) { event.preventDefault(); els.input.focus(); }
    if (event.key === '?' && !typing) els.dialog.showModal();
    if (event.key === 'Escape' && els.dialog.open) els.dialog.close();
  });

  new ResizeObserver(resizeCanvas).observe(els.canvasShell);
  els.input.value = SAMPLE;
  updateInputMeta();
  resizeCanvas();
})();
