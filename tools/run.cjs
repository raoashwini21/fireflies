// Walks the whole ritual in a phone-sized browser and saves screenshots to /tmp/lg-*.jpg.
// Usage: node tools/run.cjs [tap|mic]
const { chromium } = require('playwright');
const mode = process.argv[2] || 'tap';
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['microphone'] });
  // The test browser's fake mic only beeps, so pretend to blow: steady breath noise for 1.2s, then a pause.
  if (mode === 'mic') await ctx.addInitScript(() => { const t0 = performance.now(); AnalyserNode.prototype.getFloatTimeDomainData = function (b) { const on = ((performance.now() - t0) % 2200) < 1200; for (let i = 0; i < b.length; i++) b[i] = on ? (Math.random() * 2 - 1) * .3 : (Math.random() * 2 - 1) * .005; }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const shot = async n => p.screenshot({ path: `/tmp/lg-${mode}-${n}.jpg`, quality: 72, type: 'jpeg' });
  await p.goto('http://localhost:8770/?' + (process.env.DATE ? 'date=' + process.env.DATE + '&' : '') + 't=' + Date.now()); await p.waitForTimeout(1500); await shot('1-welcome');
  await p.click('#begin'); await p.waitForTimeout(1000);
  for (const t of ['the 4am worrying', 'saying yes to everything', 'comparing myself', 'that one bad review', 'doom scrolling']) { await p.fill('#letIn', t); await p.press('#letIn', 'Enter'); await p.waitForTimeout(500); }
  await p.waitForTimeout(300); await shot('2-letgo-word'); await p.waitForTimeout(1500); await shot('2-letgo');
  await p.click('#toBlow'); await p.waitForTimeout(1600); await shot('3-inhale'); await p.waitForTimeout(3300); await shot('3-fade'); await p.waitForTimeout(2600); await shot('3-blow');
  if (mode === 'mic') { await p.waitForTimeout(600); await shot('3b-blowing'); await p.waitForTimeout(1500); await shot('3c-burst'); await p.waitForTimeout(2500); await shot('3d-full'); await p.waitForTimeout(3000); await shot('3e-soak'); }
  else { await p.click('#tapMode'); await p.waitForTimeout(800); await shot('3b-closed'); await p.click('#handTap');
    for (const [ms, n] of [[700, '3c-glow'], [450, '3c2-opening'], [550, '3d-open-burst'], [600, '3e-follow'], [900, '3f-sky'], [1500, '3g-high']]) { await p.waitForTimeout(ms); await shot(n); } }
  await p.waitForSelector('#night.on', { timeout: 60000 }); await p.waitForTimeout(2500); await shot('4-night');
  await p.click('#toKeep'); await p.waitForTimeout(1800);
  for (const t of ['my Sunday walks', 'building in public', 'bedtime stories', 'my people']) { await p.fill('#keepIn', t); await p.press('#keepIn', 'Enter'); await p.waitForTimeout(1300); if (t === 'my Sunday walks') await shot('5a-keep-flying'); }
  await p.waitForTimeout(2500); await shot('5-keep');
  await p.click('#toEnd'); await p.waitForTimeout(3200); await shot('6-end');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.click('#saveWall')]);
  await dl.saveAs(`/tmp/lg-${mode}-wall.jpg`);
  console.log(mode, 'errors', errs); await b.close();
})();
