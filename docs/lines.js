// Warm lines that play as each firefly is revealed, and the closing words for next year.
// Written by hand, picked per moment, so nothing needs to leave the device.
import { hashStr } from './util.js';

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const LINES = {
  kind: [
    'Someone stopped scrolling just to tell you this.',
    'You made someone’s day, and they came back to say so.',
    'Words like these don’t get typed for just anyone.',
    'Read it again. They meant every word.',
    'This one is proof you’re doing it right.',
    '{who} saw what you did. And said it out loud.',
  ],
  number: [
    '{number} {what}. That’s not luck, that’s you.',
    '{number}. Every single one of those is a real person.',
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
    'Of all the photos this year, you kept this one.',
  ],
  wish: [
    'You wished for this. And then it happened.',
    'Once it was just a wish. Now it’s a memory.',
    'Past you would not believe this.',
  ],
};

const fill = (t, f) => t
  .replace('{who}', f.who || 'Someone')
  .replace('{number}', f.number?.raw || '')
  .replace('{what}', f.number?.what && f.number.what !== '%' ? f.number.what : '')
  .replace('{month}', f.date ? MONTH[f.date.getUTCMonth()] : 'This year')
  .replace(/\s+([.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();

// Same moment always gets the same line, and lines that need missing details are skipped.
export function lineFor(f) {
  const pool = (LINES[f.wish ? 'wish' : f.kind] || LINES.kind).filter(t =>
    (!t.includes('{who}') || f.who) && (!t.includes('{number}') || f.number) && (!t.includes('{month}') || f.date));
  return fill(pool[hashStr(f.name + f.text) % pool.length], f);
}

// The last screen: what this year proves, and what goes into next year's jar.
export function closing(year, wishes) {
  const done = wishes.filter(w => w.came), waiting = wishes.filter(w => !w.came);
  const lines = [];
  lines.push(`This year you caught ${year.total} firefl${year.total === 1 ? 'y' : 'ies'}.`);
  if (done.length) lines.push(`${done.length} wish${done.length === 1 ? '' : 'es'} came true. That’s not a coincidence.`);
  if (year.quietMonth) lines.push(`Even ${MONTH[MONTHS_SHORT.indexOf(year.quietMonth.month)]}, the quiet month, didn’t stop you.`);
  lines.push(waiting.length
    ? `Next year’s jar already has ${waiting.length} wish${waiting.length === 1 ? '' : 'es'} in it. You’ve done harder things than this.`
    : 'Next year’s jar is empty. Go fill it.');
  return { lines, nextJar: waiting.map(w => w.text) };
}
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
