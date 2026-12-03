// Reads every sample screenshot with the same OCR the browser will use, then wraps the year.
import { createWorker } from 'tesseract.js';
import fs from 'fs';
import { catchFirefly, wrapYear } from '../docs/engine.js';
const dir = 'sample', files = fs.readdirSync(dir).filter(f => /\.(png|jpe?g)$/i.test(f));
const worker = await createWorker('eng', 1, { langPath: 'node_modules/@tesseract.js-data/eng/4.0.0_best_int', gzip: true, cachePath: '/tmp/tcache' });
await worker.setParameters({ tessedit_pageseg_mode: '11' });  // sparse text: app screens, big numbers
const flies = [];
for (const f of files) {
  const t0 = Date.now(); const { data } = await worker.recognize(`${dir}/${f}`);
  const fly = catchFirefly(data.text, f);
  flies.push(fly);
  console.log(`${String(Date.now() - t0).padStart(5)}ms ${fly.kind.padEnd(6)} who=${fly.who ?? '-'} num=${fly.number?.raw ?? '-'}(${fly.number?.what ?? ''}) words=${fly.words.join(',')} | ${data.text.replace(/\s+/g, ' ').slice(0, 70)}`);
}
await worker.terminate();
const w = wrapYear(flies);
console.log(JSON.stringify({ ...w, brightest: w.brightest?.text.slice(0, 60), firstOne: w.firstOne?.text.slice(0, 60), firstCaught: undefined, lastCaught: undefined }, null, 1));
