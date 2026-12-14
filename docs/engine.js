// Fireflies engine: turns what was read from a screenshot into a "firefly",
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

// ---------- words that matter ----------
const KIND = [
  'great', 'amazing', 'awesome', 'love', 'loved', 'loving', 'thank', 'thanks', 'thank you', 'grateful', 'proud', 'helpful', 'useful',
  'brilliant', 'incredible', 'inspiring', 'inspired', 'well done', 'good job', 'great job', 'good work', 'great work', 'congrats',
  'congratulations', 'kudos', 'appreciate', 'appreciated', 'keep going', 'keep pushing', 'keep it up', 'nailed', 'fantastic',
  'impressive', 'beautiful', 'insightful', 'valuable', 'gem', 'killing it', 'crushing', 'legend', 'master', 'rockstar', 'star',
  'clearest', 'bookmarked', 'favourite', 'favorite', 'smart', 'phenomenal', 'excellent', 'perfect', 'nice', 'very nice', 'wow',
  'respect', 'happy birthday', 'superb', 'genius', 'warms my heart', 'saviour', 'savior', 'cute', 'sweetheart', 'kind', 'rare',
  'exactly what', 'work ethic', 'props', 'shoutout', 'shout out', 'impressed', 'delighted', 'well deserved', 'deserve', 'deserved',
  'lovely', 'unreal', 'so good', 'badhiya', 'shabaash', 'mast', 'superb', 'blessed', 'glad', 'carried', 'couldn\'t have done it',
];
const FIRST = ['first time', 'my first', 'your first', 'first ever', 'for the first', 'first project', 'first sale',
  'first client', 'first customer', 'first lead', 'debut'];
const SHIP = ['launched', 'launch', 'shipped', 'ship', 'published', 'live now', 'its live', "it's live", 'is live', 'released',
  'came 1st', 'came 2nd', 'came 3rd', 'top 3', 'top 2', 'winner', 'won', 'finalist', 'shortlisted', 'selected', 'accepted',
  'hired', 'promoted', 'promotion', 'went viral', 'going viral', 'viral', 'all time', 'trending', 'featured', 'approved', 'milestone',
  'offer you', 'offer letter', 'welcome aboard', 'join the team', 'personal record', 'new record', 'certifies', 'certificate',
  'completed', 'graduated', 'first sale', 'payment received', 'you just hit', 'you hit', 'you reached', 'successfully'];
// Wins that matter more than the kind words around them.
const BIG_WIN = /\b(offer you|offer letter|welcome aboard|promot(ed|ion)|hired|selected|shortlisted|accepted|personal record|new record|certifies|certificate of|graduated|first sale|payment received|came (1st|2nd|3rd)|top \d|winner|won)\b/i;

const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const has = (t, words) => words.filter(w => new RegExp(`(^|[^\\p{L}])${esc(w)}([^\\p{L}]|$)`, 'iu').test(t));

// ---------- tidying what the reader saw ----------
const TIME = /(\b\d{1,2}[:.]\d{2}\s*(am|pm)?|\b\d{1,2}\s*(am|pm))\b/i;
// App buttons, menus and labels: never part of what someone said to you.
const UI = /^(reply|replies|like|likes|liked|repost|reposts|quote|quotes|share|send|follow|following|followers?|view activity|recent|see (more|less|previous replies|translation)|show (more|less|all posts)|\.*show more|post your reply|comment|comments|message|type a message|search|export|translate|edited|today|yesterday|forwarded|you|reactions?|view profile|thread|threads|post|posts|home|notifications|messages|activity|insights|analytics|more|done|open|close|cancel|save|copy|delete|members|channels|direct messages|recentv?)$/i;
const WEEKDAY = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i;

function tidy(t) {
  return t
    .replace(/(^|\s)\|(?=\s|$)/g, '$1I')          // the reader sees "I" as "|"
    .replace(/(^|\s)\|(?=[a-z'’])/g, '$1I')
    .replace(/@\s+(?=\p{L})/gu, '@')                // "@ Ashwini" → "@Ashwini"
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '').replace(/https?:\/\/\S+/g, '')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ').trim();
}
// Strip the bits around a message: a leading avatar smudge, a trailing time, tick marks, reaction counts.
function trimEnds(t) {
  let s = t, ended = false;
  for (let k = 0; k < 4; k++) {
    const before = s;
    s = s.replace(/^[^\p{L}\p{N}@"'(#[]+/u, '');
    const m = s.match(new RegExp(`\\s*${TIME.source}[^\\p{L}]*$`, 'iu'));
    if (m) { s = s.slice(0, m.index); ended = true; }
    s = s.replace(/(\s+[^\p{L}\s]{1,4})+$/u, '');   // "… note" ®", "Phenomenal work ¥3"
    s = s.replace(/\s+(inbox|edited|reply|like|see more|show more)$/i, '');
    s = s.replace(/(\s+\S*\d\S*)$/u, m2 => (/^\s+(#?\d[\d,.]*(st|nd|rd|th|k|%)?|\d{4})[.!]?$/i.test(m2) ? m2 : ''));   // keep "2nd", "12.4%"; drop "O1", "10-47"
    s = s.replace(/(\s+\p{L}{1,2})$/u, m2 => (/^(\s+)(I|a|ok|oh|hi|me|us|it|is|to|so|go|no|up|on|in|we|be|my|by|of|at|an|as|if|or|do|he|am|ya|ye|u|n)$/i.test(m2) ? m2 : ''));
    s = s.replace(/(\s+[^\s\p{L}]*[b-df-hj-np-tv-xz]{3}[^\s\p{L}]*)$/iu, '');
    s = s.replace(/\s+(?=\S{1,3}$)\S*[^\p{L}\p{N}\s.!?,'")…]\S*$/u, '');           // "&y", "@s"      // "ili", "pkp": no vowels, reader noise
    if (s === before) break;
  }
  return { s: s.trim(), ended };
}
const letterShare = t => { const ns = t.replace(/\s/g, ''); return ns ? (ns.match(/\p{L}/gu) || []).length / ns.length : 0; };
const words = t => t.split(/\s+/).filter(w => /\p{L}{2,}/u.test(w));

const NOTNAME = /^(guide|team|labs?|inc|ltd|llc|co|bakery|academy|notifications?|messages?|reviews?|ratings?|analytics|stats|record|personal|certificate|completion|channel|members|active|online|inbox|morning|evening|run|ride|walk|payment|received|report|update|dashboard|insights|overview|studio|settings|security|support|hiring|careers|billing|news|newsletter|digest|weekly|daily|demo|review|q[1-4]|distance|time|pace|elevation|views|subscribers|followers|impressions|total|new|last|days)$/i;
const COMMON = /^(okay|done|nice|sure|yes|haha|cool|wow|great|thanks|perfect|awesome|hello|team|today|update|updates|link|links|photo|video|image|document|file|draft|post|reply|note|summary|details|everyone|guys|all|good|morning|night|congrats|welcome|noted|sent|received|deleted|pinned|starred|admin|group|channel|general|random|announcements|status|meeting|call|missed|voice|audio|edited|following|followers|connect|message|share|send|support|help|search|home|explore|profile|settings|lists|bookmarks|communities|premium|jobs|chat|chats|calls|discord|slack|whatsapp|linkedin|twitter|reddit|gmail|inbox|sales|marketing|product|growth|engineering|design|founder|founders|client|clients|get|win|meet|launch|build|shift|real|go|is|on|to)$/i;
// A header line like "Dan Gibbs @doja_dan · 2h", "Saurav Gupta", "Ashwini Rao · You · 4d"
function nameFrom(t, header = false) {
  let s = t.replace(/^[^\p{L}]+/u, '').split(/\s[@·•|-]\s?|\s@/)[0].replace(/[^\p{L}\s.'()&-]/gu, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/\(.*?\)/g, '').trim();
  const w = s.split(' ').filter(x => /\p{L}{2,}/u.test(x) || /^(of|and|the)$/.test(x));
  s = w.join(' ');
  if (!w.length || w.length > 4 || s.length > 34) return null;
  if (!w.every(x => /^\p{Lu}/u.test(x) || /^(of|and|the|&)$/.test(x))) return null;
  if (w.length === 1 && (w[0].length < 3 || !header && !/^\p{Lu}\p{Ll}{2,11}$/u.test(w[0]))) return null;
  if (w.length === 1 && !header && COMMON.test(w[0])) return null;
  if (w.some(x => x.length > 2 && x === x.toUpperCase())) return null;          // GRAVEYARD, GTM
  if (w.some(x => x.length > 3 && !/[aeiouy]/i.test(x))) return null;            // reader noise
  if (w.some(x => NOTNAME.test(x))) return null;
  if (/^(approved|yess?|ofcourse|like|following|photo|view|edited|market|linkedin|forwarded|reply|sent|seen|delivered|online|typing)$/i.test(w[0])) return null;
  if (/^(you|post|reply|thanks|thank|saw|loved|this|great|first|new|just|today|yesterday|congrats|congratulations|hey|hi|hello|happy|discovery|profile|post analytics|friday|saturday|sunday|monday|tuesday|wednesday|thursday|summary|external|inbox|thread|quotes|reposts|likes)$/i.test(w[0])) return null;
  if (KIND.some(k => k.includes(' ') && s.toLowerCase().includes(k))) return null;
  return s;
}

export const initials = name => name ? name.replace(/\(.*?\)/g, '').split(/[\s-]+/).filter(w => /^\p{Lu}/u.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || name[0].toUpperCase() : '?';
const firstName = name => (name || '').split(/\s+/)[0];

// ---------- numbers worth celebrating ----------
// Only labelled stats count. "SalesRobot" is not sales, and a post ID is not a win.
const STATS = [
  ['followers gained', 'new followers'], ['followers', 'followers'], ['subscribers', 'subscribers'], ['members reached', 'people reached'],
  ['impressions', 'impressions'], ['profile viewers', 'profile views'], ['views', 'views'], ['signups', 'sign-ups'], ['sign-ups', 'sign-ups'],
  ['users', 'users'], ['customers', 'customers'], ['downloads', 'downloads'], ['stars', 'stars'], ['visitors', 'visitors'], ['mrr', 'MRR'],
  ['revenue', 'revenue'], ['reply rate', 'reply rate'], ['open rate', 'open rate'], ['members', 'members'], ['reactions', 'reactions'], ['likes', 'likes'],
];
const STAT_WEIGHT = { 'new followers': 50, followers: 45, subscribers: 45, 'people reached': 40, impressions: 40, MRR: 50, revenue: 45, customers: 50,
  'sign-ups': 45, users: 40, 'reply rate': 45, 'open rate': 40, 'profile views': 30, views: 25, downloads: 40, stars: 35, visitors: 35, members: 30, reactions: 15, likes: 15 };
const NUM = /([₹$€£]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|[₹$€£]?\d+(?:\.\d+)?)\s*([kKmM]\b|%)?/g;

function statsIn(lines) {
  const out = [];
  lines.forEach((l, i) => {
    if (/https?:|www\.|\.com\/|status\//i.test(l)) return;
    // A row of numbers under (or over) a row of labels: "12,408 +1,032" / "Views Subscribers".
    const nums = l.trim().split(/\s+/);
    if (nums.length >= 2 && nums.every(t => /^[+₹$€£]?\d[\d,.]*[kKmM%]?$/.test(t))) {
      for (const near of [lines[i + 1], lines[i - 1]]) {
        if (!near || words(near).length > 9) continue;
        const found = []; const low = near.toLowerCase();
        for (const [w, what] of STATS) { const at = low.search(new RegExp(`\\b${esc(w)}\\b`)); if (at >= 0 && !found.some(f => at >= f.at && at < f.at + f.len)) found.push({ at, len: w.length, what }); }
        found.sort((x, y) => x.at - y.at);
        if (found.length >= 2 || found.length === nums.length) {
          nums.slice(0, found.length).forEach((t, k) => {
            let v = parseFloat(t.replace(/[^\d.]/g, '')); if (/k$/i.test(t)) v *= 1e3; if (/m$/i.test(t)) v *= 1e6;
            out.push({ raw: t.replace(/^\+/, ''), value: v, what: found[k].what, score: STAT_WEIGHT[found[k].what] + Math.log10(v + 1) * 6 });
          });
          return;
        }
      }
    }
    const near = [lines[i - 1] || '', l, lines[i + 1] || ''];
    let m; NUM.lastIndex = 0;
    while ((m = NUM.exec(l))) {
      const digits = m[1].replace(/\D/g, '');
      if (digits.length > 8 || (/^20\d\d$/.test(m[1]) && !m[2])) continue;   // IDs, phone numbers, years
      let v = parseFloat(m[1].replace(/[₹$€£,]/g, '')); if (isNaN(v)) continue;
      if (m[2] && /k/i.test(m[2])) v *= 1e3; if (m[2] && /m/i.test(m[2])) v *= 1e6;
      const after = l.slice(m.index + m[0].length, m.index + m[0].length + 28).toLowerCase();
      // Label right after the number on the same line, or the line just below (analytics cards).
      const label = STATS.find(([w]) => new RegExp(`^\\s*${esc(w)}\\b`).test(after))
        || (l.replace(/[^\p{L}\p{N}]/gu, '') === m[0].replace(/[^\p{L}\p{N}]/gu, '') ? STATS.find(([w]) => [near[2], near[0]].some(n => n && words(n).length <= 5 && new RegExp(`\\b${esc(w)}\\b`, 'i').test(n))) : null);
      if (!label) continue;
      const raw = m[0].trim();
      out.push({ raw, value: v, what: label[1], score: STAT_WEIGHT[label[1]] + Math.log10(v + 1) * 6 });
    }
  });
  return out.sort((a, b) => b.score - a.score);
}

// ---------- one screenshot → one firefly ----------
// `read` is either plain text or { lines: [{t, c, p, x, y, h}], W } from the reader.
// `me` is the name the person gave us (optional), so their own replies aren't mistaken for someone else's.
export function catchFirefly(read, name = '', lastModified = 0, me = '') {
  const meRe = me ? new RegExp(`^(${esc(me.trim().split(/\s+/)[0])}\\b|you$)`, 'i') : /^you$/i;
  const raw = typeof read === 'string'
    ? read.split(/\n/).map((t, i) => ({ t, c: 90, p: i, x: 0, y: i * 30, h: 20 }))
    : (read?.lines || []);
  const W = (typeof read === 'object' && read?.W) || 0;
  const rows = raw.map(l => ({ ...l, t: tidy(l.t || '') })).filter(l => l.t);
  const plain = rows.map(r => r.t);
  const stats = statsIn(plain);

  // Sort each line into: a name header, a piece of a message, or app chrome.
  const items = [];
  for (const r of rows) {
    const { s, ended } = trimEnds(r.t);
    const low = s.toLowerCase();
    const startsAt = /^[^\p{L}@]*@[\w_]{3,}\s+\p{L}/u.test(r.t);
    const isHeader = !startsAt && (/\s[@·•-]\s?(\d+[smhdw]|[A-Z][a-z]{2} \d{1,2}|you|1st|2nd|3rd)\b/.test(r.t) || /\p{L}.*\s@[\w_]{3,}/u.test(r.t) && words(s).length <= 6 && !/[.!?]$/.test(s));
    const nm = nameFrom(s);
    if (isHeader || (nm && words(s).length <= 4 && !/[.!?,]$/.test(s) && !has(s, KIND).length)) {
      const bare = s.replace(/^[^\p{L}]+/u, '');
      items.push({ type: 'name', name: nameFrom(r.t, isHeader) || nm, me: meRe.test(bare) || !!(me && bare.toLowerCase().startsWith(me.toLowerCase().split(/\s+/)[0])), r });
      continue;
    }
    const ws = s.split(/\s+/), tiny = ws.filter(x => !/\d/.test(x) && x.replace(/[^\p{L}]/gu, '').length <= 2 && !/^(I|a|an|am|as|at|be|by|do|go|he|hi|if|in|is|it|me|my|no|of|ok|on|or|so|to|up|us|we|ya|u|n)$/i.test(x.replace(/[^\p{L}]/gu, ''))).length;
    const chrome = r.c < 50 || ws.length >= 4 && tiny / ws.length > .3 || !s || letterShare(s) < .6 || words(s).length < 1 || UI.test(s) || WEEKDAY.test(s) && words(s).length <= 3
      || /https?:|www\.|docs\.google|\.com\/|x\.com|status\//i.test(s) || /^\d+\s*(others?|replies|comments|reposts|likes)\b/i.test(s)
      || /\b(liked|reposted) your\b/i.test(s) && words(s).length < 9 || /^(by gemini|there may be mistakes|learn more|you and \d+)/i.test(low)
      || /\bviews?$|\bimpressions$/i.test(s) && words(s).length < 6
      || /^\d+\s*(s|m|h|d|w|mins?|hours?|days?|weeks?|months?|years?)\s*ago$/i.test(s) || /^(active|last seen|online|typing)/i.test(low);
    if (chrome) { items.push({ type: 'gap', ended: true }); continue; }
    const x1 = r.r ?? 0;
    // Only labels ("Views  New subscribers  Open rate"): part of a stats card, not a message.
    if (words(s.replace(new RegExp(`\\b(${STATS.map(([w]) => esc(w)).join('|')}|new|total|last|this|week|month|days?|rate|time|hours?|distance|pace)\\b`, 'gi'), '')).length <= 1 && words(s).length >= 2) { items.push({ type: 'gap' }); continue; }
    items.push({ type: 'text', s, r, ended, right: !!(W && (x1 ? r.x > W * 0.22 && W - x1 < r.x * 0.5 : r.x > W * 0.42)) });
  }

  // Join neighbouring lines of the same paragraph into whole messages.
  const msgs = []; let cur = null, lastName = null;
  for (const it of items) {
    if (it.type === 'name') { lastName = it.name ? it : (it.me ? it : lastName); cur = null; continue; }
    if (it.type === 'gap') { cur = null; continue; }
    const r = it.r;
    const gap = cur ? r.y - (cur.y + cur.h) : 0;
    const joins = cur && !cur.ended && it.right === cur.right && gap > -r.h * .5 && gap < r.h * (r.p === cur.p ? 1.6 : 0.9) && Math.abs(r.x - cur.x) < r.h * 1.5;
    if (joins) { cur.p = r.p; cur.s += (/-$/.test(cur.s) ? '' : ' ') + it.s; cur.y = r.y; cur.h = r.h; cur.ended = it.ended; cur.conf = (cur.conf * cur.n + r.c) / (cur.n + 1); cur.n++; }
    else {
      const near = lastName && r.y - lastName.r.y < r.h * 6 && r.y >= lastName.r.y;
      cur = { s: it.s, p: r.p, x: r.x, y: r.y, h: r.h, ended: it.ended, right: it.right, who: near && !it.right ? lastName : null, n: 1, conf: r.c }; msgs.push(cur);
    }
  }

  // Score each message: warm words, written to you, a sensible length.
  const meWord = me ? new RegExp(`@?${esc(me.trim().split(/\s+/)[0])}`, 'i') : null;
  for (const m of msgs) {
    const w = words(m.s).length, k = has(m.s, KIND), f = has(m.s, FIRST), sh = has(m.s, SHIP);
    m.kinds = k; m.firsts = f; m.ships = sh;
    const ws2 = m.s.split(/\s+/), junk = ws2.filter(x => /^[^\p{L}]*\p{L}{1,2}[^\p{L}]*$/u.test(x) && !/^(I|a|an|am|as|at|be|by|do|go|he|hi|if|in|is|it|me|my|no|of|ok|on|or|so|to|up|us|we|n|u)$/i.test(x.replace(/[^\p{L}]/gu, ''))).length;
    m.garbled = ws2.length >= 6 && junk / ws2.length > .18 || m.conf < 80;
    m.toMe = /\b(you|your|you're|youre|u)\b/i.test(m.s) || /@\p{L}/u.test(m.s) || (meWord && meWord.test(m.s));
    m.fromMe = m.right || (m.who && m.who.me);
    m.score = k.length * 3 + f.length * 2 + sh.length * 1.5 + (m.toMe ? 2 : 0) + (/[!❤🙌👏🎉🔥✨💛😍🥹]/u.test(m.s) ? 1 : 0)
      + (w >= 3 && w <= 40 ? 1 : 0) - (w < 2 ? 3 : 0) - (w > 70 ? 2 : 0) - (m.fromMe && !k.length ? 2 : 0) - (m.fromMe ? 6 : 0)
      - ((m.s.match(/\d/g) || []).length > 8 ? 2 : 0) - (m.garbled ? 6 : 0) - (/\b(sorry|apolog|unfortunately|delay)/i.test(m.s) ? 3 : 0);
  }
  const ranked = msgs.filter(m => words(m.s).length >= 2).sort((a, b) => b.score - a.score);
  const best = ranked[0] && (ranked[0].score > 0 || words(ranked[0].s).length >= 4) ? ranked[0] : null;

  const all = msgs.map(m => m.s).join(' ');
  const kinds = has(all, KIND), firsts = has(all, FIRST), ships = has(all, SHIP);
  const letters = (all.match(/\p{L}/gu) || []).length;
  const ctx = plain.join(' ');
  for (let k = stats.length - 1; k >= 0; k--) if (/followers|members/.test(stats[k].what) && stats[k].what !== 'new followers' && !/gained|reached|milestone|you now have|you (just )?hit|analytics|audience|dashboard|growth/i.test(ctx)) stats.splice(k, 1);
  const statScreen = stats.length && (/analytics|insights|post activity|discovery|dashboard|overview|members reached|profile viewers|followers gained|milestone|you (just )?hit|you reached|last \d+ days|stats|this week|this month|this year|best|so far/i.test(ctx) || msgs.length <= 2);
  const praise = best ? best.kinds.length : 0;

  let kind = 'kind';
  if (letters < 15 && !stats.length) kind = 'memory';
  else if (stats.length && !best && letters < 60) kind = 'number';
  else if (statScreen && (!best || !best.kinds.length || /you reached|you (just )?hit|milestone/i.test(ctx)) && stats.some(x => x.value >= 50 || /%/.test(x.raw))) kind = 'number';
  else if (best && best.firsts.length || has(all, FIRST).length && !praise) kind = 'first';
  else if (BIG_WIN.test(all)) kind = 'ship';
  else if (praise >= 1 && !(best.fromMe && best.ships.length)) kind = 'kind';
  else if (ships.length || firsts.length) kind = firsts.length ? 'first' : 'ship';
  else if (!best && stats.length && stats[0].value >= 100 && stats[0].score >= 45) kind = 'number';
  else if (best && best.fromMe) kind = 'ship';

  const where = whereFrom(ctx);
  const quote = kind === 'memory' || kind === 'number' && !praise ? null : best ? shorten(best.s) : null;
  const meFirst = me.trim().split(/\s+/)[0].toLowerCase();
  const person = best && !best.fromMe && best.who && !best.who.me && !/certif/i.test(ctx) && !(meFirst && best.who.name.toLowerCase().startsWith(meFirst)) ? best.who.name : null;
  const warmth = (best ? best.score : 0) + kinds.length + (person ? 2 : 0) + (kind === 'number' ? 2 : 0);
  return {
    name, date: dateFromName(name, lastModified), kind, words: kinds.map(w => w.toLowerCase()),
    number: kind === 'number' ? stats[0] || null : null, stats,
    quote, person, first: person ? firstName(person) : null, who: person ? initials(person) : null, mine: !!(best && best.fromMe),
    warmth, text: all, firsts, ships, world: where.world, platform: where.platform,
  };
}

// Public posts carry handles, view counts and reply buttons; chats, team tools and email don't.
function whereFrom(t) {
  const strong = /\br\/\w{3,}|upvote|subreddit/i.test(t) ? 'Reddit'
    : /\bimpressions\b|\b(1st|2nd|3rd) ·|linkedin|\bLike\b.{0,12}\bReply\b|\breactions?\b|\d followers\b/im.test(t) ? 'LinkedIn'
    : /\bviews\b|\brepost|post your reply|replying to|@\w{3,}\s*[·-]\s*\d+[smhd]\b|retweet/i.test(t) ? 'X' : null;
  if (strong) return { world: true, platform: strong };
  // Team chats and email: your circle, even when someone is @mentioned.
  if (/\bmembers\b|#\s?[a-z][\w-]+|\bchannel\b|\bto me\b|\binbox\b|\btyping\b|\bonline\b|last seen|✓✓|\bteams?\b|\bslack\b|whatsapp/i.test(t)) return { world: false, platform: null };
  const weak = /\bL\d{2}\b|discord/i.test(t) ? 'Discord'
    : /★|helpful \(|ratings? &|local guide/i.test(t) ? 'reviews'
    : /(^|\s)@[A-Za-z0-9_]{3,}\b(?!\s+[A-Z][a-z])/.test(t) ? 'public' : null;
  return { world: !!weak, platform: weak };
}

// Keep a quote short enough to read on a phone, cutting at a sentence where we can.
function shorten(s, max = 170) {
  s = s.replace(/^["']|["']$/g, '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 60 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
}

// ---------- the year, wrapped ----------
export const COLOURS = { kind: 'Kind words', number: 'Numbers', first: 'Firsts', ship: 'Wins', memory: 'Memories' };
const ym = d => d.getUTCFullYear() * 12 + d.getUTCMonth();

export function wrapYear(flies) {
  const dated = flies.filter(f => f.date).sort((a, b) => a.date - b.date);
  const counts = Object.fromEntries(Object.keys(COLOURS).map(k => [k, flies.filter(f => f.kind === k).length]));
  // Months run from the first catch to the last, so two Januaries never merge.
  const lo = dated.length ? ym(dated[0].date) : 0, hi = dated.length ? ym(dated.at(-1).date) : 11;
  const months = [];
  for (let k = lo; k <= hi; k++) months.push({ k, y: Math.floor(k / 12), m: k % 12, n: dated.filter(f => ym(f.date) === k).length });
  const brightest = months.reduce((a, b) => (b.n > a.n ? b : a), months[0] || { n: 0 });
  const quiet = months.length > 2 ? months.reduce((a, b) => (b.n < a.n ? b : a), months[0]) : null;
  const people = {};
  for (const f of flies) if (f.person) {
    const key = f.first.toLowerCase();
    const p = people[key] ||= { first: f.first, who: f.who, n: 0, best: null };
    p.n++; if (f.quote && f.words.length && (!p.best || f.warmth > p.best.warmth)) p.best = f;
  }
  const cheer = Object.values(people).sort((a, b) => b.n - a.n || (b.best?.warmth || 0) - (a.best?.warmth || 0)).slice(0, 5);
  const nums = flies.filter(f => f.number).sort((a, b) => b.number.score - a.number.score);
  const warmest = [...flies].filter(f => f.quote && !f.mine && f.words.length).sort((a, b) => b.warmth - a.warmth)[0] || null;
  // Recognition = someone else's kind words or a win. Split the year in thirds and compare where it came from.
  const rec = dated.filter(f => !f.mine && (f.person || f.quote) && ['kind', 'first', 'ship'].includes(f.kind));
  let arc = null;
  if (rec.length >= 6) {
    const t0 = rec[0].date.getTime(), t1 = rec.at(-1).date.getTime(), cut1 = t0 + (t1 - t0) / 3, cut2 = t0 + (t1 - t0) * 2 / 3;
    const early = rec.filter(f => f.date.getTime() <= cut1), late = rec.filter(f => f.date.getTime() >= cut2);
    const share = l => l.length ? l.filter(f => f.world).length / l.length : 0;
    const names = l => [...new Set(l.filter(f => f.first).map(f => f.first))];
    const firstWorld = rec.find(f => f.world && f.quote) || null;
    const worldLate = late.filter(f => f.world);
    if (early.length && late.length && share(late) - share(early) >= 0.2 && worldLate.length >= 2)
      arc = { kind: 'outward', early, late, earlyNames: names(early.filter(f => !f.world)), lateNames: names(worldLate), worldLate, firstWorld,
        earlyEnd: new Date(cut1), lateStart: new Date(cut2), platforms: [...new Set(worldLate.map(f => f.platform).filter(p => p && p !== 'public'))] };
    else if (rec.filter(f => f.world).length >= 3)
      arc = { kind: 'world', worldAll: rec.filter(f => f.world), firstWorld, names: names(rec.filter(f => f.world)) };
  }
  // The single brightest day.
  const days = {}; for (const f of dated) { const k = f.date.toISOString().slice(0, 10); (days[k] ||= []).push(f); }
  const bestDay = Object.values(days).sort((a, b) => b.length - a.length)[0];
  return {
    arc, bestDay: bestDay && bestDay.length >= 3 ? { date: bestDay[0].date, n: bestDay.length, flies: bestDay } : null,
    total: flies.length, counts, months, multiYear: months.length > 12 || (dated.length && dated[0].date.getUTCFullYear() !== dated.at(-1).date.getUTCFullYear()),
    brightestMonth: brightest && brightest.n ? brightest : null,
    quietMonth: quiet ? quiet : null,
    cheer, biggestNumber: nums[0] ? { ...nums[0].number, date: nums[0].date } : null,
    warmest, firstCaught: dated[0] || null, lastCaught: dated.at(-1) || null,
  };
}

// ---------- wishes ----------
// Suggest a moment only when it clearly matches. Otherwise the person picks it themselves.
const STOP = new Set('i a an the to of in on for and or my me be get got have more some this that with at it is was will want wish this year next make do go our we us by from into just one'.split(' '));
const IDEAS = [
  ['followers', 'follower', 'follow', 'audience'],
  ['win', 'won', 'winner', 'winning', '1st', '2nd', '3rd', 'top', 'shortlisted', 'finalist', 'prize', 'place', 'hackathon'],
  ['ship', 'shipped', 'launch', 'launched', 'live', 'build', 'built', 'release', 'released', 'product'],
  ['client', 'customer', 'lead', 'deal', 'closed', 'booked', 'sale', 'paying'],
  ['job', 'hired', 'offer', 'role', 'promoted', 'promotion', 'interview'],
  ['speak', 'talk', 'event', 'meetup', 'webinar', 'panel', 'podcast', 'stage'],
  ['viral', 'impressions', 'views', 'reach'],
  ['post', 'posted', 'publish', 'published', 'thread', 'article', 'blog', 'write', 'writing', 'public'],
];
const stem = w => w.toLowerCase().replace(/(ions?|ing|ed|es|s)$/, '');
const tokens = t => (t.toLowerCase().match(/[\p{L}\d]+/gu) || []).filter(w => w.length > 2 && !STOP.has(w));
function target(wish) {
  const m = wish.toLowerCase().match(/(\d+(?:[.,]\d+)?)\s*(k|m)?\s*\+?\s*([a-z-]+)/);
  if (!m) return null;
  const v = parseFloat(m[1].replace(',', '')) * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1);
  const unit = STATS.find(([w]) => stem(w) === stem(m[3]) || w.startsWith(m[3]));
  return unit ? { v, what: unit[1] === 'new followers' ? 'followers' : unit[1] } : null;
}

// How well one moment fits one wish. Rare words (a product name like "SERPent") count for more,
// and a wish's idea ("win") also matches its other words ("came 2nd", "top 3").
function wishScorer(wish, flies) {
  const wt = [...new Set(tokens(wish).map(stem))];
  const ideas = IDEAS.filter(g => wt.some(w => g.map(stem).includes(w)));
  const bag = f => new Set(tokens((f.quote || '') + ' ' + f.text).map(stem));
  const bags = new Map(flies.map(f => [f, bag(f)]));
  const df = Object.fromEntries(wt.map(w => [w, flies.filter(f => bags.get(f).has(w)).length]));
  const rare = w => df[w] <= Math.max(2, flies.length * 0.08) ? 2.5 : df[w] <= flies.length * 0.25 ? 1 : 0.3;
  return f => {
    const ft = bags.get(f); let score = 0;
    for (const w of wt) if (ft.has(w)) score += rare(w);
    for (const g of ideas) { const other = g.map(stem).filter(w => !wt.includes(w)); if (other.some(w => ft.has(w))) score += 1.5; }
    if (ideas.length && (f.kind === 'ship' || f.kind === 'first')) score += 1;
    if (f.mine && ideas.length) score += 0.5;
    return score;
  };
}

export function suggestForWish(wish, flies) {
  // A wish with a number ("1k followers") only matches a screenshot that shows that number or more.
  const t = target(wish);
  if (t) {
    const hit = flies.map(f => ({ f, s: (f.stats || []).find(s => s.what === t.what || (t.what === 'followers' && s.what === 'new followers')) }))
      .filter(x => x.s && x.s.value >= t.v * 0.95).sort((a, b) => b.s.value - a.s.value)[0];
    return hit ? { fly: hit.f, sure: true } : null;
  }
  if (!tokens(wish).length) return null;
  const score = wishScorer(wish, flies);
  const ranked = flies.map(f => ({ fly: f, s: score(f) })).sort((a, b) => b.s - a.s);
  // Only claim a match when the wish's own words appear together in that moment, and it is clearly ahead.
  const wt = tokens(wish).map(stem);
  const phrase = f => { const ft = tokens((f.quote || '') + ' ' + f.text).map(stem); if (wt.length === 1) return ft.includes(wt[0]) && wt[0].length > 4;
    for (let i = 0; i < ft.length - 1; i++) for (let j = 0; j < wt.length - 1; j++) if (ft[i] === wt[j] && ft[i + 1] === wt[j + 1]) return true; return false; };
  const top = ranked[0];
  return top && top.s >= 5 && top.s >= (ranked[1]?.s || 0) + 1 && phrase(top.fly) ? { fly: top.fly, sure: true } : null;
}

// The moments most likely to belong to a wish come first in the "pick the moment" grid.
export function rankForWish(wish, flies) {
  const score = wishScorer(wish, flies);
  return [...flies].map(f => ({ f, s: score(f) })).sort((a, b) => b.s - a.s || (b.f.date?.getTime() ?? 0) - (a.f.date?.getTime() ?? 0)).map(x => x.f);
}

// Moments that point toward a wish, with how strongly: for "you're closer than you think".
export function wishMatches(wish, flies) {
  const score = wishScorer(wish, flies);
  return flies.map(f => ({ f, s: score(f) })).filter(x => x.s >= 1.5).sort((a, b) => b.s - a.s);
}

export { MONTHS };
