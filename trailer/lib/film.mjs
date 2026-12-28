// Opens the film page in Chrome and streams finished frames to a callback.
import { launch } from './cdp.mjs'; import { serve } from './server.mjs'; import { fileURLToPath } from 'node:url';
export const root = fileURLToPath(new URL('../..', import.meta.url));
export async function open({ w = 1920, h = 1080, q = 1, lang = 'ru' } = {}, onFrame) {
  // Chrome keeps every posted frame (33 MB in 4K) until its memory is collected, so ask for that after every fourth one.
  let b, posted = 0; const srv = await serve(root, async (n, buf, v) => { await onFrame(n, buf, v); if (++posted % 4 === 0) await b.send('HeapProfiler.collectGarbage'); }); b = await launch({ width: w, height: h }); const errs = [];
  b.on(d => { if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); if (d.method === 'Runtime.consoleAPICalled' && /warn|error/.test(d.params.type)) errs.push(d.params.args.map(a => a.value ?? a.description).join(' ')); });
  await b.goto(`http://127.0.0.1:${srv.port}/trailer/film/index.html`);
  await b.evaluate(`new Promise((r,j)=>{const f=()=>window.ready?r():window.filmError?j(new Error(window.filmError)):setTimeout(f,30);f();})`);
  const length = await b.evaluate(`film.init(${w},${h},${JSON.stringify({ q, lang })})`);
  return { length, errs, dir: b.dir, kill: b.kill, run: (a, z, step = 1) => b.evaluate(`film.range(${a},${z},${step})`), frame: n => b.evaluate(`film.frame(${n})`), bench: (n, k = 3) => b.evaluate(`film.bench(${n},${k})`), close: async () => { await b.close(); srv.close(); } };
}
