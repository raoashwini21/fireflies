import test from 'node:test';
import assert from 'node:assert/strict';
import { dateFromName, catchFirefly, bigNumber, initials, wrapYear } from '../docs/engine.js';

test('dates come from common screenshot names', () => {
  assert.equal(dateFromName('Screenshot 2026-03-02 at 11.05.44 AM.png').toISOString().slice(0, 10), '2026-03-02');
  assert.equal(dateFromName('Screenshot_20260214-183302.png').toISOString().slice(0, 10), '2026-02-14');
  assert.equal(dateFromName('IMG_20260417_101530.png').toISOString().slice(0, 10), '2026-04-17');
  assert.equal(dateFromName('photo.png', Date.UTC(2026, 5, 1)).toISOString().slice(0, 10), '2026-06-01');
});

test('the headline count beats the change next to it', () => {
  assert.equal(bigNumber('Post impressions\n4,812\n+312% vs last post').raw, '4,812');
  assert.equal(bigNumber('Reply rate 12.4% best campaign').raw, '12.4%');
  assert.equal(bigNumber('Founded in 2026'), null);
});

test('each kind of win gets its own colour', () => {
  assert.equal(catchFirefly('Priya Nair\n2h\nThis is such a useful breakdown. Saved it!').kind, 'kind');
  assert.equal(catchFirefly('You reached 1,000 followers').kind, 'number');
  assert.equal(catchFirefly('Sana\nYour thread got me to ship my first project. Thank you').kind, 'first');
  assert.equal(catchFirefly('Your build came 2nd\nTop 3 out of 25 builders').kind, 'ship');
});

test('names are shown only as initials', () => {
  assert.equal(initials('Priya Nair'), 'PN');
  assert.equal(initials('Rahul (old manager)'), 'R');
  const f = catchFirefly('Priya Nair\n2h\nLoved this, thank you!');
  assert.equal(f.who, 'PN');
});

test('a small year still wraps', () => {
  const y = wrapYear([
    catchFirefly('Priya Nair\nLoved this, thank you!', 'Screenshot 2026-01-09 at 9.41.12 PM.png'),
    catchFirefly('You reached 1,000 followers', 'Screenshot 2026-05-21 at 7.12.09 PM.png'),
    catchFirefly('Sana\nmy first project, thank you', 'Screenshot 2026-11-30 at 6.48.20 PM.png'),
  ]);
  assert.equal(y.total, 3);
  assert.equal(y.biggestNumber.raw, '1,000');
  assert.equal(y.quietMonth.n, 0);
});

import { suggestForWish } from '../docs/engine.js';
import { lineFor, closing } from '../docs/lines.js';

test('a photo with no words is a memory', () => {
  assert.equal(catchFirefly('  ~ ', 'IMG_20260612_181500.jpg').kind, 'memory');
});

test('wishes find the moment that matches them', () => {
  const flies = [catchFirefly('You reached 1,000 followers', 'a.png'), catchFirefly('Sana\nmy first project shipped', 'b.png')];
  assert.equal(suggestForWish('Reach 1000 followers on LinkedIn', flies)?.name, 'a.png');
  assert.equal(suggestForWish('Learn to swim', flies), null);
});

test('every moment gets a warm line with its real details', () => {
  const f = catchFirefly('Post impressions\n4,812\n+312% vs last post', 'Screenshot 2026-03-02 at 11.05.44 AM.png');
  const line = lineFor(f);
  assert.ok(line.length > 10 && !line.includes('{'));
  assert.equal(lineFor(f), line);
  const c = closing({ total: 9, quietMonth: { month: 'Jun', n: 0 } }, [{ text: 'Speak at a meetup', came: false }, { text: '1000 followers', came: true }]);
  assert.deepEqual(c.nextJar, ['Speak at a meetup']);
  assert.ok(c.lines.some(l => l.includes('June')));
});

test('a short win is still a win, not a photo', () => {
  assert.equal(catchFirefly('Your build came 2nd\nTop 3 out of 25').kind, 'ship');
});
