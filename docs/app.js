// Fireflies · let go, keep glowing.
// A one-minute year-end ritual: what you let go floats away and becomes a star; what you keep chooses to stay in an open jar.
// Everything happens in this tab. Nothing is stored or sent. The mic (if allowed) is only used to measure how hard you blow.

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stage = $('stage'), flies = $('flies'), sky = $('sky');
const say = t => { $('live').textContent = t; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, reduced ? Math.min(ms, 300) : ms));
const MAX = 5;

const state = { phase: 'welcome', letgo: [], keep: [], stars: [], released: 0 };

// ---------- scenes ----------
function scene(bgId) { document.querySelectorAll('.bg').forEach(b => b.classList.toggle('on', b.id === bgId)); }
function panel(id) { document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.id === id)); state.phase = id; }

// Where a point of a painting lands on screen, given object-fit: cover and its object-position.
function onScreen(img, fx, fy) {
  const W = stage.clientWidth, H = stage.clientHeight, iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
  const s = Math.max(W / iw, H / ih), dw = iw * s, dh = ih * s;
  const [px, py] = getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
  return { x: (W - dw) * px + fx * dw, y: (H - dh) * py + fy * dh };
}
const JAR = { sill: { mouth: [0.277, 0.515], body: [0.277, 0.68] } };   // measured on the windowsill painting

// ---------- the little characters ----------
function makeFly(kind, label, x, y, w = 78) {
  const el = document.createElement('div');
  el.className = `fly ${kind}`;
  el.style.setProperty('--w', w + 'px');
  el.style.setProperty('--d', (-Math.random() * 3).toFixed(2) + 's');
  el.innerHTML = `<img src="art/${kind === 'keeper' ? 'keeper' : 'tired'}.webp" alt="">${label ? `<span>${esc(label)}</span>` : ''}`;
  el.setAttribute('role', 'button'); el.tabIndex = 0;
  el.setAttribute('aria-label', label);
  place(el, x, y);
  flies.append(el);
  return el;
}
const place = (el, x, y, scale = 1) => { el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`; el.dataset.x = x; el.dataset.y = y; };

// Spots in the grass for the fireflies you're leaving behind (fractions of the screen).
const SPOTS = [[.26, .55], [.73, .52], [.5, .63], [.2, .71], [.78, .69]];

// ---------- 1. welcome ----------
$('begin').addEventListener('click', () => {
  music.start(); $('soundBtn').hidden = false;
  panel('letgo'); setTimeout(() => $('letIn').focus({ preventScroll: true }), 700);
});

// ---------- 2. what you're leaving ----------
$('letForm').addEventListener('submit', e => {
  e.preventDefault();
  const t = $('letIn').value.trim(); if (!t || state.letgo.length >= MAX) return;
  const W = stage.clientWidth, H = stage.clientHeight, used = state.letgo.map(f => f.spot);
  const spot = SPOTS.findIndex((_, i) => !used.includes(i));
  const [fx, fy] = SPOTS[spot];
  const el = makeFly('tired', t, fx * W, H + 80, 88);
  requestAnimationFrame(() => requestAnimationFrame(() => place(el, fx * W, fy * H)));
  const item = { text: t, el, spot };
  el.addEventListener('click', () => onFlyTap(item));
  el.addEventListener('keydown', e2 => { if (e2.key === 'Enter' || e2.key === ' ') { e2.preventDefault(); onFlyTap(item); } });
  state.letgo.push(item);
  music.chime('soft');
  $('letIn').value = '';
  $('toBlow').disabled = false;
  $('letIn').placeholder = state.letgo.length >= MAX ? 'That’s plenty to carry.' : 'Anything else?';
  $('letIn').disabled = state.letgo.length >= MAX;
  say(`Added: ${t}`);
});
function onFlyTap(item) {
  if (state.phase === 'letgo') {           // take it back
    item.el.style.opacity = 0; setTimeout(() => item.el.remove(), 600);
    state.letgo.splice(state.letgo.indexOf(item), 1);
    $('toBlow').disabled = !state.letgo.length; $('letIn').disabled = false;
  } else if (state.phase === 'blow' && !item.gone) release(item);
}
$('toBlow').addEventListener('click', () => {
  panel('blow');
  if (!navigator.mediaDevices?.getUserMedia) tapMode();
});

// ---------- 3. blow them away ----------
let mic = null;
$('useBreath').addEventListener('click', async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const ctx = music.context() || new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
    const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 1024; src.connect(an);                 // never connected to the speakers, never recorded
    mic = { stream, an, buf: new Float32Array(an.fftSize), held: 0, cool: 0, last: performance.now() };
    music.duck(true);
    $('useBreath').hidden = true; $('breath').classList.add('on');
    $('blowSub').textContent = 'Slow and steady, like blowing out a candle.';
    listen();
  } catch { tapMode(); $('micNote').textContent = 'No mic? No problem. Tap each firefly to let it go.'; }
});
function listen() {
  if (!mic) return;
  const now = performance.now(), dt = (now - mic.last) / 1000; mic.last = now;
  mic.an.getFloatTimeDomainData(mic.buf);
  let sum = 0; for (const v of mic.buf) sum += v * v;
  const rms = Math.sqrt(sum / mic.buf.length);
  $('breath').style.setProperty('--b', Math.min(1, .2 + rms * 7).toFixed(2));
  mic.held = rms > 0.075 ? mic.held + dt : Math.max(0, mic.held - dt * 2);
  mic.cool -= dt;
  if (mic.held > 0.22 && mic.cool <= 0) { const next = state.letgo.find(f => !f.gone); if (next) release(next); mic.held = 0; mic.cool = 0.9; }
  requestAnimationFrame(listen);
}
function stopMic() { if (!mic) return; mic.stream.getTracks().forEach(t => t.stop()); mic = null; music.duck(false); }
function tapMode() {
  $('useBreath').hidden = true; $('tapMode').hidden = true;
  $('micNote').hidden = true;
  $('blowTitle').textContent = 'Tap each one to let it go.';
  $('blowSub').textContent = 'Take your time.';
}
$('tapMode').addEventListener('click', tapMode);

async function release(item) {
  item.gone = true;
  const W = stage.clientWidth, H = stage.clientHeight, el = item.el;
  const img = el.querySelector('img'); img.src = 'art/goodbye.webp';
  music.whoosh(); setTimeout(() => music.chime('soft'), 500);
  const tx = W * (.14 + Math.random() * .72), ty = H * (.07 + Math.random() * .26);
  await wait(450);
  el.classList.add('going');
  place(el, tx, ty, .16);
  el.style.opacity = 0;
  state.stars.push({ x: tx / W, y: ty / H });
  setTimeout(() => { const s = document.createElement('i'); s.className = 'star'; s.style.left = tx + 'px'; s.style.top = ty + 'px'; sky.append(s); el.remove(); }, reduced ? 300 : 2900);
  state.released++;
  say(`Let go: ${item.text}`);
  if (state.released === state.letgo.length) { stopMic(); await wait(3600); nightfall(); }
}

// ---------- 4. night falls ----------
async function nightfall() {
  scene('bgNight');
  $('blow').classList.remove('on');
  await wait(1800);
  const n = state.letgo.length;
  $('nightSay').textContent = `Look up. ${n === 1 ? 'One new star' : `${n} new stars`}.`;
  panel('night');
  music.chime('peak');
}
$('toKeep').addEventListener('click', async () => {
  panel('keep'); sky.style.transition = 'opacity 1.6s'; sky.style.opacity = 0;
  scene('bgSill');
  await wait(900);
  const sill = $('bgSill'), m = onScreen(sill, ...JAR.sill.body);
  const g = $('jarGlow'); g.style.left = m.x + 'px'; g.style.top = m.y + 'px'; g.style.opacity = .25;
  setTimeout(() => $('keepIn').focus({ preventScroll: true }), 400);
});

// ---------- 5. what you're keeping ----------
$('keepForm').addEventListener('submit', async e => {
  e.preventDefault();
  const t = $('keepIn').value.trim(); if (!t || state.keep.length >= MAX) return;
  $('keepIn').value = '';
  const W = stage.clientWidth, H = stage.clientHeight, sill = $('bgSill');
  const mouth = onScreen(sill, ...JAR.sill.mouth), body = onScreen(sill, ...JAR.sill.body);
  const el = makeFly('keeper', t, W * .8, H * .46, 86);   // in through the window
  el.style.opacity = 0;
  requestAnimationFrame(() => { el.style.opacity = 1; });
  state.keep.push({ text: t, el });
  const k = state.keep.length;
  $('keptList').insertAdjacentHTML('beforeend', `<li>${esc(t)}</li>`);
  $('toEnd').disabled = false;
  if (k >= MAX) { $('keepIn').disabled = true; $('keepIn').placeholder = 'Your jar is full of light.'; }
  music.chime('open');
  await wait(900);
  el.classList.add('landing');
  // In they go: some settle inside, some perch on the rim.
  // Each finds its own spot: three settle inside, two perch on the rim.
  const jw = Math.abs(body.y - mouth.y) * 1.6;
  const SEATS = [[-.18, .22], [.2, .02], [-.25, -.62], [.04, .36], [.24, -.62]];
  const [sx, sy] = SEATS[k - 1];
  place(el, body.x + sx * jw, body.y + sy * jw, .6);
  await wait(2000);
  el.querySelector('span').style.opacity = 0;
  $('jarGlow').style.opacity = Math.min(1, .25 + k * .16);
  say(`Keeping: ${t}`);
});
$('toEnd').addEventListener('click', async () => {
  flies.style.transition = 'opacity 1.2s'; flies.style.opacity = 0; $('jarGlow').style.opacity = 0;
  panel('end'); scene('bgHome');
  const a = state.letgo.length, b = state.keep.length;
  $('endSay').textContent = `You let go of ${a === 1 ? 'one thing' : `${a} things`}. ${b === 1 ? 'One chose' : `${b} chose`} to stay.`;
  music.chime('peak');
});

// ---------- 6. the wallpaper ----------
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
$('saveWall').addEventListener('click', async () => {
  await document.fonts.ready;
  const W = 1179, H = 2556, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const home = await loadImg('art/home.webp');
  const s = Math.max(W / home.width, H / home.height), dw = home.width * s, dh = home.height * s;
  g.drawImage(home, (W - dw) / 2, H - dh, dw, dh);
  // Their new stars, up in the sky behind the clock.
  for (const st of state.stars) {
    const x = W * (.08 + st.x * .84), y = H * (.05 + st.y * .55);
    const r = g.createRadialGradient(x, y, 0, x, y, 26); r.addColorStop(0, 'rgba(255,251,232,1)'); r.addColorStop(.2, 'rgba(255,240,200,.75)'); r.addColorStop(1, 'rgba(242,194,90,0)');
    g.fillStyle = r; g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.fill();
  }
  // What they're keeping, softly, in the sky above the jar.
  const keep = state.keep.map(k => k.text);
  const cx = W * .4, top = H * .275;
  const halo = g.createRadialGradient(cx, top + 120, 20, cx, top + 120, 520); halo.addColorStop(0, 'rgba(7,29,34,.55)'); halo.addColorStop(1, 'rgba(7,29,34,0)');
  g.fillStyle = halo; g.fillRect(0, top - 200, W, 640);
  g.textAlign = 'center'; g.shadowColor = 'rgba(3,18,22,.7)'; g.shadowBlur = 18;
  g.fillStyle = '#f2c25a'; g.font = '800 26px Nunito'; g.fillText('KEEPING IN 2027', cx, top);
  g.fillStyle = '#fdf3dc'; g.font = 'italic 500 56px Cormorant';
  const lines = []; let line = '';
  for (const k of keep) { const t = line ? `${line}  ·  ${k}` : k; if (g.measureText(t).width > W * .6 && line) { lines.push(line); line = k; } else line = t; }
  if (line) lines.push(line);
  lines.slice(0, 4).forEach((l, i) => g.fillText(l, cx, top + 80 + i * 70));
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'fireflies-2027.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My jar for 2027' }); return; } catch { /* closed */ } }
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
});

$('again').addEventListener('click', () => {
  stopMic(); flies.innerHTML = ''; sky.innerHTML = ''; flies.style.opacity = 1; sky.style.opacity = 1; $('keptList').innerHTML = '';
  Object.assign(state, { letgo: [], keep: [], stars: [], released: 0 });
  ['letIn', 'keepIn'].forEach(id => { $(id).disabled = false; $(id).value = ''; });
  $('letIn').placeholder = 'e.g. the 4am worrying'; $('keepIn').placeholder = 'e.g. my Sunday walks';
  $('toBlow').disabled = true; $('toEnd').disabled = true;
  $('useBreath').hidden = false; $('tapMode').hidden = false; $('micNote').hidden = false; $('breath').classList.remove('on');
  $('blowTitle').textContent = 'Blow gently on your phone.'; $('blowSub').textContent = 'Your fireflies will float away.';
  scene('bgDusk'); panel('letgo');
});

// ---------- a music box, made right here (no files, nothing downloaded) ----------
const music = (() => {
  let ctx = null, master = null, on = true, timer = null, playing = false, level = .42;
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
  function bell(freq, t, vol = .1, dur = 2.8) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * 2.01; g2.gain.value = .22;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.start(t); o2.start(t); o.stop(t + dur); o2.stop(t + dur);
  }
  function setup() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = on ? level : 0;
    const delay = ctx.createDelay(), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
    delay.delayTime.value = .34; fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 2400;
    master.connect(ctx.destination); master.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(ctx.destination);
    for (const f of [130.81, 196]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = .022; o.connect(g); g.connect(master); o.start(); }
  }
  function loop() {
    clearTimeout(timer); if (!on || !ctx) return;
    if (Math.random() < .7) bell(scale[Math.floor(Math.random() * 6)], ctx.currentTime + .05, .045 + Math.random() * .035);
    timer = setTimeout(loop, 700 + Math.random() * 600);
  }
  return {
    start() { try { if (!ctx) setup(); ctx.resume(); if (!playing) { playing = true; loop(); } } catch { /* no audio here */ } },
    context: () => ctx,
    chime(kind) {
      if (!ctx || !on) return;
      const t = ctx.currentTime + .06, notes = kind === 'peak' ? [0, 2, 4, 5, 7] : kind === 'open' ? [0, 2, 4] : [4, 2];
      notes.forEach((n, i) => bell(scale[n], t + i * .13, .09));
    },
    // A soft rush of air as a firefly leaves.
    whoosh() {
      if (!ctx || !on) return;
      const len = ctx.sampleRate * 1.6, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * .5;
      const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
      src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = .9;
      bp.frequency.setValueAtTime(380, t); bp.frequency.exponentialRampToValueAtTime(2200, t + 1.4);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .35); g.gain.exponentialRampToValueAtTime(.001, t + 1.5);
      src.connect(bp); bp.connect(g); g.connect(master); src.start(t); src.stop(t + 1.6);
    },
    duck(down) { if (ctx && on) master.gain.setTargetAtTime(down ? level * .35 : level, ctx.currentTime, .2); },
    toggle() { on = !on; if (ctx) { master.gain.setTargetAtTime(on ? level : 0, ctx.currentTime, .1); if (on) loop(); else clearTimeout(timer); } return on; },
  };
})();
$('soundBtn').addEventListener('click', () => { const on = music.toggle(); $('soundBtn').textContent = on ? '♪ on' : '♪ off'; $('soundBtn').setAttribute('aria-pressed', String(on)); });

// Leave nothing behind.
addEventListener('pagehide', () => { stopMic(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
