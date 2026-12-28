// Runs the film without drawing it: same shots, same cameras, an engine that only remembers what it was asked to show.
import { readFileSync, existsSync } from 'node:fs';
const root = new URL('../..', import.meta.url), json = u => JSON.parse(readFileSync(new URL('.' + u, root))); globalThis.fetch ??= null; const web = globalThis.fetch;
globalThis.fetch = (u, ...a) => typeof u === 'string' && u.startsWith('/') ? Promise.resolve({ ok: true, json: async () => json(u) }) : web(u, ...a);
export const T = await import('../film/timeline.js'), { loadAssets } = await import('../film/kit.js'), { SHOTS } = await import('../film/shots.js'), { labelsAt } = await import('../film/overlay.js');
export const ART = ['stela', 'hydro', 'minds', 'elcovka', 'ob', 'shluz', 'alley']; await loadAssets(ART);
const side = n => { const u = new URL(`../audio/${n}.json`, import.meta.url); return existsSync(u) ? JSON.parse(readFileSync(u)) : null; };
const sprite = new Proxy({}, { get: (_, k) => ({ u: [String(k), 0, 8, 16] }) }); let seen = {};
export const E = { asp: 16 / 9, w: 1920, h: 1080, sp: sprite, font: 'font', bill: 'bill', exe: 'exe', spec: side('spectrum'), cues: side('cues'),
  gameScreen: (slot, buf) => (seen.game = buf, { w: 720, h: 400 }), artScreen: (slot, a, key, mod) => (seen.art = { key, mod, cols: a.cols, rows: a.rows }, { w: a.cols * 8, h: a.rows * 16 }), paint: (slot, w, h, key, draw) => (seen.paint = { key, draw }, { w, h }),
  setCells: c => (seen.cells = { cols: c.cols, rows: c.rows, ch: c.ch.slice(), fg: c.fg.slice(), bg: c.bg.slice(), br: c.br.slice() }, { a: 'cells', g: 'glow' }) };
export function shoot(n) { seen = {}; const s = T.shotAt(n), job = SHOTS[s.id](E, s.n, x => x); return { s, job, seen, labels: labelsAt(s) }; }
