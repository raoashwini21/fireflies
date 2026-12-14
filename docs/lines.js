// Warm lines that play under each moment, and the closing words for next year.
// Written by hand and picked per moment, so nothing needs to leave the device.
import { hashStr } from './util.js';

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const LINES = {
  // Someone we can name said something kind.
  from: [
    '{first} didn’t have to say this. They did.',
    '{first} saw you. Keep that.',
    'Read it twice. {first} meant every word.',
    'From {first}, on a day you’ve probably forgotten.',
    '{first} said it out loud, so you’d know.',
  ],
  kind: [
    'Someone stopped scrolling just to tell you this.',
    'Words like these don’t get typed for just anyone.',
    'Read it again. They meant every word.',
    'You kept this one for a reason.',
    'This is what people see when they see you.',
  ],
  // Their own words: a post, a reply, a message they sent.
  mine: [
    'Your words, out in the world.',
    'You said it out loud. That’s the brave part.',
    'You hit send on this one{me}. Look at you.',
    'Past you wrote this. Present you can be proud.',
  ],
  number: [
    '{number} {what}. That’s not luck, that’s you.',
    '{number}. You did that{me}.',
    'In {month}, {number} {what}. Small to them, huge to you.',
    'Numbers don’t flatter. This one was earned.',
  ],
  first: [
    'The first time is always the bravest.',
    'Every “first” starts with someone deciding to try.',
    'There’s a first time for everything. This was yours.',
    'Remember how scary this felt before it happened?',
  ],
  ship: [
    'You didn’t just plan it. You shipped it.',
    'Out in the world, with your name on it.',
    'Finished things count double.',
    '{month}: the month you hit “publish”.',
  ],
  memory: [
    'Keep this one close.',
    'Some moments don’t need words.',
    'This is what the year was really made of.',
    'Of all the pictures this year, you kept this one.',
  ],
};

const fill = (t, f, me) => t
  .replace('{first}', f.first || 'Someone')
  .replace('{me}', me ? `, ${me}` : '')
  .replace('{number}', f.number?.raw || '')
  .replace('{what}', f.number?.what || '')
  .replace('{month}', f.date ? MONTH[f.date.getUTCMonth()] : 'This year')
  .replace(/\s+([.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();

// Same moment always gets the same line, and lines that need missing details are skipped.
export function lineFor(f, me = '') {
  const set = f.first && !['number', 'memory'].includes(f.kind) ? 'from' : f.mine && f.kind !== 'number' ? 'mine' : f.kind;
  const pool = (LINES[set] || LINES.kind).filter(t =>
    (!t.includes('{number}') || f.number) && (!t.includes('{month}') || f.date));
  return fill(pool[hashStr(f.name + (f.quote || '')) % pool.length], f, me);
}

// The last screen: what this year proves, and what goes into next year's jar.
export function closing(year, wishes, me = '', picks = []) {
  const done = wishes.filter(w => w.came), waiting = wishes.filter(w => !w.came);
  const lines = [];
  lines.push(`${me ? `${me}, this` : 'This'} year you caught ${year.total} firefl${year.total === 1 ? 'y' : 'ies'}.`);
  if (picks.length) lines.push(`${picks.length === 1 ? 'One moment' : `${picks.length} moments`} you’ll never forget.`);
  if (year.cheer.length) lines.push(`${year.cheer.length === 1 ? `${year.cheer[0].first} was` : `${year.cheer.slice(0, 3).map(p => p.first).join(', ').replace(/, ([^,]*)$/, ' and $1')} were`} cheering the whole way.`);
  if (done.length) lines.push(`${done.length} wish${done.length === 1 ? '' : 'es'} came true. That’s not a coincidence.`);
  if (year.quietMonth) lines.push(`Even ${MONTH[year.quietMonth.m]}, the quiet month, didn’t stop you.`);
  if (waiting.length) lines.push(`${waiting.length === 1 ? 'One wish is' : `${waiting.length} wishes are`} still on the way. You’ve done harder things than this.`);
  return { lines, nextJar: waiting.map(w => w.text) };
}

// ---------- affirmations, made from their own wishes ----------
// Each wish is matched to a theme by its words; every theme has a line for "it came true",
// a line for "not yet", and a present-tense line for next year's jar.
const THEMES = [
  ['audience', /\b(?:follower|audience|subscriber|newsletter|community|grow my|reach \d|viral|views|impressions)/i,
    'You wished for people to listen, and they did. Your voice carries.',
    'Your people are finding you, one post at a time. Keep showing up.',
    'My voice is finding its people.'],
  ['win', /\b(win|won|hackathon|prize|award|competition|contest|rank|top \d|first place)\b/i,
    'You didn’t just take part. You won.',
    'Every attempt is practice for the one you win. It’s coming.',
    'I build boldly, and I’m ready to win.'],
  ['ship', /\b(?:ship|launch|build|release|publish|finish|side project|app|product|website|book|write|blog|post|portfolio|channel|podcast)/i,
    'You finish what you start, and you share it.',
    'Started is the hardest part, and you’ve already started.',
    'I finish what I start, and I share it with the world.'],
  ['clients', /\b(?:client|customer|lead|sale|deal|freelanc|business|order|booking)/i,
    'People trust you with their work. That trust is earned.',
    'The right people are looking for exactly what you do.',
    'The right people want to work with me.'],
  ['career', /\b(?:job|role|promot|hired|offer|career|interview|raise|senior|lead|manager|switch)/i,
    'You grew into it. Now it’s yours.',
    'You’re already doing the work of the role you want. It will catch up.',
    'I’m growing into the work I want, and it’s growing toward me.'],
  ['voice', /\b(?:speak|talk|stage|conference|meetup|panel|webinar|present|teach)/i,
    'Your story was worth the stage.',
    'Your voice belongs in the room. Ask for the mic.',
    'My story deserves a stage.'],
  ['body', /\b(?:run|5k|10k|marathon|gym|fit|health|weight|yoga|walk|swim|cycle|sleep|steps|workout|strong)/i,
    'Your body did that. Be proud of it.',
    'Every step counts, even the slow ones.',
    'I’m getting stronger, one day at a time.'],
  ['learn', /\b(?:learn|course|certif|study|exam|degree|read|books|language|skill|class)/i,
    'You chose to grow, and you did.',
    'You’re learning even on the days it doesn’t feel like it.',
    'I grow a little every day.'],
  ['money', /\b(?:save|saving|money|debt|invest|income|revenue|mrr|earn|salary|pay off)/i,
    'You built that, one careful decision at a time.',
    'Steady beats sudden. You’re on your way.',
    'I’m building something that lasts.'],
  ['travel', /\b(?:travel|trip|visit|holiday|vacation|abroad|country|city|mountains|beach)/i,
    'You went. You saw. You kept the memory.',
    'The trip is still waiting for you. It isn’t going anywhere.',
    'New places are waiting for me.'],
  ['people', /\b(?:family|friend|kid|son|daughter|parent|mom|dad|partner|wedding|baby|meet|time with|call)/i,
    'You made room for what matters most.',
    'Love takes time, and you’re making it.',
    'I make time for the people I love.'],
];

const themeOf = wish => THEMES.find(([, re]) => re.test(wish)) || null;

export function affirmation(wish, came) {
  const t = themeOf(wish);
  if (t) return came ? t[2] : t[3];
  return came ? 'You wished it. Then you did it. Remember that.' : 'Not yet isn’t never. It’s just not yet.';
}

// Present tense, first person: something to read every morning next year.
export function jarLine(wish) {
  const t = themeOf(wish);
  return t ? t[4] : `“${wish.trim().replace(/[.!]+$/, '')}” is on its way to me.`;
}

// ---------- a hint, not a repeat ----------
// The screenshot says it best, so the line under it only invites you to open it.
const TEASE = {
  from: [
    '{first} had something to say about you.',
    'A message from {first} worth reading twice.',
    '{first} stopped to tell you something.',
    'Open this one. {first} meant it.',
  ],
  kind: [
    'Someone had kind words for you.',
    'Words you saved for a reason.',
    'Someone noticed. Open it.',
    'A little light from someone else.',
  ],
  mine: [
    'Something you said that day.',
    'Your words, worth rereading.',
    'You, putting yourself out there.',
  ],
  first: ['A first. Remember this one?', 'The first time for something.', 'Day one of something new.'],
  ship: ['A win from {month}.', 'You made this happen.', 'Proof you finished something.'],
  number: ['A number that was yours.', 'You grew here.', 'The kind of number you used to dream about.'],
  memory: ['A moment you kept.', 'Just a picture. Never just a picture.', 'You wanted to remember this.'],
};
export function teaserFor(f) {
  const set = f.first && !['number', 'memory'].includes(f.kind) ? 'from' : f.mine && f.kind !== 'number' ? 'mine' : f.kind;
  const pool = TEASE[set] || TEASE.kind;
  return fill(pool[hashStr(f.name + 't') % pool.length], f, '');
}

// One line for a month, from what happened in it.
export function monthLine(m, flies) {
  const people = [...new Set(flies.filter(f => f.first).map(f => f.first))];
  const k = k2 => flies.filter(f => f.kind === k2).length;
  if (flies.length === 1) return people[0] ? `Just one, and it was from ${people[0]}.` : 'Just one. It still counts.';
  if (people.length >= 3) return `${people.slice(0, 2).join(', ')} and ${people.length - 2} more had your back.`;
  if (people.length === 2) return `${people[0]} and ${people[1]} were cheering.`;
  if (k('ship') + k('first') >= 2) return 'A month of firsts and finished things.';
  if (k('number') >= 2) return 'The numbers moved this month.';
  if (people.length === 1) return `${people[0]} was in your corner.`;
  return flies.length >= 8 ? 'A full jar of a month.' : 'Small lights, all of them yours.';
}

// ---------- the moments they chose ----------
const FEEL_LINES = {
  dream: ['A dream came true.', 'The day a dream came true.'],
  proud: ['You were proud of yourself. Stay proud.', 'The day you were proud of you.'],
  seen: ['Someone really saw you.', 'The day you felt seen.'],
  laughed: ['You laughed till it hurt.', 'Pure, silly joy.'],
  brave: ['You were brave here.', 'Scared, and you did it anyway.'],
  grateful: ['Grateful, all the way down.', 'A thank-you moment.'],
  loved: ['So loved.', 'Surrounded by love.'],
  relief: ['You could finally breathe.', 'The weight came off.'],
};
export function feelingLine(f) {
  const pool = FEEL_LINES[f.feel];
  if (!pool) return teaserFor(f);
  return pool[hashStr(f.name) % pool.length];
}
