// Fireflies · let go, keep glowing.
// A one-minute year-end ritual: what you let go floats away and becomes a star; what you keep chooses to stay in an open jar.
// Everything happens in this tab. Nothing is stored or sent. The mic (if allowed) is only used to measure how hard you blow.

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stage = $('stage'), flies = $('flies'), sky = $('sky');
const say = t => { $('live').textContent = t; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, reduced ? Math.min(ms, 300) : ms));
const MAX = 10;

const state = { phase: 'welcome', letgo: [], keep: [], stars: [], blown: false, p: 0, chimed: false, opening: false };

// ---------- scenes ----------
function scene(bgId) {
  document.querySelectorAll('.bg').forEach(b => {
    const on = b.id === bgId; b.classList.toggle('on', on); b.style.opacity = '';
    if (on) { b.style.transform = ''; b.style.transition = ''; b.style.filter = ''; }
    else setTimeout(() => { if (!b.classList.contains('on')) { b.style.transform = ''; b.style.transformOrigin = ''; b.style.transition = ''; b.style.filter = ''; } }, 3000);
  });
}
function panel(id) { document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.id === id)); state.phase = id; }

// Where a point of a painting lands on screen, given object-fit: cover and its object-position.
function onScreen(img, fx, fy) {
  const W = stage.clientWidth, H = stage.clientHeight, iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
  const s = Math.max(W / iw, H / ih), dw = iw * s, dh = ih * s;
  const [px, py] = getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
  return { x: (W - dw) * px + fx * dw, y: (H - dh) * py + fy * dh };
}
// Where the fireflies rest on the night-hand painting: palm, fingertips, and one just landing.
const REST = [[.43, .52], [.81, .535], [.575, .615], [.34, .647], [.516, .683]];
const HAND = { fist: [0.52, 0.62], puff: [0.515, 0.575] };                // on the hand paintings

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
  scene('bgHandClosed'); panel('letgo'); setTimeout(() => $('letIn').focus({ preventScroll: true }), 700);
});

// ---------- 2. what you're leaving ----------
$('letForm').addEventListener('submit', e => {
  e.preventDefault();
  const t = $('letIn').value.trim(); if (!t || state.letgo.length >= MAX) return;
  const H = stage.clientHeight, fist = onScreen($('bgHandClosed'), ...HAND.fist);
  const w = document.createElement('div'); w.className = 'word'; w.textContent = t;
  const top = H * .3; w.style.top = top + 'px'; w.style.setProperty('--fall', (fist.y - top) + 'px');
  flies.append(w); setTimeout(() => w.remove(), 2400);
  state.letgo.push({ text: t });
  music.chime('soft');
  $('letIn').value = '';
  $('toBlow').disabled = false;
  $('letIn').placeholder = state.letgo.length >= MAX ? '' : 'Anything else?';
  $('letIn').disabled = state.letgo.length >= MAX;
  say(`Holding: ${t}`);
});
// A moment before letting go: breathe in while the ring fills, then blow.
$('toBlow').addEventListener('click', async () => {
  $('blowHow').innerHTML = 'You’ve carried these long enough.<br>Let’s set them free.';
  panel('blow');
  $('breath').classList.add('on', 'inhale');
  const ready = startMic();                        // ask for the mic now, while they breathe in
  await wait(4200);                                // a full, unhurried breath in
  const ok = await ready;
  if (state.blown || state.opening) return;
  // The words fade out, rest a beat, and the next ones fade in.
  await fadeWords(() => {
    if (ok) {
      $('blowTitle').innerHTML = 'Now blow,<br>slowly.';
      $('blowHow').textContent = 'Hold your phone close, like blowing out a candle.';
    } else tapMode();
  });
  $('breath').style.setProperty('--b', 1); $('breath').classList.remove('inhale');
  if (ok) { $('tapMode').hidden = false; listen(); }
});

// ---------- 3. blow them away ----------
let mic = null;
async function fadeWords(change) {
  const els = [$('blowTitle'), $('blowHow')];
  els.forEach(e => { e.style.transition = 'opacity 1.1s ease'; e.style.opacity = 0; });
  await wait(1400);
  change();
  await wait(250);
  els.forEach(e => { e.style.opacity = 1; });
  await wait(900);
}
async function startMic() {
  if (!navigator.mediaDevices?.getUserMedia) return false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const ctx = music.context() || new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
    const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 1024; src.connect(an);                 // never connected to the speakers, never recorded
    mic = { stream, an, buf: new Float32Array(an.fftSize), sum: 0, t: 0, last: performance.now() };
    music.duck(true);
    return true;
  } catch { return false; }
}
$('useBreath').addEventListener('click', async () => { if (await startMic()) { $('useBreath').hidden = true; listen(); } });
function listen() {
  if (!mic) return;
  const now = performance.now(), dt = (now - mic.last) / 1000; mic.last = now;
  mic.an.getFloatTimeDomainData(mic.buf);
  let sum = 0; for (const v of mic.buf) sum += v * v;
  const rms = Math.sqrt(sum / mic.buf.length);
  $('breath').style.setProperty('--b', Math.min(1, .2 + rms * 7).toFixed(2));
  // Your breath opens the hand: the harder and longer you blow, the further it opens. Stop, and it waits.
  const level = Math.max(0, Math.min(1, (rms - .04) / .14));
  if (level > 0) { setOpen(state.p + dt * (.3 + level * .8)); mic.sum += level * dt; mic.t += dt; }
  if (state.p >= 1) { step(Math.min(2, .6 + (mic.sum / Math.max(mic.t, .01)) * 1.6)); return; }
  requestAnimationFrame(listen);
}
function stopMic() { if (!mic) return; mic.stream.getTracks().forEach(t => t.stop()); mic = null; music.duck(false); }
function tapMode() {
  stopMic(); $('breath').classList.remove('on');
  $('useBreath').hidden = true; $('tapMode').hidden = true; $('handTap').hidden = false;
  $('blowHow').textContent = '';
  $('blowTitle').textContent = 'Tap your hand\nto let it all go.';
}
$('tapMode').addEventListener('click', tapMode);
$('handTap').addEventListener('click', () => {
  // Without a mic, one tap opens the hand gently and lets it all go.
  if (state.opening) return; state.opening = true; $('handTap').hidden = true;
  const t0 = performance.now();
  (function open(now) { const p = Math.min(1, (now - t0) / 1600); setOpen(p); if (p < 1) requestAnimationFrame(open); else step(1); })(t0);
});

// Cross-fade from the closed hand to the open one, as far as the breath has got.
function setOpen(p) {
  p = Math.max(0, Math.min(1, p));
  if (!state.chimed && p > .45) { state.chimed = true; music.chime('open'); }
  state.p = p;
  // First the fist warms and glows with your breath; then, past halfway, it opens quickly (no double-exposed hand).
  const k = Math.max(0, Math.min(1, (p - .55) / .3)), e = k * k * (3 - 2 * k), c = $('bgHandClosed'), o = $('bgHandOpen');
  c.style.transition = o.style.transition = 'opacity .15s linear, filter .15s linear';
  c.style.filter = `brightness(${1 + Math.min(p, .6) * .35})`;
  o.style.opacity = e; c.style.opacity = 1 - e;
}

// One step of letting go: a single breath (or tap) blows the whole dandelion away at once.
function step(strength = 1) {
  if (state.blown) return;
  state.blown = true;
  stopMic(); $('handTap').hidden = true;
  burst(strength);
}

// ---------- the dandelion, blown ----------
// Every seed is its own little flight: a push from your breath, a gust that changes as it rises,
// a flutter that rocks it side to side, and a depth that makes near ones big and quick, far ones small and slow.
const seedImg = new Image(); seedImg.src = 'art/seed.webp';
async function burst(strength) {
  const W = stage.clientWidth, H = stage.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  const puff = onScreen($('bgHandOpen'), ...HAND.puff), R = W * .12;
  const cv = document.createElement('canvas'); cv.className = 'seeds'; cv.width = W * dpr; cv.height = H * dpr;
  flies.append(cv); const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const push = Math.min(1.5, .7 + strength * .5);
  const words = state.letgo.map(f => f.text);
  const seeds = [];
  const total = 70 + words.length;
  for (let i = 0; i < total; i++) {
    const word = i < words.length ? words[i] : null;
    // Seeds with words start spread round the edge of the puff, so the words don't pile up.
    const a = word ? (i / words.length) * Math.PI * 2 + rnd(-.2, .2) : rnd(0, Math.PI * 2), r = word ? R * rnd(.7, .95) : Math.sqrt(Math.random()) * R;
    // Depth: far seeds small and slow, near ones big, and a few drift right past the camera, soft and out of focus.
    const z = word ? rnd(1, 1.15) : i % 11 === 0 ? rnd(2.2, 3.2) : rnd(.35, 1.4);
    const x = puff.x + Math.cos(a) * r, y = puff.y + Math.sin(a) * r * .9;
    seeds.push({
      word, x, y, z, a: rnd(-.4, .4), phase: rnd(0, 6.3), flutter: rnd(1.6, 3.2),
      // Seeds with words fan out in their own lanes so the words never sit on top of each other.
      vx: word ? (((i + .5) / words.length) - .5) * 420 * push + rnd(-20, 20) : (x - puff.x) * rnd(2, 4) * push + rnd(-190, 190),
      vy: -rnd(170, 360) * push * (.6 + Math.min(z, 1.4) * .4) + (y - puff.y) * 1.2,
      rise: word ? -(10 + (i % 3) * 7) : -rnd(8, 26) * (.6 + Math.min(z, 1.4) * .4), drift: word ? (((i + .5) / words.length) - .5) * 50 : rnd(-60, 60),
      delay: word ? .08 + (i / Math.max(1, words.length)) * .5 : (i < 30 ? rnd(0, .12) : rnd(.05, .6)), life: word ? rnd(11, 12.5) : z > 2 ? rnd(4, 6) : rnd(8, 13), born: 0,
    });
  }
  // Follow the seeds up: the hand slides away below, the sky opens above. No bare stem left behind.
  const hand = $('bgHandOpen'), up = $('bgDusk');
  $('bgHandClosed').style.opacity = 0;
  hand.style.transition = 'transform 4.5s cubic-bezier(.45,0,.2,1), opacity 1.4s ease .2s';
  hand.style.transform = 'translateY(42%)'; hand.style.opacity = 0;
  up.style.transition = 'none'; up.style.transformOrigin = '50% 0'; up.style.transform = 'scale(1.95)'; up.style.opacity = 0;
  up.getBoundingClientRect();
  up.style.transition = 'opacity 1.6s ease .1s, transform 6s cubic-bezier(.45,0,.2,1)';
  up.style.transform = 'scale(1.55)'; up.style.opacity = 1;
  $('blow').classList.remove('on');    // and the words step aside so the sky is theirs
  music.whoosh(); setTimeout(() => music.whoosh(), 260); setTimeout(() => music.chime('peak'), 900);
  say('You let it all go.');
  const t0 = performance.now(); let last = t0;
  await new Promise(done => {
    function frame(now) {
      const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
      g.clearRect(0, 0, W, H);
      let alive = 0;
      for (const s of seeds) {
        const age = t - s.delay; if (age < 0) { alive++; drawSeed(g, s, 1, 0); continue; }
        if (age > s.life) continue; alive++;
        // The breath fades fast; then the air takes over: a gentle lift and a wandering breeze.
        const gust = Math.sin(t * .7 + s.y * .006) * 26 + Math.sin(t * 1.9 + s.phase) * 12;
        const tx = s.drift + gust, ty = s.rise;
        const k = 1 - Math.exp(-dt * (age < .6 ? 1.2 : 2.2));
        s.vx += (tx - s.vx) * k; s.vy += (ty - s.vy) * k;
        s.x += s.vx * dt * s.z; s.y += s.vy * dt * s.z;
        s.a = Math.sin(t * s.flutter + s.phase) * .28 + s.vx * .0012;
        const fadeIn = Math.min(1, age * 6), fadeOut = Math.min(1, (s.life - age) / 1.6);
        drawSeed(g, s, Math.max(0, Math.min(fadeIn, fadeOut)), age);
      }
      if (alive && t < 14) requestAnimationFrame(frame); else done();
    }
    requestAnimationFrame(frame);
  });
  // Where the seeds carrying their words came to rest, a star.
  for (const s of seeds.filter(s => s.word)) {
    const x = Math.max(W * .08, Math.min(W * .92, s.x)), y = Math.max(H * .05, Math.min(H * .38, s.y));
    state.stars.push({ x: x / W, y: y / H });
    const st = document.createElement('i'); st.className = 'star'; st.style.left = x + 'px'; st.style.top = y + 'px';
    st.style.setProperty('--d', (Math.random() * 1.2).toFixed(2) + 's'); sky.append(st);
  }
  cv.remove();
  nightfall();
}
function drawSeed(g, s, alpha, age) {
  if (!seedImg.complete || alpha <= 0) return;
  const w = 64 * s.z, h = w * seedImg.height / seedImg.width;
  g.save(); g.globalAlpha = alpha * (s.z < .6 ? .7 : s.z > 2 ? .55 : 1); g.translate(s.x, s.y); g.rotate(s.a);
  if (s.z > 2) g.filter = 'blur(3px)';
  g.drawImage(seedImg, -w / 2, -h * .3, w, h);
  g.restore();
  if (s.word && age < 5.5) {             // their words ride along for a while, then let go too
    g.save(); g.globalAlpha = alpha * Math.max(0, Math.min(1, (5.5 - age) / 2, (age - .7) / .6));   // appear once they've spread
    g.font = '600 24px Caveat'; g.textAlign = 'center'; g.fillStyle = '#fdf3dc';
    g.shadowColor = 'rgba(3,18,22,.8)'; g.shadowBlur = 8; g.fillText(s.word, s.x, s.y + h * .75);
    g.restore();
  }
}

// ---------- 4. night falls ----------
async function nightfall() {
  scene('bgNight');
  $('blow').classList.remove('on');
  await wait(2200);
  const n = state.letgo.length;
  $('nightSay').textContent = `Look up. ${n === 1 ? 'One new star' : `${n} new stars`}.`;
  panel('night');
  music.chime('peak');
}
$('toKeep').addEventListener('click', () => {
  panel('keep');                                   // the night and the new stars stay
  setTimeout(() => $('keepIn').focus({ preventScroll: true }), 500);
});

// ---------- 5. what you're keeping ----------
// Each one arrives as a glowing firefly from somewhere in the night and waits in the air, ready to be carried.
const KEEP_MAX = 5;
$('keepForm').addEventListener('submit', async e => {
  e.preventDefault();
  const t = $('keepIn').value.trim(); if (!t || state.keep.length >= KEEP_MAX) return;
  $('keepIn').value = '';
  const W = stage.clientWidth, H = stage.clientHeight, k = state.keep.length;
  const from = [[-.1, .35], [1.1, .3], [-.1, .6], [1.1, .55], [.5, -.05]][k];
  const el = makeFly('keeper', t, W * from[0], H * from[1], 70);
  const spot = onScreen($('bgHandNight'), ...REST[k]);
  state.keep.push({ text: t, el, spot });
  $('toEnd').disabled = false;
  if (state.keep.length >= KEEP_MAX) { $('keepIn').disabled = true; $('keepIn').placeholder = ''; }
  music.chime('open');
  await wait(60);
  el.classList.add('landing');
  place(el, spot.x, spot.y - H * .05, .85);         // hovering just above where it will rest
  setTimeout(() => el.querySelector('span')?.classList.add('quiet'), 2600);
  say(`Keeping: ${t}`);
});
$('toEnd').addEventListener('click', async () => {
  // They settle onto the open hand, and the painting takes over.
  for (const f of state.keep) { f.el.style.transition = 'transform 1.6s cubic-bezier(.4,0,.2,1), opacity 1.4s ease .9s'; place(f.el, f.spot.x, f.spot.y, .7); f.el.style.opacity = 0; }
  scene('bgHandNight'); sky.style.transition = 'opacity 2s'; sky.style.opacity = 0;
  panel('end');
  $('endSay').innerHTML = 'Let these light up<br>your 2027.';
  music.chime('peak');
});

// ---------- 6. the wallpaper ----------
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
$('saveWall').addEventListener('click', async () => {
  await document.fonts.ready;
  const W = 1179, H = 2556, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const home = await loadImg('art/hand-night.webp');
  const s = Math.max(W / home.width, H / home.height), dw = home.width * s, dh = home.height * s;
  g.drawImage(home, (W - dw) / 2, H - dh, dw, dh);
  // Their new stars, up in the sky behind the clock.
  for (const st of state.stars) {
    const x = W * (.08 + st.x * .84), y = H * (.05 + st.y * .55);
    const r = g.createRadialGradient(x, y, 0, x, y, 12); r.addColorStop(0, 'rgba(255,251,232,1)'); r.addColorStop(.3, 'rgba(255,245,215,.6)'); r.addColorStop(1, 'rgba(255,245,215,0)');
    g.fillStyle = r; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill();
  }
  // What they're keeping, softly, in the sky above the jar.
  const keep = state.keep.map(k => k.text);
  g.textAlign = 'center'; g.shadowColor = 'rgba(3,18,22,.75)'; g.shadowBlur = 16;
  g.fillStyle = 'rgba(253,243,220,.95)'; g.font = '400 62px Warm';
  g.fillText('Let these light up', W / 2, H * .27); g.fillText('my 2027.', W / 2, H * .27 + 78);
  g.fillStyle = 'rgba(242,194,90,.95)'; g.font = '600 54px Caveat';
  const list = keep.slice(0, 5).join('  ·  ');
  const words2 = list.split('  ·  '), rows = []; let row = '';
  for (const w of words2) { const t2 = row ? `${row}  ·  ${w}` : w; if (g.measureText(t2).width > W * .8 && row) { rows.push(row); row = w; } else row = t2; }
  if (row) rows.push(row);
  rows.slice(0, 3).forEach((r, i) => g.fillText(r, W / 2, H * .27 + 170 + i * 64));
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
  const file = new File([blob], 'fireflies-2027.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My jar for 2027' }); return; } catch { /* closed */ } }
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
});

$('again').addEventListener('click', () => {
  stopMic(); flies.innerHTML = ''; sky.innerHTML = ''; flies.style.opacity = 1; sky.style.opacity = 1;
  Object.assign(state, { letgo: [], keep: [], stars: [], blown: false, p: 0, chimed: false, opening: false }); $('handTap').hidden = true;
  ['letIn', 'keepIn'].forEach(id => { $(id).disabled = false; $(id).value = ''; });
  $('letIn').placeholder = 'the 4am worrying'; $('keepIn').placeholder = 'my Sunday walks';
  $('toBlow').disabled = true; $('toEnd').disabled = true; sky.style.opacity = 1;
  $('breath').classList.remove('on', 'inhale');
  $('blowTitle').innerHTML = 'Take a deep<br>breath in…'; $('blowHow').textContent = ''; $('tapMode').hidden = true; $('useBreath').hidden = true;
  scene('bgHandClosed'); panel('letgo');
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
