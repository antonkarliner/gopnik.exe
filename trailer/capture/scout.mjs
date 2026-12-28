// Finds dice seeds whose real outcome fits a shot. Runs the port's own play.js headlessly.
import { InputQueue } from '../../src/input.js';
import { makeBuffer } from '../../src/render.js';
import { seeded } from './rng.mjs';
const db = new Map(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) } });
const KEY = 'gopnik.state.v3'; let n = 0; const buf = makeBuffer();
const base = { first_game: false, nick: 'Раздолбай', klass: 'gopnik', str: 4, dex: 3, vitality: 3, luck: 2, hp: 29, max_hp: 29, money: 40, pont: 9, found: { pr: true, trn: true, mar: true, bmar: true, rep: true, girl: true, kl: true } };
export async function session(save) { db.clear(); db.set(KEY, JSON.stringify({ ...base, ...save })); const m = await import('../../src/states/play.js?scout=' + ++n); return m.play; }
export function run(play, save, seed, cmds) { // reuse one module instance: reload state through the game's own "load"
  const q = new InputQueue(); const send = s => { for (const c of s) q.push({ key: c }); q.push({ key: 'Enter' }); return play.update(q); };
  send('reset'); db.set(KEY, JSON.stringify({ ...base, ...save })); send('load'); Math.random = seeded(seed); play.enter(); /* `load` is blocked mid-fight, so clear first */ const out = []; for (const c of cmds) { const nx = send(c); play.draw(buf); let rows = []; for (let y = 0; y < 25; y++) rows.push(buf.cells.slice(y * 80, y * 80 + 80).map(c => c.ch).join('').trimEnd()); out.push(rows); if (nx) { out.end = nx; break; } } return out; }
export const after = (rows, cmd) => { const i = rows.map(r => r.trim()).lastIndexOf('\\> ' + cmd); return rows.slice(i + 1, 22).filter(r => r.trim()).map(r => r.trim()); };
