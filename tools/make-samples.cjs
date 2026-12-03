// Renders made-up win screenshots (invented people, no real brands) for the sample folder.
const { chromium } = require('playwright');
const S = [
  ['Screenshot 2026-01-09 at 9.41.12 PM.png', 'comment', { name: 'Priya Nair', meta: '2h', text: 'This is such a useful breakdown. Saved it for my team! 🙌' }],
  ['Screenshot_20260214-183302.png', 'dm', { name: 'Rahul (old manager)', text: 'Saw your post today. So proud of how far you have come since you switched. Keep going!' }],
  ['Screenshot 2026-03-02 at 11.05.44 AM.png', 'stat', { label: 'Post impressions', value: '4,812', delta: '+312% vs last post' }],
  ['IMG_20260417_101530.png', 'dm', { name: 'Client - Meera', text: 'Loved the demo yesterday. Your tool saved us hours this week, thank you!' }],
  ['Screenshot 2026-05-21 at 7.12.09 PM.png', 'milestone', { title: 'You reached 1,000 followers', sub: 'Thanks for sharing your work' }],
  ['Screenshot 2026-07-08 at 4.30.51 PM.png', 'comment', { name: 'Arjun Mehta', meta: '1d', text: 'First time I actually understood this topic. Great job explaining it!' }],
  ['Screenshot_20260819-221045.png', 'stat', { label: 'Reply rate', value: '12.4%', delta: 'best campaign this year' }],
  ['Screenshot 2026-10-26 at 9.02.33 AM.png', 'milestone', { title: 'Your build came 2nd', sub: 'Top 3 out of 25 builders' }],
  ['Screenshot 2026-10-04 at 8.15.40 PM.png', 'comment', { name: 'Dev Kapoor', meta: '3h', text: 'Bookmarked. This is the clearest explanation I have seen all year 🔥' }],
  ['Screenshot 2026-10-12 at 10.20.05 AM.png', 'stat', { label: 'New subscribers this week', value: '214', delta: 'your best week so far' }],
  ['Screenshot 2026-10-19 at 6.02.51 PM.png', 'dm', { name: 'Nisha', text: 'Just wanted to say thank you. Your advice helped me land my first client!' }],
  ['Screenshot 2026-11-30 at 6.48.20 PM.png', 'dm', { name: 'Sana', text: 'Your thread got me to ship my first project. Thank you so much ❤️' }],
];
const css = `body{margin:0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#f3f2ef;width:720px;padding:36px;box-sizing:border-box}
.card{background:#fff;border-radius:14px;padding:26px 28px;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.row{display:flex;gap:14px;align-items:center;margin-bottom:12px}.av{width:52px;height:52px;border-radius:50%;background:#b9c6d8}
.n{font-weight:700;font-size:22px;color:#1d1d1f}.m{color:#777;font-size:16px}.t{font-size:22px;line-height:1.45;color:#222}
.bub{background:#e8f0fe;border-radius:18px;padding:18px 22px;font-size:22px;line-height:1.45;color:#111;max-width:560px}
.lab{font-size:18px;color:#555}.val{font-size:58px;font-weight:800;color:#111;margin:6px 0}.del{color:#127a3a;font-size:20px;font-weight:600}
.ms{text-align:center;padding:30px}.ms .big{font-size:30px;font-weight:800;color:#111}.ms .s{font-size:19px;color:#666;margin-top:8px}`;
const html = (k, d) => k === 'comment' ? `<div class=card><div class=row><div class=av></div><div><div class=n>${d.name}</div><div class=m>${d.meta}</div></div></div><div class=t>${d.text}</div></div>`
  : k === 'dm' ? `<div class=card><div class=row><div class=av></div><div class=n>${d.name}</div></div><div class=bub>${d.text}</div></div>`
  : k === 'stat' ? `<div class=card><div class=lab>${d.label}</div><div class=val>${d.value}</div><div class=del>${d.delta}</div></div>`
  : `<div class="card ms"><div style="font-size:54px">🎉</div><div class=big>${d.title}</div><div class=s>${d.sub}</div></div>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 720, height: 400 }, deviceScaleFactor: 1.5 });
  for (const [f, k, d] of S) { await p.setContent(`<style>${css}</style>${html(k, d)}`); const el = await p.$('body'); await el.screenshot({ path: 'sample/' + f }); }
  await b.close(); console.log(S.length, 'samples'); })();
