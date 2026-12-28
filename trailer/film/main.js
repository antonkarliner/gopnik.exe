import { Engine } from './engine.js';
import * as T from './timeline.js';
import { loadAssets } from './kit.js';
import { SHOTS } from './shots.js';
import { overlayFor } from './overlay.js';
let E, quality = 1, langs = ['ru'];
export async function init(w, h, o = {}) { E = new Engine(document.getElementById('c'), w, h); E.asp = w / h; quality = o.q ?? 1; langs = (o.lang ?? 'ru').split(','); await loadAssets(['stela', 'hydro', 'minds', 'elcovka', 'ob', 'shluz', 'alley']); await E.loadExe(); for (const k of ['spectrum', 'cues']) { try { const r = await fetch(`/trailer/audio/${k}.json`); if (r.ok) E[k === 'spectrum' ? 'spec' : 'cues'] = await r.json(); } catch {} } return T.LENGTH; }
export function draw(n) { const s = T.shotAt(n), job = SHOTS[s.id](E, s.n, x => Math.max(4, Math.round(x * quality))); (job.post ??= {}).u = { uSeed: s.n + 1, ...job.post.u }; E.render(job); return { s, job }; }
export async function frame(n) { const { s, job } = draw(n); for (const v of langs) { overlayFor(E, s, v); E.develop(job.post); const r = await fetch(`/frame?n=${n}&v=${v}`, { method: 'POST', body: E.read() }); if (!r.ok) throw new Error('sink ' + r.status); } }
export async function range(a, b, step = 1) { const t0 = performance.now(); for (let n = a; n < b; n += step) await frame(n); return Math.round(performance.now() - t0); }
export function bench(n, k) { const px = new Uint8Array(4), done = () => E.gl.readPixels(0, 0, 1, 1, E.gl.RGBA, E.gl.UNSIGNED_BYTE, px); draw(n); E.develop({}); done(); const t = performance.now(); for (let i = 0; i < k; i++) { const { job } = draw(n); E.develop(job.post); done(); } return (performance.now() - t) / k; }
