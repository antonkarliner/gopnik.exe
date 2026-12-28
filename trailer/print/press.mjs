// node trailer/print/press.mjs <name,name | all> [--k 1] [--q 1] [--out dir] [--jpg 92]
// Renders the printed matter (see DESIGNS in press.js). Sizes are in units; k = pixels per unit: 1-2 for a look, 4 for print.
import { execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { resolve, join } from 'node:path';
import { launch } from '../lib/cdp.mjs'; import { serve } from '../lib/server.mjs'; import { root } from '../lib/film.mjs'; import { SIZES } from './sizes.js';
const [spec, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.join(' ').split('--').filter(Boolean).map(s => s.trim().split(/\s+/)));
const k = +(opt.k ?? 1), q = +(opt.q ?? 1), dir = resolve(opt.out ?? '.'), names = spec === 'all' ? Object.keys(SIZES) : spec.split(','); mkdirSync(dir, { recursive: true });
for (const name of names) { const [u, v] = SIZES[name], K = name === 'poster_exe' ? 4 : k, w = u * K, h = v * K, file = join(dir, `${name}.png`), t0 = Date.now(), errs = [];
  const srv = await serve(root, (n, buf) => { execFileSync('ffmpeg', ['-v', 'fatal', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', ...(n ? ['-vf', 'vflip'] : []), '-frames:v', '1', file], { input: buf, maxBuffer: 1 << 30 }); });
  const b = await launch({ width: 800, height: 600 }); b.on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); if (d.method === 'Runtime.consoleAPICalled') errs.push(d.params.args.map(a => a.value ?? a.description).join(' ')); });
  try { await b.goto(`http://127.0.0.1:${srv.port}/trailer/print/index.html`); await b.evaluate(`new Promise((r,j)=>{const f=()=>window.ready?r():window.filmError?j(new Error(window.filmError)):setTimeout(f,30);f();})`);
    await b.evaluate(`press.print(${JSON.stringify(name)},${w},${h},${K},${q})`); if (opt.jpg) execFileSync('magick', [file, '-quality', String(opt.jpg), '-sampling-factor', '4:4:4', file.replace(/png$/, 'jpg')]); console.log(`${name}: ${w}x${h}, ${((Date.now() - t0) / 1000).toFixed(1)} s`); }
  catch (e) { console.error(name + ': ' + String(e.message).slice(0, 1500)); process.exitCode = 1; } finally { if (errs.length) console.log([...new Set(errs)].slice(0, 6).join('\n').slice(0, 1200)); await b.close(); srv.close(); } }
process.exit();
