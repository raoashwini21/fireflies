// Fireflies engine: turns the text read from a screenshot into a "firefly",
// then wraps a year of fireflies into a story. No network, no storage.

// ---------- when was it caught? ----------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Screenshot apps put the date in the file name; fall back to the file's own date.
export function dateFromName(name, lastModified) {
  const pats = [
    /(20\d\d)-(\d\d)-(\d\d)/,            // Screenshot 2026-03-02 at …
    /(20\d\d)(\d\d)(\d\d)[-_]/,          // Screenshot_20260214-183302, IMG_20260417_101530
    /(\d\d)[-.](\d\d)[-.](20\d\d)/,      // 14-02-2026
  ];
  for (const [k, re] of pats.entries()) {
    const m = name.match(re);
    if (!m) continue;
    const [y, mo, d] = k === 2 ? [m[3], m[2], m[1]] : [m[1], m[2], m[3]];
    const dt = new Date(Date.UTC(+y, +mo - 1, +d));
    if (!isNaN(dt) && +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31) return dt;
  }
  return lastModified ? new Date(lastModified) : null;
}

// ---------- what kind of light is it? ----------
const KIND = [
  'great', 'amazing', 'awesome', 'love', 'loved', 'thank', 'thanks', 'grateful', 'proud', 'helpful', 'useful',
  'brilliant', 'incredible', 'inspiring', 'inspired', 'saved', 'well done', 'good job', 'great job', 'congrats',
  'congratulations', 'kudos', 'appreciate', 'keep going', 'nailed', 'fantastic', 'impressive', 'beautiful', 'clear',
  'insightful', 'valuable', 'gem', 'fire', 'killer', 'best', 'clearest', 'bookmarked', 'favourite', 'favorite', 'smart', 'love this',
];
const FIRST = ['first time', 'my first', 'your first', 'first ever', 'for the first', 'first project', 'first sale',
  'first client', 'first customer', 'debut', 'first'];
const SHIP = ['launched', 'launch', 'shipped', 'ship', 'published', 'live now', 'released', 'came 1st', 'came 2nd',
  'came 3rd', 'top 3', 'winner', 'won', 'finalist', 'accepted', 'hired', 'promoted', 'offer'];
const NUMWORDS = ['impressions', 'views', 'followers', 'subscribers', 'reply rate', 'open rate', 'clicks', 'signups',
  'sign-ups', 'users', 'subscriber', 'revenue', 'sales', 'likes', 'reposts', 'downloads', 'stars', 'visitors', 'members', 'mrr', '%'];

const has = (t, words) => words.filter(w => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i').test(t));

// The biggest-looking number in the text, with what it counts.
export function bigNumber(text) {
  const re = /([₹$€£]?\s?\d{1,3}(?:[,\s]\d{3})+(?:\.\d+)?|[₹$€£]?\s?\d+(?:\.\d+)?)\s*(%|k\b|K\b)?/g;
  let best = null, m;
  while ((m = re.exec(text))) {
    const raw = m[0].trim();
    let v = parseFloat(m[1].replace(/[₹$€£\s,]/g, ''));
    if (isNaN(v)) continue;
    if (/^20\d\d$/.test(m[1].trim()) && !m[2]) continue;          // a year, not a win
    if (m[2] && /k/i.test(m[2])) v *= 1000;
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 40).toLowerCase();
    const before = text.slice(Math.max(0, m.index - 40), m.index).toLowerCase();
    const what = NUMWORDS.find(w => after.includes(w) || before.includes(w));
    // A change like "+312% vs last post" is a detail; the headline count is the win.
    const isDelta = /[+↑▲]\s*$/.test(before) || /^\s*(vs|more|than|up|increase)/.test(after);
    const score = (m[2] === '%' ? 30 : Math.log10(v + 1) * 10) + (what ? 40 : 0) - (isDelta ? 35 : 0);
    if (!best || score > best.score) best = { raw: raw.replace(/\s+/g, ' '), value: v, what: what || null, score };
  }
  return best && (best.what || best.value >= 100 || /%/.test(best.raw)) ? best : null;
}

// Pick a probable person's name: a short capitalised line near the top that isn't a sentence.
export function guessPerson(lines) {
  for (const l of lines.slice(0, 4)) {
    const s = l.replace(/[^\p{L}\s.'()-]/gu, '').trim();
    if (!s || s.length > 32) continue;
    const words = s.split(/\s+/).filter(Boolean);
    if (words.length < 1 || words.length > 4) continue;
    if (!/^\p{Lu}/u.test(words[0])) continue;
    if (/^(you|your|post|reply|thanks|thank|saw|loved|this|great|first|new|just|today|congrats|congratulations|hey|hi)$/i.test(words[0])) continue;
    return s;
  }
  return null;
}

export const initials = name => name ? name.replace(/\(.*?\)/g, '').split(/[\s-]+/).filter(w => /^\p{Lu}/u.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || name[0].toUpperCase() : '?';

// One screenshot's text → one firefly.
export function catchFirefly(text, name = '', lastModified = 0) {
  const clean = text.replace(/[|_~]+/g, ' ').replace(/[ \t]+/g, ' ').trim();
  const lines = clean.split(/\n+/).map(s => s.trim()).filter(Boolean);
  const kinds = has(clean, KIND), firsts = has(clean, FIRST), ships = has(clean, SHIP);
  const num = bigNumber(clean);
  const realFirst = firsts.some(f => f !== 'first');
  // Decide the colour: a striking number wins, then firsts, then ships, then kind words.
  let kind = 'kind';
  // A photo with hardly any words is a memory, not a message.
  const letters = (clean.match(/\p{L}/gu) || []).length;
  if (letters < 12 && !num && !kinds.length && !ships.length && !firsts.length) kind = 'memory';
  else if (num && (num.what || num.value >= 500) && kinds.length < 3) kind = 'number';
  else if (realFirst) kind = 'first';
  else if (ships.length && kinds.length < 2) kind = 'ship';
  else if (num) kind = 'number';
  const person = ['number', 'ship', 'memory'].includes(kind) ? null : guessPerson(lines);
  // Warmth: how glowing the words are, so we can find the brightest firefly.
  const warmth = kinds.length * 2 + (/[!❤🙌👏🎉🔥✨💛]/u.test(clean) ? 1 : 0) + (firsts.length ? 1 : 0);
  return {
    name, date: dateFromName(name, lastModified), kind, words: kinds.map(w => w.toLowerCase()), number: num,
    person, who: person ? initials(person) : null, warmth, text: clean,
  };
}

// ---------- the year, wrapped ----------
export const COLOURS = { kind: 'Kind words', number: 'Numbers', first: 'Firsts', ship: 'Shipped', memory: 'Memories' };

export function wrapYear(flies) {
  const dated = flies.filter(f => f.date).sort((a, b) => a.date - b.date);
  const byMonth = Array.from({ length: 12 }, (_, i) => dated.filter(f => f.date.getUTCMonth() === i));
  const counts = Object.fromEntries(Object.keys(COLOURS).map(k => [k, flies.filter(f => f.kind === k).length]));
  const active = byMonth.map((m, i) => ({ i, n: m.length }));
  const brightestMonth = active.reduce((a, b) => (b.n > a.n ? b : a), active[0]);
  // The quiet month: fewest fireflies between the first and last month you caught any.
  const lo = dated.length ? dated[0].date.getUTCMonth() : 0, hi = dated.length ? dated.at(-1).date.getUTCMonth() : 11;
  const span = active.slice(lo, hi + 1);
  const quietMonth = span.length > 2 ? span.reduce((a, b) => (b.n < a.n ? b : a), span[0]) : null;
  const people = {};
  for (const f of flies) if (f.who) people[f.who] = (people[f.who] || 0) + 1;
  const cheer = Object.entries(people).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([who, n]) => ({ who, n }));
  const words = {};
  for (const f of flies) for (const w of new Set(f.words)) words[w] = (words[w] || 0) + 1;
  const topWords = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);
  const nums = flies.filter(f => f.number).sort((a, b) => b.number.score - a.number.score);
  const brightest = [...flies].sort((a, b) => b.warmth - a.warmth)[0] || null;
  const firstStranger = dated.find(f => f.kind === 'first') || null;
  return {
    total: flies.length, counts, byMonth: byMonth.map(m => m.length),
    brightestMonth: brightestMonth && brightestMonth.n ? { month: MONTHS[brightestMonth.i], n: brightestMonth.n } : null,
    quietMonth: quietMonth ? { month: MONTHS[quietMonth.i], n: quietMonth.n } : null,
    cheer, topWords, biggestNumber: nums[0] ? { raw: nums[0].number.raw, what: nums[0].number.what, date: nums[0].date } : null,
    brightest, firstOne: firstStranger, firstCaught: dated[0] || null, lastCaught: dated.at(-1) || null,
  };
}

// ---------- wishes ----------
// Suggest which moment might be a wish come true, by shared meaningful words. The person decides.
const STOP = new Set('i a an the to of in on for and or my me be get got have more some this that with at it is was will want wish'.split(' '));
const stem = w => w.toLowerCase().replace(/(ing|ed|es|s)$/, '');
const keywords = t => new Set((t.toLowerCase().match(/[\p{L}\d]+/gu) || []).filter(w => w.length > 2 && !STOP.has(w)).map(stem));
export function suggestForWish(wish, flies) {
  const k = keywords(wish);
  if (!k.size) return null;
  let best = null;
  for (const f of flies) {
    const fk = keywords(f.text + ' ' + (f.number?.what || ''));
    let hit = 0; for (const w of k) if (fk.has(w)) hit++;
    if (hit && (!best || hit > best.hit)) best = { fly: f, hit };
  }
  return best ? best.fly : null;
}
