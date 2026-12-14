// Fireflies: read a year of small wins from screenshots, then tell it back as a story.
// Everything happens in this tab. Nothing is uploaded and nothing is saved.
import { catchFirefly, wrapYear, suggestForWish, rankForWish, wishMatches, COLOURS } from './engine.js';
import { lineFor, closing, affirmation, jarLine, teaserFor, monthLine, feelingLine } from './lines.js';

const $ = id => document.getElementById(id);
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const COLOUR = { kind: 'var(--kind)', number: 'var(--number)', first: 'var(--first)', ship: 'var(--ship)', memory: 'var(--memory)' };
const HEX = { kind: '#d99a2b', number: '#5b8fa8', first: '#c97a8a', ship: '#6e8b5e', memory: '#b98a5e' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const wait = ms => new Promise(r => setTimeout(r, ms));
const MAX_FILES = 300, MAX_BYTES = 25 * 1024 * 1024;

const state = { flies: [], wishes: [], urls: [], slides: [], at: 0, busy: false, year: null };
const myName = () => ($('myName').value || '').trim().split(/\s+/)[0].replace(/^./, c => c.toUpperCase());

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
  }).then(async w => { await w.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '300' }); return w; });   // paragraphs keep each message together
  return workerP;
}

// Big screenshots read faster (and just as well) at a sensible size. Dark mode is flipped to dark-on-light,
// which the reader handles far better.
async function forReading(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    const px = g.getImageData(0, 0, c.width, c.height), d = px.data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 37) { sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; n++; }
    if (sum / n < 110) { for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } g.putImageData(px, 0, 0); }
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
    let read = { lines: [] };
    try {
      const img = await forReading(file);
      const { data } = await worker.recognize(img, {}, { text: true, blocks: true });
      const lines = []; let p = 0;
      for (const b of data.blocks || []) for (const para of b.paragraphs) { p++; for (const l of para.lines) lines.push({ p, t: l.text.trim(), c: l.confidence, x: l.bbox.x0, r: l.bbox.x1, y: l.bbox.y0, h: l.bbox.y1 - l.bbox.y0 }); }
      if (data.confidence >= 45) read = { lines, W: img.width || 0 };   // a photo of a sunset reads as noise: treat it as a memory
    } catch { /* unreadable: still a memory */ }
    const fly = catchFirefly(read, file.name, file.lastModified, myName());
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
  yearChoice();
}

// Screenshots from more than one year: let them choose which year this story is about.
function yearChoice() {
  const years = {};
  for (const f of state.flies) if (f.date) years[f.date.getUTCFullYear()] = (years[f.date.getUTCFullYear()] || 0) + 1;
  const ys = Object.keys(years).sort();
  const box = $('yearPick');
  if (ys.length < 2) { box.hidden = true; state.year = ys[0] || 'all'; return; }
  if (state.year === null || (state.year !== 'all' && !years[state.year])) state.year = ys.at(-1);
  box.hidden = false;
  box.innerHTML = `<span>Your jar has moments from ${ys.join(' and ').replace(/ and (?=.* and )/g, ', ')}. Which story?</span>` +
    ys.slice().reverse().map(y => `<button class="chip ${String(state.year) === y ? 'on' : ''}" data-y="${y}">Just ${y} · ${years[y]}</button>`).join('') +
    `<button class="chip ${state.year === 'all' ? 'on' : ''}" data-y="all">All of them · ${state.flies.length}</button>`;
  box.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => { state.year = b.dataset.y; yearChoice(); }));
}
const inYear = () => !state.year || state.year === 'all' ? state.flies : state.flies.filter(f => f.date && String(f.date.getUTCFullYear()) === String(state.year));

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
// ---------- the ones that mattered, and how they felt ----------
const FEELS = [['dream', 'a dream come true'], ['proud', 'proud'], ['seen', 'seen'], ['laughed', 'laughed so much'],
  ['brave', 'brave'], ['grateful', 'grateful'], ['loved', 'loved'], ['relief', 'relieved']];
$('toWishes').addEventListener('click', () => {
  const flies = [...inYear()].sort(byDate);
  state.picks = state.picks?.filter(f => flies.includes(f)) || [];
  const draw = () => {
    $('pickGrid').innerHTML = flies.map((f, i) => { const n = state.picks.indexOf(f);
      return `<div class="ptile ${n >= 0 ? 'on' : ''}"><button class="psel" data-i="${i}" aria-pressed="${n >= 0}" aria-label="Moment ${i + 1}${f.date ? ', ' + when(f.date) : ''}"><img src="${f.url}" alt="" loading="lazy">${n >= 0 ? `<b>${n + 1}</b>` : ''}</button><button class="pzoom" data-z="${i}" aria-label="Open big">⤢</button></div>`; }).join('');
    $('toFeel').disabled = !state.picks.length;
    $('toFeel').textContent = state.picks.length ? `Next (${state.picks.length}) →` : 'Next →';
  };
  $('pickGrid').onclick = e => {
    const z = e.target.closest('[data-z]'); if (z) { openLightbox(flies, +z.dataset.z); return; }
    const b = e.target.closest('[data-i]'); if (!b) return;
    const f = flies[+b.dataset.i], n = state.picks.indexOf(f);
    if (n >= 0) state.picks.splice(n, 1); else if (state.picks.length < 5) state.picks.push(f);
    draw();
  };
  draw(); show('picks');
});
$('skipPicks').addEventListener('click', () => { state.picks = []; openWishes(); });
$('toFeel').addEventListener('click', () => {
  $('feelList').innerHTML = state.picks.map((f, i) => `
    <div class="feelcard">
      <button class="fthumb" data-z="${i}" aria-label="Open big"><img src="${f.url}" alt=""></button>
      <div>
        <div class="chips">${FEELS.map(([k, label]) => `<button class="chip ${f.feel === k ? 'on' : ''}" data-f="${i}" data-k="${k}">${label}</button>`).join('')}</div>
        <input class="note" data-n="${i}" maxlength="90" placeholder="In a few words (optional)" value="${esc(f.note || '')}">
      </div>
    </div>`).join('');
  $('feelList').onclick = e => {
    const z = e.target.closest('[data-z]'); if (z) { openLightbox(state.picks, +z.dataset.z); return; }
    const c = e.target.closest('[data-k]'); if (!c) return;
    const f = state.picks[+c.dataset.f]; f.feel = f.feel === c.dataset.k ? null : c.dataset.k;
    c.parentNode.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x.dataset.k === f.feel));
  };
  $('feelList').oninput = e => { if (e.target.dataset.n) state.picks[+e.target.dataset.n].note = e.target.value.trim(); };
  show('feel');
});
$('feelDone').addEventListener('click', () => openWishes());
function openWishes() {
  $('wishList').innerHTML = '';
  if (state.sample) ['Reach 1,000 followers', 'Ship my first project', 'Speak at a meetup'].forEach(w => wishInput(w));
  else for (let k = 0; k < 3; k++) wishInput();
  show('wishes');
}
$('addWish').addEventListener('click', () => { if ($('wishList').children.length < 6) wishInput().focus(); });
$('skipWishes').addEventListener('click', () => startStory([]));
$('startStory').addEventListener('click', () => startStory([...$('wishList').querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean)));

// ---------- the story ----------
const byDate = (a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0);
const when = d => d ? `${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}${state.year === 'all' ? ' ' + d.getUTCFullYear() : ''}` : '';
const monthName = m => `${MONTH[m.m]}${state.year === 'all' ? ' ' + m.y : ''}`;

function startStory(wishTexts) {
  const flies = inYear(), me = myName();
  const year = wrapYear(flies);
  const y0 = year.firstCaught?.date.getUTCFullYear(), y1 = year.lastCaught?.date.getUTCFullYear();
  const span = state.year === 'all' && y0 && y1 && y0 !== y1 ? `${y0}–${y1}` : null;
  const yearLabel = span || (state.year && state.year !== 'all' ? state.year : (year.lastCaught?.date.getUTCFullYear() || new Date().getFullYear()));
  state.wishes = wishTexts.map(text => { const s = suggestForWish(text, flies); return { text, came: null, fly: s?.fly || null, suggested: !!s }; });
  state.label = yearLabel; state.storyFlies = flies;
  const s = [];
  const add = (fn, opts = {}) => { Object.assign(fn, opts); s.push(fn); return fn; };
  const mon = d => MONTH[d.getUTCMonth()];
  const list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] || '';

  // 1. The jar lights up.
  add(() => `
    <div class="kicker">${me ? `${esc(me)}, your` : 'Your'} ${esc(yearLabel)}</div>
    <img class="jarimg glowjar" src="art/jar-full.webp" alt="">
    <div class="big" data-count="${year.total}">0</div>
    <p class="say">little lights you caught this year.</p>
    <div class="dots">${Object.entries(COLOURS).filter(([k]) => year.counts[k]).map(([k, label]) => `<span><i style="--c:${COLOUR[k]}"></i>${year.counts[k]} ${year.counts[k] === 1 ? ONE[k] : label.toLowerCase()}</span>`).join('')}</div>
    <div class="tap">tap to open the jar</div>`, { chime: 'open' });

  // 2–3. Then and now: where the light came from.
  const a = year.arc;
  if (a && a.kind === 'outward') {
    add(() => `
      <div class="kicker">${esc(mon(a.early[0].date))} – ${esc(mon(a.earlyEnd))}</div>
      <p class="say lead">At the start, the light came from close by.</p>
      ${a.earlyNames.length ? `<div class="people">${a.earlyNames.slice(0, 4).map((n, i) => `<div><span style="--c:${Object.values(HEX)[i % 5]}">${esc(n[0])}</span><b>${esc(n)}</b></div>`).join('')}</div>` : ''}
      <p class="hand">${a.early.length - a.early.filter(f => f.world).length} of your first ${a.early.length} came from people who already knew you.</p>`);
    add(() => floatHTML(a.worldLate, `
      <div class="kicker">${esc(mon(a.lateStart))} – ${esc(mon(a.late.at(-1).date))}</div>
      <p class="say lead">Then people you’d never met started saying it too.</p>`,
      `<p class="hand">${a.worldLate.length} moments from ${a.lateNames.length || 'so many'} ${a.lateNames.length === 1 ? 'person' : 'people'}${a.platforms.length ? ` on ${esc(list(a.platforms))}` : ''}.</p>
       ${a.firstWorld ? `<p class="fine">It started on ${esc(when(a.firstWorld.date))}${a.firstWorld.first ? `, with ${esc(a.firstWorld.first)}` : ''}.</p>` : ''}`), { gallery: a.worldLate, chime: 'peak', bright: true });
  } else if (a && a.kind === 'world') {
    add(() => floatHTML(a.worldAll, `
      <div class="kicker">Out in the world</div>
      <p class="say lead">People you’d never met took the time to say it.</p>`,
      `<p class="hand">${a.worldAll.length} moments${a.names.length ? ` from ${esc(list(a.names.slice(0, 3)))}${a.names.length > 3 ? ' and more' : ''}` : ''}.</p>`), { gallery: a.worldAll, chime: 'peak', bright: true });
  } else {
    const kind = flies.filter(f => f.quote && !f.mine && f.words.length).sort((x, y) => y.warmth - x.warmth);
    if (kind.length) add(() => floatHTML(kind, `
      <div class="kicker">What they said</div>
      <p class="say lead">Some people saw you before you saw yourself.</p>`, ''), { gallery: kind, chime: 'peak', bright: true });
  }

  // 4. Your biggest cheerleader.
  const top = year.cheer[0];
  if (top && top.n >= 2) {
    const theirs = flies.filter(f => f.first && f.first.toLowerCase() === top.first.toLowerCase()).sort(byDate);
    add(() => `
      <div class="kicker">Your biggest cheerleader</div>
      <div class="big word">${esc(top.first)}</div>
      <p class="say">showed up ${top.n} times this year${theirs[0]?.date ? `, from ${esc(mon(theirs[0].date))}${theirs.at(-1).date && mon(theirs.at(-1).date) !== mon(theirs[0].date) ? ` to ${esc(mon(theirs.at(-1).date))}` : ''}` : ''}.</p>
      <div class="strip act">${theirs.slice(0, 8).map((f, i) => `<button class="tile" data-open="${i}" style="--c:${COLOUR[f.kind]}" aria-label="Open"><img src="${f.url}" alt=""></button>`).join('')}</div>
      ${year.cheer.length > 1 ? `<p class="fine">And ${esc(list(year.cheer.slice(1, 4).map(p => p.first)))} right behind.</p>` : ''}`, { gallery: theirs, chime: 'soft' });
  }

  // 5. The brightest stretch.
  if (year.brightestMonth && year.brightestMonth.n >= 3) add(() => {
    const ms = year.months.slice(-12), max = Math.max(...ms.map(m => m.n));
    return `
    <div class="kicker">Your brightest month</div>
    <div class="big word">${esc(MONTH[year.brightestMonth.m])}</div>
    <div class="months grow" style="grid-template-columns:repeat(${ms.length},1fr)">${ms.map((m, i) => `<div class="${m.k === year.brightestMonth.k ? 'top' : ''}"><i style="height:${m.n ? 12 + (m.n / max) * 88 : 0}%;animation-delay:${i * 60}ms"></i><span>${SHORT[m.m]}</span></div>`).join('')}</div>
    <p class="say"><span data-count="${year.brightestMonth.n}">0</span> fireflies in ${esc(monthName(year.brightestMonth))}.${year.bestDay ? `<br>And ${year.bestDay.n} in a single day, on ${esc(when(year.bestDay.date))}.` : ''}</p>`;
  }, { chime: 'soft' });
  if (year.biggestNumber) add(() => `
    <div class="kicker">Your biggest number</div>
    <div class="big" style="color:var(--number)">${esc(year.biggestNumber.raw)}</div>
    <p class="say">${esc(year.biggestNumber.what)}${year.biggestNumber.date ? `, in ${esc(mon(year.biggestNumber.date))}` : ''}.</p>`, { chime: 'soft' });

  // The heart of it: the moments they chose, in their words.
  const picks = (state.picks || []).filter(f => flies.includes(f)).sort(byDate);
  if (picks.length) {
    add(() => `
      <img class="jarimg glowjar small" src="art/jar-full.webp" alt="">
      <p class="say lead">And then, the ${picks.length === 1 ? 'moment' : `${picks.length} moments`} that mattered most.</p>
      <p class="hand">The ones you chose.</p>`, { chime: 'soft' });
    for (const f of picks) add(() => `
      ${f.date ? `<div class="kicker">${esc(when(f.date))}</div>` : ''}
      <p class="say lead">${esc(feelingLine(f))}</p>
      <figure class="moment hero-moment act" data-open="0"><img src="${f.url}" alt="Your moment. Tap to open."></figure>
      ${f.note ? `<p class="hand note">“${esc(f.note)}”</p>` : ''}`, { gallery: [f], chime: f.feel === 'dream' ? 'peak' : 'open', bright: f.feel === 'dream' || f.feel === 'proud' });
  }

  // 6. The wishes, each its own chapter.
  if (state.wishes.length) add(() => `
    <img class="hero small" src="art/wish.webp" alt="">
    <div class="kicker">Your wishes</div>
    <p class="say lead">You made ${state.wishes.length === 1 ? 'one wish' : `${state.wishes.length} wishes`} for this year.<br>Let’s see where ${state.wishes.length === 1 ? 'it' : 'they'} went.</p>`, { chime: 'soft' });
  for (const w of state.wishes) {
    w.near = wishMatches(w.text, flies).slice(0, 3).map(x => x.f);
    add(() => w.picking ? pickerHTML(w, flies) : w.came === true ? cameHTML(w) : w.came === false ? notYetHTML(w) : askHTML(w), { wish: w });
  }

  // 7. What it all adds up to, and next year's jar.
  add(() => {
    const c = closing(year, state.wishes.map(w => ({ text: w.text, came: w.came === true })), me, picks);
    return `
      <div class="kicker">${me ? `${esc(me)}, look` : 'Look'} what you did</div>
      <p class="say">${c.lines.map(esc).join('<br>')}</p>`;
  }, { chime: 'soft' });
  add(() => {
    const aff = jarAffirmations();
    return `
      <img class="hero small" src="art/jar-next.webp" alt="">
      <div class="kicker">Next year’s jar</div>
      ${aff.length ? `<ul class="affirm">${aff.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : `<p class="say">Your jar is empty and full of room.<br>What will you catch next?</p>`}`;
  }, { chime: 'peak' });

  // 8. Every firefly, to browse at leisure.
  const all = [...flies].sort(byDate);
  add(() => `
    <div class="kicker">The whole jar</div>
    <p class="hand">All ${all.length}, in the order you caught them. Tap any to open.</p>
    <div class="alljar act">${all.map((f, i) => `<button class="tile" data-open="${i}" style="--c:${COLOUR[f.kind]}" aria-label="Open moment ${i + 1}"><img src="${f.url}" alt="" loading="lazy"></button>`).join('')}</div>`, { gallery: all });

  // 9. The wallpaper.
  add(() => `
    <div class="kicker">Your year, on your lock screen</div>
    <img class="cardprev tall" id="cardPrev" alt="Your year as a phone wallpaper">
    <div class="row act">
      <button class="btn primary small" id="shareCard">Save wallpaper</button>
      <button class="btn ghost small" id="again">Start over</button>
    </div>
    <p class="fine act">Only counts, colours and your own wishes. No screenshots, no one else’s names.</p>`, { chime: 'open' });

  state.slides = s; state.yearData = year; state.at = 0;
  music.start();
  show('story'); render();
}

// Their own words rise out of the jar, one after another, like fireflies. Tap one to see the screenshot.
function floatHTML(flies, top, bottom) {
  // People and words from the moments they chose belong to their own chapter, not to this one.
  const mine = state.picks || [], theirNames = new Set(mine.map(f => f.first).filter(Boolean)), theirWords = new Set(mine.map(f => (f.quote || '').slice(0, 40)));
  let qs = flies.filter(f => f.quote && f.quote.length >= 12 && !f.mine && !mine.includes(f) && !theirNames.has(f.first) && !theirWords.has(f.quote.slice(0, 40))).sort((x, y) => (y.first ? 4 : 0) + y.warmth - (x.first ? 4 : 0) - x.warmth).slice(0, 5);
  const named = qs.filter(f => f.first); if (named.length >= 3) qs.splice(0, qs.length, ...named);
  return `${top}
    <div class="floaters act">${qs.map((f, i) => `<button class="fq" data-open="${flies.indexOf(f)}" style="--d:${0.5 + i * 0.9}s;--x:${[-18, 22, -8, 16, -24][i]}px">
      “${esc(f.quote.length > 80 ? f.quote.slice(0, 78).replace(/\s+\S*$/, '') + '…' : f.quote)}”${f.first ? `<cite>${esc(f.first)}${f.platform && f.platform !== 'public' ? `, on ${esc(f.platform)}` : ''}</cite>` : ''}</button>`).join('')}
      <img class="floatjar" src="art/jar-full.webp" alt=""></div>
    ${bottom}`;
}

const ONE = { kind: 'kind word', number: 'number', first: 'first', ship: 'win', memory: 'memory' };
const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function askHTML(w) {
  return `
    <div class="kicker">You wished for</div>
    <div class="wishcard"><div class="w">“${esc(w.text)}”</div>${w.fly ? `<img src="${w.fly.url}" alt="A moment that might be this wish">` : ''}</div>
    <p class="hand">${w.fly ? 'Is this the moment it came true?' : 'Did it come true?'}</p>
    <div class="choice act">
      ${w.fly ? `<button class="btn primary small" data-wish="yes">Yes, this one ✨</button><button class="btn ghost small" data-wish="pick">Pick another</button>`
        : `<button class="btn primary small" data-wish="pick">Yes! I’ll show you</button>`}
      <button class="btn ghost small" data-wish="no">Not yet</button>
    </div>`;
}
function cameHTML(w) {
  return `
    <div class="kicker">You wished for it. It came true.</div>
    <div class="wishcard came"><div class="w">“${esc(w.text)}”</div>${w.fly ? `<img src="${w.fly.url}" alt="The moment it came true">${w.fly.date ? `<p class="wq">${esc(when(w.fly.date))}</p>` : ''}` : ''}</div>
    <p class="say affirm1">${esc(affirmation(w.text, true))}</p>
    <button class="linkbtn act" data-wish="reset">change my answer</button>`;
}
function notYetHTML(w) {
  const near = w.near.filter(f => f !== w.fly);
  return `
    <div class="kicker">Still on its way</div>
    <div class="wishcard"><div class="w">“${esc(w.text)}”</div></div>
    <p class="hand">You’re closer than you think.</p>
    ${near.length ? `<div class="evidence">${near.map(f => `<img src="${f.url}" alt="">`).join('')}</div>
      <p class="fine">${near.length === 1 ? 'This moment already points' : `These ${near.length} moments already point`} toward it.</p>` : ''}
    <p class="say affirm1">${esc(affirmation(w.text, false))}</p>
    <button class="linkbtn act" data-wish="reset">change my answer</button>`;
}
// Next year's jar: an affirmation for every wish still on its way, and one to keep for each that came true.
function jarAffirmations() {
  const seen = new Set(), out = [];
  for (const w of [...state.wishes.filter(w => w.came !== true), ...state.wishes.filter(w => w.came === true)]) {
    const t = jarLine(w.text); if (!seen.has(t)) { seen.add(t); out.push(t); }
  }
  return out.slice(0, 5);
}
async function drawWallpaper() {
  await document.fonts.ready;
  const W = 1080, H = 2340, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const jar = await loadImg('art/jar-next.webp');
  g.fillStyle = '#faf6ee'; g.fillRect(0, 0, W, H);
  const warm = g.createRadialGradient(W / 2, 300, 50, W / 2, 300, 1100); warm.addColorStop(0, 'rgba(244,226,196,.95)'); warm.addColorStop(1, 'rgba(244,226,196,0)');
  g.fillStyle = warm; g.fillRect(0, 0, W, H);
  const sage = g.createRadialGradient(W / 2, H, 50, W / 2, H, 1000); sage.addColorStop(0, 'rgba(222,232,212,.9)'); sage.addColorStop(1, 'rgba(222,232,212,0)');
  g.fillStyle = sage; g.fillRect(0, 0, W, H);
  { const jh = 520, jw = jh * jar.width / jar.height; g.drawImage(jar, W / 2 - jw / 2, 560, jw, jh); }
  g.textAlign = 'center';
  g.fillStyle = '#8a6a3e'; g.font = '700 30px Nunito'; g.fillText(myName() ? `${myName().toUpperCase()}’S JAR` : 'MY JAR', W / 2, 1180);
  const wrap = (t, max) => { const out = []; let line = ''; for (const word of t.split(' ')) { const tryL = line ? line + ' ' + word : word; if (g.measureText(tryL).width > max && line) { out.push(line); line = word; } else line = tryL; } if (line) out.push(line); return out; };
  g.fillStyle = '#2e2a22'; g.font = 'italic 500 58px Cormorant';
  let y = 1290;
  for (const t of jarAffirmations()) { for (const l of wrap(t, 860)) { g.fillText(l, W / 2, y); y += 70; } y += 40; }
  g.fillStyle = '#9a8f7e'; g.font = '700 24px Nunito'; g.fillText('fireflies', W / 2, H - 120);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'my-fireflies-wallpaper.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My jar for next year' }); return; } catch { /* closed */ } }
  const url = URL.createObjectURL(blob); state.urls.push(url);
  const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
}

// Tap the moment a wish came true. The likeliest moments come first.
function pickerHTML(w, flies) {
  const picks = (state.picks || []).filter(f => flies.includes(f));
  const ranked = [...picks, ...rankForWish(w.text, flies).filter(f => !picks.includes(f))], shown = ranked.slice(0, w.showAll ? ranked.length : 18);
  return `
    <div class="kicker">“${esc(w.text)}”</div>
    <p class="hand">Tap the moment it came true</p>
    <div class="picker act">${shown.map((f, i) => `<button class="pick" data-pick="${flies.indexOf(f)}" aria-label="Moment ${i + 1}"><img src="${f.url}" alt="" loading="lazy"></button>`).join('')}</div>
    <div class="row act">
      ${ranked.length > shown.length ? `<button class="btn ghost small" data-wish="all">Show all ${ranked.length}</button>` : ''}
      <button class="btn ghost small" data-wish="back">Back</button>
    </div>`;
}

function render() {
  const el = $('slide'), make = state.slides[state.at];
  el.classList.remove('in'); void el.offsetWidth;
  el.innerHTML = make();
  el.classList.add('in');
  $('pips').innerHTML = state.slides.map((_, i) => `<i class="${i < state.at ? 'done' : i === state.at ? 'now' : ''}"></i>`).join('');
  $('prev').hidden = state.at === 0;
  $('next').hidden = state.at === state.slides.length - 1;
  el.querySelectorAll('[data-wish]').forEach(b => b.addEventListener('click', () => {
    const w = make.wish, a = b.dataset.wish;
    if (a === 'pick') { w.picking = true; render(); return; }
    if (a === 'back') { w.picking = false; render(); return; }
    if (a === 'all') { w.showAll = true; render(); return; }
    if (a === 'reset') { w.came = null; render(); return; }
    w.came = a === 'yes'; if (a === 'no' && w.suggested) w.fly = null;
    render();
  }));
  el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const w = make.wish; w.fly = state.storyFlies[+b.dataset.pick]; w.came = true; w.picking = false;
    render();
  }));
  if ($('cardPrev')) drawCard();
  // Numbers count up, the background brightens on the big reveals, and a few notes ring out.
  el.querySelectorAll('[data-count]').forEach(n => {
    const to = +n.dataset.count, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 1400); n.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  document.body.classList.toggle('bright', !!make.bright);
  if (make.chime) music.chime(make.chime);
  el.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); openLightbox(make.gallery, +b.dataset.open); }));
  if ($('again')) $('again').addEventListener('click', reset);
}
function go(d) { const n = state.at + d; if (n >= 0 && n < state.slides.length) { state.at = n; render(); } }
$('next').addEventListener('click', () => go(1));
$('prev').addEventListener('click', () => go(-1));
addEventListener('keydown', e => {
  if (!$('lightbox').hidden) { if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowRight' && lb.i < lb.list.length - 1) { lb.i++; showLb(); } if (e.key === 'ArrowLeft' && lb.i > 0) { lb.i--; showLb(); } return; }
  if (!$('story').classList.contains('on')) return; if (e.key === 'ArrowRight' || e.key === ' ') go(1); if (e.key === 'ArrowLeft') go(-1); });

// ---------- the wallpaper: counts, colours and your own wishes ----------
// Phone-shaped, with the top kept soft and empty for the lock-screen clock and the bottom clear for its buttons.
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function drawCard() {
  await document.fonts.ready;
  const y = state.yearData, W = 1179, H = 2556, c = document.createElement('canvas');
  c.width = W; c.height = H; const g = c.getContext('2d');
  const jar = await loadImg('art/jar-full.webp');
  // Warm dusk at the top fading to ivory, sage at the very bottom.
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f3dcb4'); sky.addColorStop(.32, '#f8ecd6'); sky.addColorStop(.7, '#faf6ee'); sky.addColorStop(1, '#e3ead6');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const glow = (x, yy, r, a) => { const gr = g.createRadialGradient(x, yy, 0, x, yy, r); gr.addColorStop(0, `rgba(255,214,120,${a})`); gr.addColorStop(.35, `rgba(240,196,90,${a * .45})`); gr.addColorStop(1, 'rgba(240,196,90,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, yy, r, 0, Math.PI * 2); g.fill(); };
  // Fireflies drifting up out of the jar.
  let seed = (y.total * 7919) % 233280; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 26; i++) { const x = 160 + rnd() * (W - 320), yy = 820 + rnd() * 520, r = 10 + rnd() * 26; glow(x, yy, r * 2.6, .35 + rnd() * .45); g.fillStyle = 'rgba(255,240,190,.95)'; g.beginPath(); g.arc(x, yy, r * .16, 0, Math.PI * 2); g.fill(); }
  glow(W / 2, 1380, 520, .28);
  { const jh = 640, jw = jh * jar.width / jar.height; g.drawImage(jar, W / 2 - jw / 2, 1010, jw, jh); }
  g.textAlign = 'center';
  g.fillStyle = '#2e2a22'; g.font = '700 132px Nunito'; g.fillText(String(y.total), W / 2, 1785);   // Cormorant's old-style 1 reads as I
  g.fillStyle = '#5e5648'; g.font = 'italic 500 50px Cormorant'; g.fillText('moments that made me glow', W / 2, 1855);
  // Colours as little dots with their counts.
  const parts = Object.entries(COLOURS).filter(([k]) => y.counts[k]);
  const gap = 170, x0 = W / 2 - (parts.length - 1) * gap / 2;
  parts.forEach(([k, label], i) => { const x = x0 + i * gap; glow(x, 1930, 34, .5); g.fillStyle = HEX[k]; g.beginPath(); g.arc(x, 1930, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2e2a22'; g.font = '700 34px Nunito'; g.fillText(String(y.counts[k]), x, 1990); g.fillStyle = '#9a8f7e'; g.font = '700 20px Nunito'; g.fillText(label.toLowerCase(), x, 2020); });
  // How the year felt, in the words they chose.
  const felt = [...new Set((state.picks || []).map(f => FEELS.find(([k]) => k === f.feel)?.[1]).filter(Boolean))];
  if (felt.length) { g.fillStyle = '#8a6a3e'; g.font = 'italic 500 40px Cormorant'; g.fillText(fit(g, `this year I felt ${felt.join(', ').replace(/, ([^,]*)$/, ' and $1')}`, W - 160), W / 2, 2072); }
  // Their own wishes, as affirmations.
  const aff = jarAffirmations().slice(0, felt.length ? 2 : 3);
  g.fillStyle = '#5c7a4e'; g.font = 'italic 500 44px Cormorant';
  const top0 = felt.length ? 2150 : 2110;
  aff.forEach((t, i) => g.fillText(fit(g, '✦ ' + t, W - 160), W / 2, top0 + i * 62));
  g.fillStyle = '#8a6a3e'; g.font = '700 22px Nunito';
  g.fillText(`${myName() ? myName().toUpperCase() + '’S' : 'MY'} ${String(state.label).toUpperCase()} IN FIREFLIES`, W / 2, top0 + aff.length * 62 + 40);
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
// Shrink a line until it fits.
function fit(g, t, max) { let size = parseInt(g.font.match(/(\d+)px/)[1], 10); while (g.measureText(t).width > max && size > 26) { size -= 2; g.font = g.font.replace(/\d+px/, size + 'px'); } return t; }

// ---------- open a screenshot big ----------
const lb = { list: [], i: 0 };
function openLightbox(list, i) { lb.list = list; lb.i = i; showLb(); $('lightbox').hidden = false; $('lbClose').focus(); }
function showLb() {
  const f = lb.list[lb.i]; if (!f) return;
  $('lbImg').src = f.url;
  $('lbCap').textContent = [f.date ? `${f.date.getUTCDate()} ${MONTH[f.date.getUTCMonth()]}` : '', f.first ? `from ${f.first}` : ''].filter(Boolean).join(' · ') + (lb.list.length > 1 ? `   ${lb.i + 1} / ${lb.list.length}` : '');
  $('lbPrev').hidden = lb.i === 0; $('lbNext').hidden = lb.i === lb.list.length - 1;
}
const closeLb = () => { $('lightbox').hidden = true; $('lbImg').removeAttribute('src'); };
$('lbClose').addEventListener('click', closeLb);
$('lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox' || e.target.id === 'lbImg') closeLb(); });
$('lbPrev').addEventListener('click', e => { e.stopPropagation(); lb.i--; showLb(); });
$('lbNext').addEventListener('click', e => { e.stopPropagation(); lb.i++; showLb(); });
{ let x0 = null; $('lightbox').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  $('lightbox').addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (dx < -50 && lb.i < lb.list.length - 1) { lb.i++; showLb(); } else if (dx > 50 && lb.i > 0) { lb.i--; showLb(); } }); }

// ---------- a music box, played right here on the phone (no files, nothing downloaded) ----------
const music = (() => {
  let ctx = null, master = null, on = true, timer = null, playing = false;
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
    master = ctx.createGain(); master.gain.value = on ? .45 : 0;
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
    chime(kind) {
      if (!ctx || !on) return;
      const t = ctx.currentTime + .06, notes = kind === 'peak' ? [0, 2, 4, 5, 7] : kind === 'open' ? [0, 2, 4] : [4, 2];
      notes.forEach((n, i) => bell(scale[n], t + i * .13, .09));
    },
    toggle() { on = !on; if (ctx) { master.gain.setTargetAtTime(on ? .45 : 0, ctx.currentTime, .1); if (on) loop(); else clearTimeout(timer); } return on; },
    stop() { clearTimeout(timer); playing = false; if (ctx) { ctx.close().catch(() => {}); ctx = null; } },
  };
})();
$('soundBtn').addEventListener('click', e => { e.stopPropagation(); const on = music.toggle(); $('soundBtn').textContent = on ? '♪ on' : '♪ off'; $('soundBtn').setAttribute('aria-pressed', String(on)); });

// ---------- leave nothing behind ----------
function reset() {
  state.urls.forEach(u => URL.revokeObjectURL(u));
  closeLb(); music.stop(); document.body.classList.remove('bright');
  Object.assign(state, { picks: [], flies: [], wishes: [], urls: [], slides: [], at: 0, sample: false, year: null });
  $('yearPick').hidden = true;
  $('jarCount').textContent = '0'; $('fillBar').style.width = '0';
  show('welcome');
}
addEventListener('pagehide', () => state.urls.forEach(u => URL.revokeObjectURL(u)));

// Installable and offline-ready. Skipped on file:// and in private modes that refuse it.
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
