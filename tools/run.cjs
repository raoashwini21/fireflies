// Walks the whole sample flow on a phone-sized screen and screenshots each step.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8770/'); await p.waitForTimeout(1200); await p.screenshot({ path: '/tmp/ff-1.jpg', quality: 70, type: 'jpeg' });
  const t0 = Date.now(); await p.click('#sampleBtn'); await p.waitForTimeout(2500); await p.screenshot({ path: '/tmp/ff-2.jpg', quality: 70, type: 'jpeg' });
  await p.waitForSelector('#fillDone:not([hidden])', { timeout: 120000 }); console.log('read 9 in', Date.now() - t0, 'ms');
  await p.screenshot({ path: '/tmp/ff-3.jpg', quality: 70, type: 'jpeg' });
  await p.click('#toWishes'); await p.waitForTimeout(300); await p.click('#skipPicks'); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/ff-4.jpg', quality: 70, type: 'jpeg' });
  await p.click('#startStory');
  const n = await p.$$eval('#pips i', x => x.length); console.log('slides', n);
  for (let i = 0; i < n; i++) {
    await p.waitForTimeout(1300);
    await p.screenshot({ path: `/tmp/ff-s${String(i).padStart(2, '0')}.jpg`, quality: 70, type: 'jpeg' });
    const yes = await p.$('[data-wish="yes"]');
    if (yes) { await yes.click(); await p.waitForTimeout(900); continue; }
    if (i < n - 1) await p.click('#next', { position: { x: 200, y: 60 } });   // the middle now opens the screenshot
  }
  await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/ff-end.jpg', quality: 70, type: 'jpeg' });
  console.log('errors', errs); await b.close();
})();
