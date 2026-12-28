// Shared direction tools: easing, cameras, buffers, captions.
import { rot } from './engine.js';
import { Cells, big, bit, code, INK } from './text.js';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (a, b, x) => clamp((x - a) / (b - a));
export const ss = (a, b, x) => { const t = prog(a, b, x); return t * t * (3 - 2 * t); };
export const io = (a, b, x) => { const t = prog(a, b, x); return t * t * t * (t * (6 * t - 15) + 10); };
export const outC = t => 1 - Math.pow(1 - clamp(t), 3);
export const outE = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t));
export const decay = (n, f, k = 8) => n < f ? 0 : Math.exp(-(n - f) / k);
export const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const hash = (a, b = 0, c = 0) => { let h = Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2147483647) ^ Math.imul(c + 97, 1597334677); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const wob = (t, s = 0) => Math.sin(t * 1.3 + s) * .5 + Math.sin(t * .71 + s * 2.1) * .35 + Math.sin(t * 2.17 + s * 3.7) * .15;   // hand-held drift

// ── camera in front of a screen: aim at source pixel (x,y) and see `w` source pixels across ──
const TAN = .36;
export function look(asp, x, y, w, { yaw = 0, pitch = 0, roll = 0, ap = 0, foc = 0 } = {}) { const M = rot(yaw, pitch, roll), d = w / (2 * TAN * asp); return { uRo: [x + M[6] * d, -y + M[7] * d, M[8] * d], uCam: M, uTan: TAN, uLens: [ap, d + foc] }; }
export const CRT = { uMask: 1, uGain: 1.55, uAmb: .18, uDust: .75, uRefl: .30, uGauss: 0, uGaussT: 0, uBreath: 0, uTear: 0, uCurve: 3.4, uRoll: .05, uDim: 1, uTint: [1, 1, 1] };
// Square-on: angles are measured from the glass itself, which is curved, so 0 means "straight at this spot".
export const square = (asp, x, y, w, { yaw = 0, pitch = 0, curve = CRT.uCurve, ...o } = {}) => { const R = curve * 720, v = look(asp, x, y, w, { yaw: (x - 360) / R + yaw, pitch: (y - 200) / R + pitch, ...o }); v.uRo[2] -= ((x - 360) ** 2 + (y - 200) ** 2) / (2 * R); return v; };
// Reading shot: one whole line, in frame and level from its first letter to the cut. With a wide lens opening and a low
// camera the rows around it fall out of focus. c0 = first column, len = letters, u = 0..1 through the shot.
export const read = (asp, c0, len, row, u, { fill = .86, push = .05, pitch = .10, ap = 2.5, yaw = 0, dx = 0, dy = 0, curve } = {}) => square(asp, (c0 + len / 2) * 9 + dx, row * 16 + 8 + dy, len * 9 / fill * (1 + push * (.5 - u)), { yaw, pitch, ap, curve, foc: (len * 4.5) ** 2 / (4 * 720 * (curve ?? CRT.uCurve)) });
export const FOCUS = { pitch: .28, ap: 44, curve: 8 };               // for a line that has neighbours; use with the FLAT tube
export const FLAT = { uCurve: 8 };
export const gain = w => clamp(2.36 - w * .00053, 1.98, 2.24);       // wider views need less drive to look equally bright

// ── game screens (real captures) ──
let takes; const arts = {};
export async function loadAssets(names) { takes = (await (await fetch('/trailer/capture/takes.json')).json()).takes; for (const n of names) { const a = await (await fetch(`/trailer/art/${n}.json`)).json(); const s = atob(a.cells), c = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) c[i] = s.charCodeAt(i); arts[n] = { cols: a.cols, rows: a.rows, cells: c }; } }
export const art = n => arts[n];
export function screen(take, label, { cursor = true, keep = null, typed = null } = {}) { // keep: rows to show; typed: [row, chars]
  const s = takes[take].find(x => x.l === label); if (!s) throw new Error(`no snap ${take} ${label}`); const v = !cursor && s.off ? s.off : s.on; const cells = new Array(2000);
  for (let y = 0; y < 25; y++) { const r = [...v.rows[y]]; for (let x = 0; x < 80; x++) { const i = y * 80 + x; let ch = r[x], fg = parseInt(v.at[i * 2], 16), bg = parseInt(v.at[i * 2 + 1], 16); if (keep && !keep.includes(y)) { ch = ' '; bg = 0; } if (typed && y === typed[0] && x >= typed[1]) { ch = ' '; } cells[i] = { ch, fg, bg }; } } return { cols: 80, rows: 25, cells }; }
export const rowOf = (take, label, re, nth = 0) => { const s = takes[take].find(x => x.l === label); const hits = s.on.rows.map((r, i) => re.test(r) ? i : -1).filter(i => i >= 0); const r = hits[nth < 0 ? hits.length + nth : nth]; if (r === undefined) throw new Error(`line ${re} not found on screen ${take} ${label}: re-run capture.mjs or update the shot`); return r; };
export const colOf = (take, label, row, text) => takes[take].find(x => x.l === label).on.rows[row].indexOf(text);
export const blank = () => ({ cols: 80, rows: 25, cells: Array.from({ length: 2000 }, () => ({ ch: ' ', fg: 7, bg: 0 })) });
export const write = (b, x, y, s, fg) => { [...s].forEach((ch, i) => { const c = b.cells[y * 80 + x + i]; if (c) { c.ch = ch; c.fg = fg; } }); return b; };

// ── living pictures: a few cells keep swapping to a look-alike glyph ──
const ALT = []; { const px = []; for (let b = 0; b < 256; b++) { const v = []; for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) v.push(bit(b, x, y)); px.push(v); } const usable = b => b > 13 && b < 254 && b !== 32 && !(b >= 0xB0 && b <= 0xB2) && b !== 0xDB; for (let b = 0; b < 256; b++) { if (!usable(b)) { ALT.push(null); continue; } const d = []; for (let c = 0; c < 256; c++) if (c !== b && usable(c)) { let e = 0; for (let i = 0; i < 128; i++) if (px[b][i] !== px[c][i]) e++; d.push([e, c]); } d.sort((p, q) => p[0] - q[0]); ALT.push([d[0][1], d[1][1], d[2][1]]); } }
export function picture(E, slot, name, n, { caps = [], boil = .07, gone = 0, seed = 1, dim = null } = {}) {
  const a = arts[name], v = Math.floor(n / 8); const M = new Map(); let key = `${name}:${v}:${Math.round(gone * 60)}`;
  for (const c of caps) { const k = Math.max(0, Math.min([...c.s].length, c.k ?? 99)); key += `|${c.s}:${k}:${c.fg}:${c.cur ? 1 : 0}`; const s = [...c.s].slice(0, k).join(''); const sx = c.sx ?? 1, sy = c.sy ?? 1; if (c.shadow !== false) big(null, s, c.x + 1, c.y + 1, (x, y) => M.set(y * a.cols + x, [32, 0, 0]), { sx, sy, top: 0, bottom: 15 }); if (c.shadow !== false) big(null, s, c.x + 2, c.y + 1, (x, y) => M.set(y * a.cols + x, [32, 0, 0]), { sx, sy, top: 0, bottom: 15 }); big(null, s, c.x, c.y, (x, y) => M.set(y * a.cols + x, [0xDB, c.fg ?? 15, 0]), { sx, sy, top: 0, bottom: 15 }); if (c.cur) for (let y = 2; y < 12; y++) for (let x = 0; x < 7 * sx; x++) M.set((c.y + y * sy) * a.cols + c.x + k * 8 * sx + x, [0xDB, c.fg ?? 15, 0]); }
  return E.artScreen(slot, a, key, (cx, cy, b, f, g) => { const o = M.get(cy * a.cols + cx); if (o) return o; if (gone > 0 && hash(cx, cy, seed) < gone) return [32, 0, 0]; if (boil && hash(cx, cy, v) < boil && ALT[b]) return [ALT[b][v % 3], f, g]; return null; });
}

// ── neighbours: who lives in the block ──
export function tenants(seed = 5, p = .34) { const L = []; for (let y = 0; y < 25; y++) for (let x = 0; x < 80; x++) { if (hash(x, y, seed) > p) continue; const b = hash(x, y, seed + 1), d = hash(x, y, seed + 2); L.push({ x, y, bg: b < .52 ? 6 : b < .73 ? 14 : b < .86 ? 7 : b < .93 ? 3 : b < .97 ? 2 : 4, g: d < .14 ? '☻' : d < .20 ? '♣' : d < .25 ? '♠' : d < .28 ? '☼' : d < .31 ? '♥' : d < .33 ? '♫' : ' ', br: .32 + .75 * hash(x, y, seed + 3) }); } return L; }
export const flick = (n, on, s) => { const t = n - on; if (t < 0) return 0; if (t > 11) return 1; return [.0, .55, .2, .0, .35, .75, .5, .9, .7, 1, .9, 1][Math.floor(t)] * (hash(s, Math.floor(t)) < .8 ? 1 : .5); };   // a tube light starting up

// ── billboards ──
export function bills(E, list) { list = list.filter(Boolean).sort((a, b) => b.z - a.z).slice(0, 24); const p = new Float32Array(96), r = new Float32Array(96), s = new Float32Array(96); list.forEach((b, i) => { const S = E.sp[b.s]; p.set([b.x, b.y ?? 0, b.z, 0], i * 4); r.set(S.u, i * 4); const m = b.m ?? .11; s.set([S.u[2] * m * (b.sx ?? 1), S.u[3] * m * (b.sy ?? 1), b.e ?? 0, b.a ?? 1], i * 4); }); return { uNB: list.length, uBp: p, uBr: r, uBs: s }; }
export const LAMPS = (k = [1, 1, 1]) => ({ uNL: 3, uLp: [-32.4, 7.7, 17, .0016, 21.6, 7.7, 24, .0019, 54, 7.7, 9, .0013, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], uLc: [120 * k[0], 68 * k[0], 23 * k[0], 190 * k[1], 108 * k[1], 38 * k[1], 90 * k[2], 50 * k[2], 17 * k[2], 0, 0, 0, 0, 0, 0, 0, 0, 0] });
export const POSTS = [{ s: 'lamp', x: 20.6, z: 23.9, m: .085, a: 2 }, { s: 'lamp', x: -33.4, z: 16.9, m: .085, a: 2 }];
export const HEADS = k => [{ s: 'head', x: 21.6, y: 7.55, z: 24.02, m: .13, e: 14 * k[1] + .02 }, { s: 'head', x: -32.4, y: 7.55, z: 17.02, m: .13, e: 12 * k[0] + .02 }];
export const TREES = [{ s: 'spade', x: -52, z: 33, m: 1.05, a: 1.2 }, { s: 'spade', x: -44.5, z: 27, m: .72, a: 1.2 }, { s: 'club', x: 47, z: 34, m: .95, a: 1.2 }, { s: 'spade', x: 55, z: 28, m: .8, a: 1.2 }];
export const WORLD = { uWall: 1, uFog: .0013, uWind: .06, uSky: 1, uPud: .455, uRip: .05, uSpill: .24, uFrameGain: 1, uRain: .11, uFlash: 0, uRows: 25, WD: .12 };
export const worldBase = (E, cells) => { const T = E.setCells(cells); return { ...WORLD, uRows: cells.rows, uCells: T.a, uGlow: T.g, uFont: E.font, uBill: E.bill }; };
export { Cells, big, rot };
