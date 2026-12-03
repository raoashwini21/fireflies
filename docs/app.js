// Fireflies: read a year of small wins from screenshots, then tell it back as a story.
// Everything happens in this tab. Nothing is uploaded and nothing is saved.
import { catchFirefly, wrapYear, suggestForWish, COLOURS } from './engine.js';
import { lineFor, closing } from './lines.js';

const $ = id => document.getElementById(id);
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const COLOUR = { kind: 'var(--kind)', number: 'var(--number)', first: 'var(--first)', ship: 'var(--ship)', memory: 'var(--memory)' };
const HEX = { kind: '#ffcf5a', number: '#6fd6ff', first: '#ff8fb8', ship: '#8ee67a', memory: '#ffb27a' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const wait = ms => new Promise(r => setTimeout(r, ms));
const MAX_FILES = 300, MAX_BYTES = 25 * 1024 * 1024;

const state = { flies: [], wishes: [], urls: [], slides: [], at: 0, busy: false };

// ---------- drifting fireflies in the background ----------
(function glows() {
  const box = $('glows'), n = matchMedia('(min-width: 900px)').matches ? 34 : 20;
  for (let i = 0; i < n; i++) {
    const g = document.createElement('i');
    g.style.cssText = `left:${Math.random() * 100}%;top:${30 + Math.random() * 70}%;--d:${7 + Math.random() * 8}s;--delay:${-Math.random() * 10}s;--dx:${(Math.random() - .5) * 120}px;--dy:${-40 - Math.random() * 120}px`;
    box.appendChild(g);
  }
})();

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
}

// ---------- reading screenshots on the device ----------
let workerP = null;
function ocr() {
  // The reading engine and its English data ship with the app: no network, no cache left behind.
  workerP ||= Tesseract.createWorker('eng', 1, {
    workerPath: 'vendor/tesseract/worker.min.js', corePath: 'vendor/tesseract/', langPath: 'vendor/lang',
    gzip: true, cacheMethod: 'none', workerBlobURL: false,
  }).then(async w => { await w.setParameters({ tessedit_pageseg_mode: '11', user_defined_dpi: '300' }); return w; });   // sparse text suits app screens
  return workerP;
}

// Big phone screenshots read faster (and just as well) at a sensible size.
async function forReading(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1500 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    return c;
  } catch { return file; }
}

async function catchAll(files) {
  if (state.busy) return;
  files = [...files].filter(f => /^image\//.test(f.type) && f.size <= MAX_BYTES).slice(0, MAX_FILES - state.flies.length);
  if (!files.length) return;
  state.busy = true;
  show('fill'); $('fillDone').hidden = true; $('fillTitle').textContent = 'Catching your fireflies…';
  const worker = await ocr();
  let done = 0;
  for (const file of files) {
    $('fillText').textContent = `Reading moment ${done + 1} of ${files.length}, right here on your phone.`;
    let text = '';
    try {
      const { data } = await worker.recognize(await forReading(file));
      text = data.confidence >= 45 ? data.text : '';          // a photo of a sunset reads as noise: treat it as a memory
    } catch { text = ''; }
    const fly = catchFirefly(text, file.name, file.lastModified);
    fly.url = URL.createObjectURL(file); state.urls.push(fly.url);
    state.flies.push(fly);
    done++;
    $('fillBar').style.width = `${(done / files.length) * 100}%`;
    flyIntoJar(fly.kind);
    $('jarCount').textContent = state.flies.length;
  }
  state.busy = false;
  $('fillTitle').textContent = `${state.flies.length} firefl${state.flies.length === 1 ? 'y' : 'ies'} caught`;
  $('fillText').textContent = state.flies.length < 3 ? 'Add a couple more for a fuller story, or carry on.' : 'Your jar is glowing. Ready when you are.';
  $('fillDone').hidden = false;
}

function flyIntoJar(kind) {
  const jar = document.querySelector('.jarbox').getBoundingClientRect();
  const f = document.createElement('img');
  f.src = 'art/firefly.webp'; f.className = 'flyer'; f.alt = '';
  f.style.filter = `drop-shadow(0 0 12px ${HEX[kind]})`;
  document.body.appendChild(f);
  const sx = innerWidth * (.15 + Math.random() * .7), sy = innerHeight + 20;
  const ex = jar.left + jar.width / 2 - 23, ey = jar.top + jar.height * .45;
  f.animate([
    { transform: `translate(${sx}px, ${sy}px) scale(.6)`, opacity: 0 },
    { transform: `translate(${(sx + ex) / 2 + 60}px, ${(sy + ey) / 2 - 80}px) scale(1)`, opacity: 1, offset: .55 },
    { transform: `translate(${ex}px, ${ey}px) scale(.35)`, opacity: 0 },
  ], { duration: 1300, easing: 'ease-in-out' }).onfinish = () => f.remove();
}

$('pick').addEventListener('change', e => { catchAll(e.target.files); e.target.value = ''; });
$('pickMore').addEventListener('change', e => { catchAll(e.target.files); e.target.value = ''; });

// The sample jar: made-up people and moments, so anyone can see how it works.
const SAMPLE = ['Screenshot 2026-10-04 at 8.15.40 PM.png', 'Screenshot 2026-10-12 at 10.20.05 AM.png', 'Screenshot 2026-10-19 at 6.02.51 PM.png','Screenshot 2026-01-09 at 9.41.12 PM.png', 'Screenshot_20260214-183302.png', 'Screenshot 2026-03-02 at 11.05.44 AM.png',
  'IMG_20260417_101530.png', 'Screenshot 2026-05-21 at 7.12.09 PM.png', 'Screenshot 2026-07-08 at 4.30.51 PM.png',
  'Screenshot_20260819-221045.png', 'Screenshot 2026-10-26 at 9.02.33 AM.png', 'Screenshot 2026-11-30 at 6.48.20 PM.png'];
$('sampleBtn').addEventListener('click', async () => {
  const files = await Promise.all(SAMPLE.map(async n => new File([await (await fetch('sample/' + encodeURIComponent(n))).blob()], n, { type: 'image/png' })));
  state.sample = true;
  catchAll(files);
});

// ---------- wishes ----------
function wishInput(value = '') {
  const i = document.createElement('input');
  i.type = 'text'; i.maxLength = 80; i.value = value;
  i.placeholder = ['Reach 1,000 followers', 'Ship my first project', 'Speak at an event', 'Get a new job', 'Run 5k'][$('wishList').children.length % 5];
  $('wishList').appendChild(i);
  return i;
}
$('toWishes').addEventListener('click', () => {
  $('wishList').innerHTML = '';
  if (state.sample) ['Reach 1,000 followers', 'Ship my first project', 'Speak at a meetup'].forEach(w => wishInput(w));
  else for (let k = 0; k < 3; k++) wishInput();
  show('wishes');
});
$('addWish').addEventListener('click', () => { if ($('wishList').children.length < 6) wishInput().focus(); });
$('skipWishes').addEventListener('click', () => startStory([]));
$('startStory').addEventListener('click', () => startStory([...$('wishList').querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean)));

// ---------- the story ----------
// Pick the moments to reveal: every colour gets a turn, then the warmest, in the order they happened.
function pickMoments(flies, max = 12) {
  if (flies.length <= max) return [...flies].sort(byDate);
  const chosen = new Set();
  for (const k of Object.keys(COLOURS)) {
    const best = flies.filter(f => f.kind === k).sort((a, b) => b.warmth - a.warmth)[0];
    if (best) chosen.add(best);
  }
  for (const f of [...flies].sort((a, b) => b.warmth - a.warmth)) { if (chosen.size >= max) break; chosen.add(f); }
  return [...chosen].sort(byDate);
}
const byDate = (a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0);
const when = d => d ? `${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}` : '';

function startStory(wishTexts) {
  const year = wrapYear(state.flies);
  state.wishes = wishTexts.map(text => ({ text, came: null, fly: suggestForWish(text, state.flies) }));
  const s = [];
  s.push(() => `
    <div class="kicker">Your year, caught</div>
    <img class="jarimg" src="art/jar.webp" alt="">
    <div class="big">${year.total}</div>
    <p class="say">firefl${year.total === 1 ? 'y' : 'ies'}. Each one a moment that made you glow.</p>
    <div class="tap">tap to open the jar</div>`);
  s.push(() => `
    <div class="kicker">What lit up your year</div>
    <div class="split">${Object.entries(COLOURS).filter(([k]) => year.counts[k]).map(([k, label]) =>
      `<div><span class="dot" style="--c:${COLOUR[k]}"></span><b>${year.counts[k]}</b>${label.toLowerCase()}</div>`).join('')}</div>
    <p class="hand">Let’s look at them one by one…</p>`);
  for (const f of pickMoments(state.flies)) {
    s.push(() => `
      <div class="when">${esc(when(f.date))}</div>
      <figure class="moment" style="--c:${COLOUR[f.kind]}"><span class="tag">${esc(COLOURS[f.kind])}</span><img src="${f.url}" alt="A moment you saved"></figure>
      <p class="say">${esc(lineFor(f))}</p>`);
  }
  for (const w of state.wishes) {
    s.push(() => `
      <div class="kicker">You wished for</div>
      <div class="wishcard"><div class="w">“${esc(w.text)}”</div>${w.fly ? `<img src="${w.fly.url}" alt="A moment that might be this wish">` : ''}</div>
      <p class="hand">${w.fly ? 'Is this the moment it came true?' : 'Did it come true?'}</p>
      <div class="choice act">
        <button class="btn primary small ${w.came === true ? 'picked' : ''}" data-wish="yes">It came true ✨</button>
        <button class="btn ghost small ${w.came === false ? 'picked' : ''}" data-wish="no">Not yet</button>
      </div>`);
    s.at(-1).wish = w;
  }
  if (year.brightestMonth && year.brightestMonth.n >= 2) s.push(() => `
    <div class="kicker">Your brightest month</div>
    <div class="big">${MONTH[MONTHS3.indexOf(year.brightestMonth.month)]}</div>
    <div class="months">${year.byMonth.map((n, i) => `<div class="${MONTHS3[i] === year.brightestMonth.month ? 'top' : ''}"><i style="height:${n ? 12 + (n / Math.max(...year.byMonth)) * 88 : 0}%"></i><span>${SHORT[i]}</span></div>`).join('')}</div>
    <p class="say">${year.brightestMonth.n} firefl${year.brightestMonth.n === 1 ? 'y' : 'ies'} in one month. Something was clicking.</p>`);
  if (year.quietMonth) s.push(() => `
    <img class="hero small" src="art/catcher-sit.webp" alt="">
    <div class="kicker">The quiet month</div>
    <p class="say">${MONTH[MONTHS3.indexOf(year.quietMonth.month)]} was quiet${year.quietMonth.n ? `, just ${year.quietMonth.n}` : ''}.<br>Quiet isn’t empty. You were growing roots.</p>`);
  if (year.biggestNumber) s.push(() => `
    <div class="kicker">Your biggest number</div>
    <div class="big" style="color:#dff6ff;text-shadow:0 0 36px rgba(111,214,255,.6)">${esc(year.biggestNumber.raw)}</div>
    <p class="say">${esc(year.biggestNumber.what && year.biggestNumber.what !== '%' ? year.biggestNumber.what : '')}${year.biggestNumber.date ? ` · ${MONTH[year.biggestNumber.date.getUTCMonth()]}` : ''}</p>
    <p class="hand">Small to them. Huge to you.</p>`);
  if (year.cheer.length) s.push(() => `
    <div class="kicker">The people who lit you up</div>
    <div class="people">${year.cheer.map((p, i) => `<div><span style="--c:${Object.values(HEX)[i % 5]}">${esc(p.who)}</span><em>${p.n} firefl${p.n === 1 ? 'y' : 'ies'}</em></div>`).join('')}</div>
    <p class="say">Some people saw you before you saw yourself.</p>`);
  if (year.topWords.length) s.push(() => `
    <div class="kicker">Words people used for you</div>
    <div class="words">${year.topWords.map(w => `<span>${esc(w)}</span>`).join('')}</div>
    <p class="hand">Keep these somewhere you can see them.</p>`);
  s.push(() => {
    const c = closing(year, state.wishes.map(w => ({ text: w.text, came: w.came === true })));
    return `
      <img class="hero small" src="art/jar-next.webp" alt="">
      <div class="kicker">Next year’s jar</div>
      ${c.nextJar.length ? `<ul class="nextlist">${c.nextJar.map(w => `<li>✦ ${esc(w)}</li>`).join('')}</ul>` : ''}
      <p class="say">${c.lines.map(esc).join('<br>')}</p>`;
  });
  s.push(() => `
    <div class="kicker">Your year in one jar</div>
    <img class="cardprev" id="cardPrev" alt="Your shareable year card">
    <div class="row act">
      <button class="btn primary small" id="shareCard">Save my card</button>
      <button class="btn ghost small" id="again">Start over</button>
    </div>
    <p class="fine act">The card shows only counts and colours. No screenshots, no names.</p>`);
  state.slides = s; state.year = year; state.at = 0;
  show('story'); render();
}
const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function render() {
  const el = $('slide'), make = state.slides[state.at];
  el.classList.remove('in'); void el.offsetWidth;
  el.innerHTML = make();
  el.classList.add('in');
  $('pips').innerHTML = state.slides.map((_, i) => `<i class="${i < state.at ? 'done' : i === state.at ? 'now' : ''}"></i>`).join('');
  $('prev').hidden = state.at === 0;
  $('next').hidden = state.at === state.slides.length - 1;
  el.querySelectorAll('[data-wish]').forEach(b => b.addEventListener('click', () => {
    make.wish.came = b.dataset.wish === 'yes';
    render(); setTimeout(go.bind(null, 1), 450);
  }));
  if ($('cardPrev')) drawCard();
  if ($('again')) $('again').addEventListener('click', reset);
}
function go(d) { const n = state.at + d; if (n >= 0 && n < state.slides.length) { state.at = n; render(); } }
$('next').addEventListener('click', () => go(1));
$('prev').addEventListener('click', () => go(-1));
addEventListener('keydown', e => { if (!$('story').classList.contains('on')) return; if (e.key === 'ArrowRight' || e.key === ' ') go(1); if (e.key === 'ArrowLeft') go(-1); });

// ---------- the share card: counts and colours only ----------
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function drawCard() {
  await document.fonts.ready;
  const y = state.year, W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H; const g = c.getContext('2d');
  const [bg, jar] = await Promise.all([loadImg('art/bg-meadow.webp'), loadImg('art/jar.webp')]);
  const s = Math.max(W / bg.width, H / bg.height);
  g.drawImage(bg, (W - bg.width * s) / 2 + 200, H - bg.height * s, bg.width * s, bg.height * s);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(34,12,28,.94)'); grad.addColorStop(.55, 'rgba(42,16,32,.7)'); grad.addColorStop(1, 'rgba(30,10,20,.8)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.fillStyle = '#ffc65c'; g.font = '800 30px Nunito'; g.fillText(`MY ${new Date().getFullYear()} IN FIREFLIES`, W / 2, 120);
  g.save(); g.shadowColor = 'rgba(255,170,60,.6)'; g.shadowBlur = 60; g.drawImage(jar, W / 2 - 260, 160, 520, 520); g.restore();
  g.fillStyle = '#fff3d6'; g.font = '700 150px Fraunces'; g.shadowColor = 'rgba(255,190,80,.6)'; g.shadowBlur = 40;
  g.fillText(String(y.total), W / 2, 830); g.shadowBlur = 0;
  g.fillStyle = '#f3d9bd'; g.font = 'italic 400 44px Fraunces'; g.fillText(`moments that made me glow`, W / 2, 895);
  const parts = Object.entries(COLOURS).filter(([k]) => y.counts[k]);
  const colW = W / Math.max(parts.length, 1);
  parts.forEach(([k, label], i) => {
    const x = colW * i + colW / 2;
    g.fillStyle = HEX[k]; g.shadowColor = HEX[k]; g.shadowBlur = 24;
    g.beginPath(); g.arc(x, 990, 14, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    g.fillStyle = '#fff4e3'; g.font = '800 46px Nunito'; g.fillText(String(y.counts[k]), x, 1060);
    g.fillStyle = '#c9a88f'; g.font = '700 24px Nunito'; g.fillText(label.toLowerCase(), x, 1098);
  });
  const came = state.wishes.filter(w => w.came === true).length;
  const lines = [];
  if (y.brightestMonth) lines.push(`brightest month: ${MONTH[MONTHS3.indexOf(y.brightestMonth.month)]}`);
  if (came) lines.push(`${came} wish${came === 1 ? '' : 'es'} came true`);
  g.fillStyle = '#ffe9c4'; g.font = '600 46px Caveat';
  g.fillText(lines.join('  ·  '), W / 2, 1190);
  g.fillStyle = '#c9a88f'; g.font = '700 22px Nunito'; g.fillText('fireflies · made on my phone, kept on my phone', W / 2, 1290);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const url = URL.createObjectURL(blob); state.urls.push(url);
  if (!$('cardPrev')) return;
  $('cardPrev').src = url;
  $('shareCard').onclick = async () => {
    const file = new File([blob], 'my-year-in-fireflies.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My year in fireflies' }); return; } catch { /* closed */ } }
    const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
  };
}

// ---------- leave nothing behind ----------
function reset() {
  state.urls.forEach(u => URL.revokeObjectURL(u));
  Object.assign(state, { flies: [], wishes: [], urls: [], slides: [], at: 0, sample: false });
  $('jarCount').textContent = '0'; $('fillBar').style.width = '0';
  show('welcome');
}
addEventListener('pagehide', () => state.urls.forEach(u => URL.revokeObjectURL(u)));

// Installable and offline-ready. Skipped on file:// and in private modes that refuse it.
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
