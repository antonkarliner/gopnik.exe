// The film, shot by shot. Every function gets n = frame inside the shot and returns one render job.
import * as T from './timeline.js';
import { RANKS as RANK_NAMES } from '../../src/states/ranks.js';
import { CGA, overlayText } from './text.js';
import { clamp, lerp, prog, ss, io, outC, outE, decay, mix3, hash, wob, look, square, read, FOCUS, FLAT, gain, CRT, screen, rowOf, colOf, blank, write, picture, art, tenants, flick, bills, LAMPS, POSTS, HEADS, TREES, WORLD, worldBase, Cells, big, rot } from './kit.js';
const FPS = T.FPS, SH = .5;                                      // 180-degree shutter
const px = r => r * 16 + 8;                                       // text row -> raster line
const crt = (E, tex, n, spp, cam, o = {}, post = {}) => ({ kind: 'crt', spp, base: { ...CRT, uSrc: [tex.w, tex.h], uScr: tex, ...o }, at: s => { const m = n + s * SH; return { uT: m / FPS + 7, ...cam(m) }; }, post: { u: { uExp: 1, uBloomK: .17, uVig: .5, ...post } } });
const typed = (n, [f0, per], len) => clamp(Math.floor((n - f0) / per) + 1, 0, len);
const soft = (m, t, k) => 1 / (1 + Math.exp(-1.7 * (m - t) / k));   // a step that glides
const jolt = (m, fs, a, k = 5) => { let x = 0, y = 0; for (const f of fs) { const d = decay(m, f, k); if (d < .004) continue; x += Math.sin((m - f) * 1.9 + f) * d * a; y += Math.cos((m - f) * 2.3 + f * 1.7) * d * a; } return [x, y]; };

const DARK_RED = 4.1;                                              // screen brightness when the line to read is in CGA colour 4
const upto = r => ({ keep: [...Array(r + 1).keys()] });              // the screen as it is being printed: nothing below row r yet
const prompt = (E, a, b, yaw) => m => look(E.asp, 46, px(22), lerp(122, 106, outC((m - a) / (b - a + 2))), { yaw, pitch: .15, ap: 1.6 });   // one key at the DOS prompt

export const SHOTS = {
  // ── newsreel: the famous city of science, printed in characters ──
  stela(E, n, q) {
    const s = 'АКАДЕМГОРОДОК', k = typed(n, T.TYPE.stela, 13); const tex = picture(E, 'pic', 'stela', n, { caps: [{ s, k, x: 18, y: 48, fg: 15, cur: n >= 84 && (k < 13 || (n >> 4) & 1) }] });
    return crt(E, tex, n, q(56), m => { const t = io(-34, 136, m), d = m / 224; return look(E.asp, lerp(905, 948 + 10 * d, t), lerp(392, 548, t), lerp(300, 1790 - 46 * d, t), { yaw: lerp(-.56, -.012, t), pitch: lerp(.30, .008, t), roll: lerp(-.10, 0, t), ap: lerp(7, .4, t) }); }, { uGain: 1.35 });
  },
  hydro(E, n, q) {
    const s = 'ГОРОД УЧЁНЫХ', k = typed(n, T.TYPE.hydro, 12); const tex = picture(E, 'pic', 'hydro', n, { caps: [{ s, k, x: 24, y: 47, fg: 15, cur: k < 12 || (n >> 4) & 1 }] });
    return crt(E, tex, n, q(40), m => look(E.asp, lerp(952, 985, m / 112), lerp(548, 530, m / 112), lerp(1790, 1700, outC(m / 150)), { yaw: lerp(.05, .015, m / 112), pitch: .01, ap: .6 }), { uGain: 1.3 });
  },
  minds(E, n, q) {
    const s = 'ЛУЧШИЕ УМЫ СТРАНЫ', k = typed(n, T.TYPE.minds, 17); const tex = picture(E, 'pic', 'minds', n, { caps: [{ s, k, x: 22, y: 8, fg: 15, cur: k < 17 || (n >> 4) & 1 }] });
    return crt(E, tex, n, q(40), m => look(E.asp, lerp(935, 965, m / 112), lerp(520, 585, m / 112), lerp(1780, 1690, m / 112), { yaw: lerp(-.05, -.01, m / 112), pitch: -.01, ap: .6 }), { uGain: 1.3 });
  },
  ity(E, n, q) {
    const s = 'И ТЫ.', k = typed(n, T.TYPE.ity, 5); const tex = picture(E, 'pic', 'minds', n, { gone: clamp((n + 1) / 15), boil: .07, caps: n < 18 ? [] : [{ s, k, x: 86, y: 25, fg: 15, sx: 2, sy: 1, shadow: false, cur: (k < 5 ? true : (n >> 4) & 1) }] });
    return crt(E, tex, n, q(48), m => look(E.asp, 960, 510, lerp(1540, 1400, outC(m / 130)), { yaw: .05 + .015 * wob(m / 40), pitch: .02, ap: .8 }), { uGain: 1.35, uGauss: .35 * decay(n, 0, 5), uGaussT: n / FPS });
  },

  // ── before the university ──
  rector1(E, n, q) {
    const R = rowOf('class', 'intro2', /урод/), A = T.SPEECH.rector1a, B = T.SPEECH.rector1b, t0 = T.RECTOR1.turn, two = n >= t0; const c = two ? 41 + T.said(B, n) : 12 + T.said(A, n), busy = two ? c < 57 : n >= A.at && c < 40;
    const buf = screen('class', 'intro2', { keep: [R], typed: [R, c] }); if (two) write(buf, 0, R, ' '.repeat(41), 7); const cur = busy || (n >> 4) & 1; if (cur) write(buf, c, R, '_', 14); const tex = E.gameScreen('g', buf, `r1:${c}:${cur ? 1 : 0}`);
    return crt(E, tex, n, q(56), m => two ? read(E.asp, 41, 16, R, (m - t0) / 84, { fill: .60, push: .09, pitch: .09 }) : read(E.asp, 4, 36, R, m / t0, { fill: .84, push: .08, pitch: .12, yaw: -.02 }), { uGain: gain(two ? 240 : 386) });
  },
  ty(E, n, q) {
    const R = rowOf('class', 'intro2', /А типа/), L = T.SPEECH.ty, c = 8 + T.said(L, n), cur = n < L.at ? ((n + 8) % 28) < 15 : c < 18 || (n >> 4) & 1; const buf = screen('class', 'intro2', { keep: [R], typed: [R, c] }); if (cur) write(buf, c, R, '_', 10);
    return crt(E, E.gameScreen('g', buf, `ty:${c}:${cur ? 1 : 0}`), n, q(56), m => read(E.asp, 4, 14, R, m / 140, { fill: .42, push: .06, pitch: .08, yaw: .02 }), { uGain: 2.2 });   // small, alone, in a lot of dark
  },
  rector2(E, n, q) {
    const R = rowOf('class', 'intro2', /отчислен/), h = T.RECTOR2.hit, on = n >= h; const buf = screen('class', 'intro2', { keep: [R], typed: [R, on ? 32 : 12] }); if (!on && n > 6) write(buf, 12, R, '_', 14); const g = on ? Math.exp(-(n - h) / 8) : 0;
    return crt(E, E.gameScreen('g', buf, `r2:${on}:${n > 6}`), n, q(60), m => { const j = jolt(m, [h], 5, 5), z = on ? outE((m - h) / 16) : 0; return square(E.asp, lerp(92, 162, z) + j[0], px(R) + j[1], lerp(236, 312, z) - 12 * ss(h + 16, 140, m), { yaw: lerp(-.05, 0, z), pitch: lerp(.12, .06, z), ap: 2 }); }, { uGain: 2.22 + 1.6 * g, uGauss: g, uGaussT: (n - h) / FPS, uBreath: .03 * g }, { uBloomK: .17 + .16 * g, uFade: 1 - ss(131, 138, n) });
  },

  // ── «Это слышали все» ──
  tower(E, n, q) {
    const C = T.TOWER, c = E._tower ??= new Cells(80, 25); c.clear(); const L = E._ten ??= tenants(5, .36).map(t => { const d = Math.hypot((t.x - 39.5) * .56, t.y - 9); return { ...t, on: C.wake + (d < 1.6 ? 1e6 : 0) + 26 * Math.pow(hash(t.x, t.y, 41), .55) + Math.pow(d / 26, .62) * 108 * (.55 + .45 * hash(t.x, t.y, 42)), out: C.off + 20 * hash(t.x, t.y, 43) }; });
    const first = [[52, 9, C.wake, 14], [27, 8, C.wake + 22, 6], [48, 12, C.wake + 36, 7], [33, 6, C.wake + 46, 14], [57, 7, C.wake + 54, 3]]; if (n < C.vow) { for (const t of L) if (Math.abs(t.y - 9) > 0 || t.x < 29 || t.x > 50) { const k = flick(n, t.on, t.x * 31 + t.y) * (n < t.out ? 1 : 0); if (k > 0) c.set(t.x, t.y, t.g, 0, t.bg, t.br * k); } for (const [x, y, f, bg] of first) { const k = flick(n, f, x) * (n < C.off + 12 ? 1 : 0); if (k > 0) c.set(x, y, '☻', 0, bg, .95 * k); } }
    if (n < C.off + 6) { const s = 'Это слышали все'; [...s].forEach((ch, i) => c.set(32 + i, 9, ch, 12, 0, 1.55 * (n < C.text + 20 ? flick(n, C.text + i * 1.1, i) : 1))); }
    const dead = n >= C.dark; const put = (t, y, f, per, fg, br) => { const x0 = Math.round((80 - t.length) / 2); [...t].forEach((ch, i) => { const k = flick(n, f + i * per, i + y); if (k > 0 && ch !== ' ') c.set(x0 + i, y, ch, fg, 0, br * k); }); };
    if (n >= C.vow && !dead) { put('Ты решил доказать свою крутизну', 4, C.vow - 5, .3, 15, 1.5); if (n >= C.big) big(null, 'ВСЕМУ МИРУ', 0, 8, (x, y) => { const k = flick(n, C.big + 5 * hash(x, y, 51), x * 3 + y); if (k > 0) c.set(x, y, ' ', 0, 15, (1.0 + .4 * hash(x, y, 52)) * k + 1.4 * decay(n, C.big + 4, 9)); }, { top: 2, bottom: 13 }); if (n >= C.vow2) put('(в твоем понимании - Городу).', 22, C.vow2, .25, 7, 1.7); }
    const lamp = n < 118 ? 0 : flick(n, 118, 9) * 1, L2 = flick(n, 142, 4), kk = [L2, lamp, 1]; const me = { s: 'me15', x: 3.4, z: 43, m: .20, e: 1.5 };
    const rowY = r => 4.2 + (25 - r - .5) * 2.8; const cam = m => { if (m >= C.vow && m < C.big) { const u = (m - C.vow) / 112; return { uRo: [lerp(-2.2, 1.6, u), rowY(4) - .4, lerp(42.5, 40, u)], uCam: rot(lerp(-.05, .035, u), .012, 0), uTan: .40, uShift: [0, 0], uLens: [.12, 41] }; } if (m >= C.vow2) { const u = (m - C.vow2) / 105; return { uRo: [lerp(1.5, -.8, u), rowY(22) + .6, lerp(39.5, 37.5, u)], uCam: rot(lerp(.04, -.02, u), -.01, 0), uTan: .40, uShift: [0, 0], uLens: [.12, 38] }; }
      const t = m >= C.big ? 1 : io(C.pull[0], C.pull[1], m), j = jolt(m, [C.big], .22, 7), w = m >= C.big ? (m - C.big) / 56 : 0; return { uRo: [lerp(-.2, 0, t) + .10 * wob(m / 70) + j[0], lerp(47.8, 2.0, Math.pow(t, .82)) + j[1] * .4, lerp(23.5, 112, t) - 9 * outC(w)], uCam: rot(0, 0, 0), uTan: .40, uShift: [0, lerp(0, .66, ss(.10, 1, t))], uLens: [lerp(.10, .02, t), lerp(23.5, 90, t)] }; };
    return { kind: 'world', spp: q(64), base: { ...worldBase(E, c), ...LAMPS(kk), ...bills(E, [me, ...POSTS, ...HEADS(kk), ...TREES]), uWall: 1, uSky: lerp(.35, 1, ss(70, 190, n)), uRain: .11 * ss(20, 130, n) + .02 }, at: s => { const m = n + s * SH; return { uT: m / FPS + 3, ...cam(m) }; }, post: { u: { uExp: lerp(1.55, 1.32, ss(90, 216, n)) + .5 * decay(n, C.big + 3, 9), uBloomK: .15, uVig: .55, uFade: ss(0, 5, n) } } };
  },

  // ── the real game ──
  class(E, n, q) {
    const C = T.CLASS, name = n >= C.enter, i = C.picks.filter(f => n >= f).length - 1, l = name ? 'name' : 'pick' + i, on = (n >> 4) & 1; const tex = E.gameScreen('g', screen('class', l, { cursor: !!on }), `cl:${l}:${name ? on : 0}`);
    if (name) return crt(E, tex, n, q(52), m => square(E.asp, 126, px(14) + 2, lerp(306, 286, outC((m - C.enter) / 112)), { pitch: .10, ap: 2 }), { uGain: 2.2 });
    return crt(E, tex, n, q(52), m => square(E.asp, lerp(214, 208, m / C.enter), px(5) - 4 + 5 * (soft(m, C.picks[1] + 3, 3) + soft(m, C.picks[2] + 3, 3)), lerp(424, 398, m / C.enter), { yaw: lerp(-.03, .01, m / C.enter), pitch: .06, ap: 1 }), { uGain: gain(410), uRefl: .12 });
  },
  wander(E, n, q) {
    const C = T.WANDER, l = n < C.key ? 'idle' : n < C.enter ? '1:w' : '1:!'; if (n < C.enter) return crt(E, E.gameScreen('g', screen('fight', l), 'w:' + l), n, q(64), prompt(E, 0, C.enter, -.13), { uGain: 2.24 });
    const r = rowOf('fight', '1:!', /Ты встретил/); return crt(E, E.gameScreen('g', screen('fight', l, upto(r)), 'w:in'), n, q(72), m => read(E.asp, 2, 41, r, (m - C.enter) / 140, { ...FOCUS, push: .07 }), { ...FLAT, uGain: DARK_RED + .8 * decay(n, C.enter, 4), uBreath: .012 * decay(n, C.enter, 5) });
  },
  backup(E, n, q) {
    const C = T.BACKUP; const l = n < C.key ? '1:!' : n < C.enter ? '2:v' : '2:!'; if (n < C.enter) return crt(E, E.gameScreen('g', screen('fight', l), 'v:' + l), n, q(64), prompt(E, 0, C.enter, .13), { uGain: 2.24 });
    const r = rowOf('fight', '2:!', /Подошли/), gsm = ss(C.enter + 50, 106, n) * (((n * 7) % 13) < 6 ? 1 : .25) * (n < 107 ? 1 : 0); // a mobile is about to ring next to the monitor
    return crt(E, E.gameScreen('g', screen('fight', l, upto(r)), 'v:in'), n, q(72), m => read(E.asp, 2, 29, r, io(C.enter, 107, m), { ...FOCUS, fill: .82, push: .16 }), { ...FLAT, uGain: 2.2, uTear: gsm * .45, uGauss: gsm * .03, uGaussT: n / FPS }, { uFade: n >= 107 ? 0 : 1 });
  },

  // ── DROP. The block turns into the spectrum analyser every one of us had on screen in 2003 ──
  yard(E, n, q) {
    const Y = T.YARD, c = E._yard ??= new Cells(80, 25); c.clear(); const f = T.START.yard + n; spectrum(E, c, f); const K = Y.kicks, last = K.filter(k => n >= k); const near = n >= Y.close;
    const lead = m => { let a = 0; K.forEach((k, i) => { if (i % 2 === 0 || i > 3) a = Math.max(a, m < k - 5 ? 0 : m < k ? (m - k + 5) / 5 : decay(m, k, 6)); }); return a; }; const hitE = m => K.reduce((a, k) => Math.max(a, decay(m, k, 5)), 0); const push = K.reduce((a, k) => a + (n >= k ? outC((n - k) / 9) * .85 : 0), 0);
    const gx = i => { const t = outC(prog(-6 + i * 5, 34 + i * 5, n)); return lerp(-52, -13.2 + i * 2.7, t); }; const hop = i => Math.abs(Math.sin((n + i * 9) * Math.PI / 28)) * .55; const gl = i => i === 1 ? 0 : 0;
    const gang = [0, 1, 2].map(i => { const turn = K[(i * 2 + 1) % 8], a = n < turn - 5 ? 0 : n < turn ? (n - turn + 5) / 5 : decay(n, turn, 6); return { s: 'he10', x: gx(i) + a * (8 - i * 1.6), y: hop(i) + a * .7, z: 41.5 + i * .35, m: .185, e: 1.35 }; });
    const a0 = lead(n), h0 = hitE(n); const me = { s: 'me15', x: -4.6 + a0 * 3.3, y: a0 * 1.0 + hop(1.5) * .4, z: 42.6, m: .20, e: 1.7 }; const foe = { s: 'he12', x: 2.6 + push * .32 + h0 * 1.5, y: h0 * .75, z: 42.2, m: .34, sx: 1 + .22 * h0, sy: 1 - .20 * h0, e: 1.5 + 3.0 * h0 };
    const teeth = []; [84, 140, 196].forEach((k, j) => { for (let i = 0; i < 4; i++) { const t = (n - k) / FPS; if (t < 0 || t > 1.1) continue; const vx = 5 + 7 * hash(i, j, 1), vy = 6 + 5 * hash(i, j, 2); let y = 2.0 + vy * t - 13 * t * t; let x = 4 + push * .32 + vx * t; if (y < 0) y = Math.abs(y) * .35 * Math.exp(-t * 2); teeth.push({ s: 'tooth', x, y, z: 42.9, m: .075, e: 2.4 }); } });
    const flash = last.length ? decay(n, last.at(-1), 7) : 0; const cam = m => { const j = jolt(m, K, .16, 5); if (!near) return { uRo: [lerp(-3.2, 1.2, m / 112) + j[0], 1.75 + j[1] * .5, lerp(99, 88, outC(m / 140))], uCam: rot(0, 0, .0), uTan: .40, uShift: [0, .70], uLens: [.03, 50] }; const u = (m - Y.close) / 112; return { uRo: [lerp(-6.5, -2.2, u) + j[0] * 1.2, lerp(1.2, 1.5, u) + j[1] * .6, lerp(67, 63, u)], uCam: rot(lerp(-.10, -.04, u), .0, lerp(.012, -.01, u)), uTan: .40, uShift: [0, .42], uLens: [.10, 23] }; };
    return { kind: 'world', spp: q(64), base: { ...worldBase(E, c), ...LAMPS([1, 1 + flash * .8, 1]), ...bills(E, [me, foe, ...gang, ...teeth, ...POSTS, ...HEADS([1, 1, 1]), ...TREES]), uRain: .12, uSpill: .30, uFlash: 0 }, at: s => { const m = n + s * SH; return { uT: m / FPS + 9, ...cam(m) }; }, post: { u: { uExp: 1.30 + .30 * flash, uBloomK: .17 + .05 * flash, uVig: .55 } } };
  },

  fight(E, n, q) {
    const F = T.FIGHT, k = F.k.filter(f => n >= f).length; const lab = k === 0 ? '2:!' : `${k + 2}:!`; const key = n < 336 && F.k[k] !== undefined && n >= F.k[k] - 4 ? `${k + 3}:k` : lab; const tex = E.gameScreen('g', screen('fight', key), 'f:' + key); const lastK = k ? F.k[k - 1] : -99, imp = decay(n, lastK, 5);
    if (n < F.crowd) return crt(E, tex, n, q(48), m => { const j = jolt(m, F.k, 5, 5); return look(E.asp, 360 + j[0], 199 + j[1], lerp(716, 690, m / 70), { yaw: lerp(-.035, .02, m / 70), pitch: .015, ap: .12 }); }, { uGain: 1.98 + 1.1 * imp, uBreath: .020 * imp, uRefl: .25 });
    if (n < F.k[3]) { const r = rowOf('fight', '5:!', /слабо бьёшь/); return crt(E, tex, n, q(72), m => read(E.asp, 2, 44, r, (m - F.crowd) / 140, { ...FOCUS, fill: .88, push: .08 }), { ...FLAT, uGain: gain(450) }); }
    if (n < F.k[4]) { const h = F.k[3], r = rowOf('fight', '6:!', /Двойной урон/), g = Math.exp(-(n - h) / 8); return crt(E, E.gameScreen('h', screen('fight', '6:!', upto(r)), 'f:bong'), n, q(72), m => { const j = jolt(m, [h], 6, 5), z = outE((m - h) / 14), c = read(E.asp, 2, 40, r, (m - h) / 154, { ...FOCUS, fill: lerp(1.02, .87, z), push: .06, dx: j[0], dy: j[1] * .6 }); return c; }, { ...FLAT, uGain: 2.2 + 1.6 * g, uGauss: g, uGaussT: (n - h) / FPS, uBreath: .035 * g }, { uBloomK: .17 + .15 * g }); }
    if (n < F.k[7]) return crt(E, tex, n, q(48), m => { const j = jolt(m, F.k.slice(4), 6, 5), u = (m - F.k[4]) / 42; return square(E.asp, 250 + j[0], 214 + j[1], lerp(500, 452, u), { yaw: lerp(.05, -.02, u), pitch: .04, ap: .8 }); }, { uGain: 2.05 + 1.1 * imp, uBreath: .022 * imp, uRefl: .25 });
    const r = rowOf('fight', '10:!', /сдох/); return crt(E, E.gameScreen('h', screen('fight', '10:!', upto(r)), 'f:dead'), n, q(72), m => { const j = jolt(m, [F.k[7]], 1.2, 3); return read(E.asp, 2, 21, r, (m - F.k[7]) / 70, { ...FOCUS, fill: .74, push: .07, dx: j[0], dy: j[1] }); }, { ...FLAT, uGain: 2.22 + 1.2 * imp, uBreath: .02 * imp });
  },

  // ── three districts, real places, real screens ──
  places(E, n, q) {
    const P = T.PLACES; let i = P.length - 1; while (P[i].f > n) i--; const { id, f } = P[i], m0 = n - f, len = (P[i + 1]?.f ?? 476) - f, imp = decay(m0, 0, 5);
    const pic = (name, s, x, y, cam, fg = 15) => crt(E, picture(E, 'pic', name, n, { caps: [{ s, x, y, fg }], boil: .10 }), n, q(40), m => cam((m - f) / len), { uGain: 1.35 + .7 * imp, uBreath: .012 * imp, uRefl: .3 });
    if (id === 'elcovka') return pic(id, 'ЕЛЬЦОВКА', 28, 46, u => look(E.asp, lerp(930, 990, u), 544, lerp(1760, 1640, outC(u)), { yaw: lerp(-.06, .02, u), ap: .6 }));
    if (id === 'ob') return pic(id, 'ОБЬГЭС', 28, 46, u => look(E.asp, lerp(1000, 940, u), 540, lerp(1750, 1640, outC(u)), { yaw: lerp(.06, -.02, u), ap: .6 }));
    if (id === 'shluz') return pic(id, 'ШЛЮЗ', 28, 46, u => look(E.asp, lerp(930, 990, u), 548, lerp(1750, 1640, outC(u)), { yaw: lerp(-.06, .02, u), ap: .6 }));
    if (id === 'vet') { const r = rowOf('vet', '2:!', /паяльник/), two = m0 >= T.VET.answer; const buf = screen('vet', '2:!', upto(r + (two ? 1 : 0))); return crt(E, E.gameScreen('g', buf, 'vet' + two), n, q(72), m => read(E.asp, 2, 33, r, (m - f) / len, { ...FOCUS, pitch: .22, ap: 36, push: .08, dy: 8 }), { ...FLAT, uGain: gain(345) }); }
    const r = rowOf('girl', '1:!', /зацеловала/); return crt(E, E.gameScreen('g', screen('girl', '1:!', upto(r)), 'girl'), n, q(72), m => read(E.asp, 2, 51, r, (m - f) / len, { ...FOCUS, fill: .90, push: .05 }), { ...FLAT, uGain: gain(510) });
  },

  // ── s: look at your ugly mug in a puddle ──
  puddle(E, n, q) {
    const P = T.PUDDLE; if (n < P.dive[1]) { const k = n >= P.s ? (n >= P.enter ? 2 : 1) : 0; const tex = picture(E, 'pic', 'alley', n, { boil: .10 }); const g = ss(P.dive[0], P.dive[1], n); return crt(E, tex, n, q(48), m => { const t = Math.pow(prog(P.dive[0] - 26, P.dive[1], m), 2.2); return look(E.asp, lerp(960, 700, t), lerp(548, 790, t), lerp(1780, 300, t) - 60 * m / 100, { yaw: lerp(.02, .05, t), pitch: lerp(.0, .10, t), ap: lerp(.6, 9, t) }); }, { uGain: 1.35, uDim: 1 - .92 * ss(82, 99, n), uRefl: .3 }); }
    const f = ss(P.face - 10, P.face + 26, n), second = n >= P.rank - 8, line = second ? 'Погоняло: Полное ЧМО' : 'Уродская рожа смотрит в лужу.', k = typed(n, second ? [P.rank, 2.2] : [P.line, 1.6], line.length); const tex = E.paint('refl', 1280, 720, `m${Math.round(f * 24)}:${second}:${k}`, (d, W, H) => { const box = (x, y, w, h, c, a) => { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) { const o = (j * W + i) * 4; for (let q2 = 0; q2 < 3; q2++) d[o + q2] = Math.max(d[o + q2], c[q2] * a); } };
      for (let r = 0; r < 15; r++) for (let x = 0; x < 72; x++) { if (hash(x, r, 77) > .46) continue; const b = hash(x, r, 78), col = CGA[b < .52 ? 6 : b < .73 ? 14 : b < .86 ? 7 : b < .93 ? 3 : 4], px0 = x - 36, s0 = 1 - r * .018; box(Math.round(640 + px0 * 18 * s0), Math.round(-8 + r * 26 * s0), Math.round(11 * s0), Math.round(16 * s0), col, (.95 - r * .052) * (Math.abs(px0) < 14 && r > 3 ? .0 : 1)); }
      const lum = Math.pow(f, 1.4); if (lum > 0) big(null, '☺', 0, 0, (x, y) => box(640 - 172 + x * 43, 132 + y * 37, 43, 37, [255, 255, 255], lum), { top: 3, bottom: 13 }); overlayText(d, W, H, line.slice(0, k), 640 - line.length * 16, 556, 4, second ? CGA[11] : CGA[15]); });
    const drops = new Float32Array(64); (E.cues?.pluck ?? []).filter(d => d.f <= n + T.START.puddle && d.f > n + T.START.puddle - 180).slice(-16).forEach((d, i) => drops.set([d.x, d.y, (d.f - T.START.puddle) / FPS, d.a], i * 4));
    return { kind: 'pool', spp: q(56), base: { uZoom: 1, uCalm: .55, uTilt: .12, uGlowK: 1, uDrop: drops, uRef: tex }, at: s => { const m = n + s * SH, u = (m - 100) / 236; return { uT: m / FPS, uZoom: lerp(1.16, .98, outC(u)), uPan: [.03 * wob(m / 80), .02 * wob(m / 90, 3)], uLens: [.014, .25] }; }, post: { u: { uExp: 1.5, uBloomK: .15, uVig: .55, uFade: ss(98, 116, n) } } };
  },

  // ── 37 ranks, one floor each ──
  ranks(E, n, q) {
    const R = T.RANKS, ROWS = 46, c = E._rk ??= new Cells(80, ROWS); c.clear(); const cur = R.ticks.filter(t => n >= t).length - 1, gap = n >= R.gap; const rowFor = i => ROWS - 5 - i; const tier = i => i < 7 ? 6 : i < 15 ? 10 : i < 27 ? 11 : 14;
    if (!gap) { for (const t of E._rt ??= Array.from({ length: 80 * ROWS }, (_, i) => ({ x: i % 80, y: (i / 80) | 0, r: hash(i, 3), b: hash(i, 4) })).filter(t => t.r < .13)) if (t.x < 14 || t.x > 66) c.set(t.x, t.y, t.b > .86 ? '☻' : ' ', 0, t.b < .5 ? 6 : t.b < .75 ? 14 : t.b < .9 ? 7 : 3, .30 + .5 * t.b); for (let i = 0; i <= cur; i++) { const s = RANK_NAMES[i], live = i === cur, age = n - R.ticks[i]; c.center(rowFor(i), s, live ? 15 : tier(i), 0, live ? 2.0 + 2 * decay(age, 0, 3) : .16 + .9 * decay(age, 0, 9)); } }
    const yOf = i => 4.2 + (ROWS - rowFor(i) - .5) * 2.8; const need = i => Math.max(24 + i * .62, [...RANK_NAMES[i]].length * 1.575 * 1.24 / (.8 * E.asp)); const cam = m => { let a = 0, wide = need(0); for (let i = 1; i < 36; i++) { const t = R.ticks[i], gap2 = t - R.ticks[i - 1]; a += soft(m, t + 2, 2.2 + gap2 * .16); wide += (need(i) - need(i - 1)) * soft(m, t - 3, 8 + gap2 * .12); } if (m > R.gap) a += (m - R.gap) * .035; const yw = lerp(-.15, .10, m / 448); return { uRo: [Math.tan(yw) * wide - .4, yOf(a) - lerp(3, 7, a / 36), wide], uCam: rot(yw, lerp(.12, .13, a / 36), lerp(-.03, .02, m / 448)), uTan: .40, uShift: [0, 0], uLens: [.10, wide] }; };
    const k = gap ? 1 - ss(R.gap, R.gap + 3, n) : 1; return { kind: 'world', spp: q(56), base: { ...worldBase(E, c), ...LAMPS([1, 1, 1]), ...bills(E, []), uRain: .035, uSky: .9, uSpill: .40 }, at: s => { const m = n + s * SH; return { uT: m / FPS + 21, ...cam(m) }; }, post: { u: { uExp: 1.35, uBloomK: .16, uVig: .5, uFade: Math.max(k, gap ? .10 : 0) } } };
  },

  // ── the top, and then the whole district: byte by byte ──
  roof(E, n, q) { return aerial(E, n, q); },
  city(E, n, q) { return aerial(E, n + 112, q); },

  boss(E, n, q) {
    const B = T.BOSS; if (n < B.face) { const l = n < B.key ? 'idle' : n < B.enter ? '1:w' : '1:!'; if (n < B.enter) return crt(E, E.gameScreen('g', screen('boss', l), 'b:' + l), n, q(56), prompt(E, 0, B.enter, -.13), { uGain: 2.24 }); const r = rowOf('boss', '1:!', /настоящий ректор/), tex = E.gameScreen('g', screen('boss', l, upto(r)), 'b:in'); return crt(E, tex, n, q(72), m => read(E.asp, 2, 29, r, (m - B.enter) / 98, { ...FOCUS, fill: .82, push: .12 }), { ...FLAT, uGain: DARK_RED + .8 * decay(n, B.enter, 5) }); }
    if (n < B.prompt) { const c = E._boss ??= new Cells(80, 25); c.clear(); const talk = [...T.onsets(T.SPEECH.ask), ...B.say].reduce((a, f) => Math.max(a, n >= f ? Math.max(0, 1 - Math.abs(n - f - 3) / 5) : 0), 0); const x0 = 24, y0 = 3; const up = B.face + 3; big(null, '☻', x0, y0, (x, y, k, gx, gy) => { const o = flick(n, up + 12 * hash(x, y, 8), x + y * 80); const lip = talk > .3 && gy === 9 && gx > 0 && gx < 7; if (o > 0 && !lip) c.set(x, y, ' ', 0, 14, (.95 + .25 * hash(x, y, 9)) * o); }, { sx: 4, sy: 2, top: 3, bottom: 13 }); const eye = n > up + 16 ? 1 : 0; if (eye) for (const gx of [2, 5]) for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) c.set(x0 + gx * 4 + i, y0 + 4 + j, ' ', 0, 12, 1.5); const bolt = [B.face, B.face + 9, B.say[0]].reduce((a, f) => Math.max(a, decay(n, f, 5) * (f === B.face ? 1 : .55)), 0);
      const me = { s: 'me15', x: -.8, z: 44, m: .20, e: 1.5 };
      return { kind: 'world', spp: q(60), base: { ...worldBase(E, c), ...LAMPS([.0, .0, .0]), ...bills(E, [me, ...POSTS, ...TREES]), uRain: .13, uFlash: bolt * .75, uSpill: .30, uSky: .8 }, at: s => { const m = n + s * SH, u = (m - B.face) / 224, j = jolt(m, [B.face, B.say[0], B.say[3]], .14, 6); return { uT: m / FPS + 31, uRo: [j[0], 1.5 + j[1] * .4, lerp(113, 97, outC(u))], uCam: rot(0, 0, 0), uTan: .40, uShift: [0, lerp(.66, .73, u)], uLens: [.03, 60] }; }, post: { u: { uExp: 1.35, uBloomK: .17, uVig: .55 } } }; }
    const l = n < B.k ? '1:!' : '2:k', tex = E.gameScreen('g', screen('boss', l), 'b2:' + l); return crt(E, tex, n, q(60), m => { const u = (m - B.prompt) / 84; return look(E.asp, lerp(150, 60, io(.05, .5, u)), lerp(px(1) + 6, px(22), io(.05, .5, u)), lerp(300, 118, io(.05, .62, u)), { yaw: lerp(.0, -.13, u), pitch: .12, ap: 1.6 }); }, { uGain: 2.18 }, { uFade: n >= B.cut ? 0 : 1 });
  },

  intellect(E, n, q) {
    const tex = picture(E, 'pic', 'hydro', n, { caps: [{ s: 'ВНОВЬ СИЛА ТОРЖЕСТВУЕТ'.slice(0, 22), k: typed(n, [8, 2.0], 22), x: 24, y: 34, fg: 14 }, { s: 'НАД ИНТЕЛЕКТОМ.', k: typed(n, [64, 2.6], 15), x: 24, y: 47, fg: 14 }] });
    return crt(E, tex, n, q(44), m => look(E.asp, lerp(985, 955, m / 168), lerp(530, 545, m / 168), lerp(1700, 1790, outC(m / 200)), { yaw: lerp(-.03, .02, m / 168), ap: .6 }), { uGain: 1.25 }, { uFade: ss(0, 6, n) * (1 - ss(160, 167, n)) });
  },
  // ── present day: the file is still here, the machine no longer runs it ──
  nostart(E, n, q) {
    const N = T.NOSTART, b = blank(), ps = 'C:\\GAMES>', s = 'gopnik.exe', k = typed(n, [N.key, N.per], s.length), err = n >= N.error, on = (n >> 4) & 1; write(b, 4, 9, ps + s.slice(0, n >= N.key ? k : 0), 7); if (err) { write(b, 4, 11, 'Невозможно запустить это приложение на вашем ПК.', 15); write(b, 4, 13, ps, 7); } const cur = err ? [13, 13] : [13 + (n >= N.key ? k : 0), 9]; if (on || (!err && k < s.length)) write(b, cur[0], cur[1], '_', 7);
    return crt(E, E.gameScreen('g', b, `ns:${k}:${err}:${on}:${n >= N.key}`), n, q(64), m => err ? square(E.asp, 254, px(11), lerp(494, 468, (m - N.error) / 172), { pitch: .05, ap: 1 }) : square(E.asp, lerp(126, 132, m / N.error), px(9) + 2, lerp(232, 222, m / N.error), { yaw: -.05, pitch: .10, ap: 1.8 }), { uGain: err ? 2.05 : 2.24 }, { uFade: ss(0, 5, n) });
  },
  // ── «Браузер есть?»: three of them, one of you, and then the lights come on ──
  gag(E, n, q) {
    const G = T.GAG, c = E._gag ??= new Cells(80, 25); c.clear(); const off = n >= G.off; if (!off) for (const t of E._gt ??= tenants(12, .13).filter(t => t.y < 20)) c.set(t.x, t.y, t.g, 0, t.bg, t.br * .7);
    const lamp = off ? 0 : 1; return finale(E, n, q, c, { lamps: [lamp, lamp, lamp], exp: 1.35, fade: ss(0, 6, n) });
  },
  title(E, n, q) {
    const c = E._ttl ??= new Cells(80, 25); c.clear(); for (const t of E._t2 ??= tenants(12, .10)) if (t.y > 22 || t.y < 10) { const k = flick(n, 70 + 160 * hash(t.x, t.y, 2), t.x); if (k > 0) c.set(t.x, t.y, t.g, 0, t.bg, t.br * .55 * k); } big(null, 'ГОПНИК', 11, 12, (x, y, k, gx, gy) => { const o = hash(x, y, 25) < .66 ? (n >= T.TITLE.on + 2.2 * hash(x, y, 21) ? 1 : 0) : flick(n, T.TITLE.on + 1 + 12 * hash(x, y, 21) + (hash(x, y, 22) > .90 ? 34 : 0), x + y * 80); /* most snap on with the chord, a few old tubes struggle */ if (o > 0) c.set(x, y, hash(x, y, 23) > .955 ? '☻' : ' ', 0, 15, (1.0 + .5 * hash(x, y, 24)) * o + 1.3 * decay(n, 1, 9)); }, { top: 3, bottom: 13, step: 10 });
    return finale(E, n + 280, q, c, { lamps: [n < 1 ? 0 : 1, n < 3 ? 0 : 1, 1], exp: 1.35 + .5 * decay(n, 1, 10), fade: 1 - ss(438, 447, n), dance: n });
  },
  stinger(E, n, q) {
    const s = 'Чё смотришь?', k = typed(n, [T.STINGER.on, 3.2], 12), cur = k < 12 || (n >> 4) & 1; const b = write(write(blank(), 30, 12, s.slice(0, n >= T.STINGER.on ? k : 0), 15), 30 + (n >= T.STINGER.on ? k : 0), 12, cur ? '_' : ' ', 15); return crt(E, E.gameScreen('g', b, `st:${n >= T.STINGER.on ? k : 0}:${cur}`), n, q(64), m => square(E.asp, 326, px(12), 190 - 9 * m / 112, { yaw: .02, pitch: .10, ap: 1.8 }), { uGain: 2.24 }, { uFade: n >= T.STINGER.off ? 0 : 1 });
  },
};

// Winamp geometry: 19 bands, 3 windows wide plus a gap, 16 floors high
function spectrum(E, c, f) { const S = E.spec, B = 19; for (let b = 0; b < B; b++) { const v = S ? S.v[Math.min(S.v.length - 1, f)][b] : clamp(.35 + .5 * Math.pow(Math.max(0, 1 - ((f % 28) / 28)), 1.5) * (1 - b / 26) + .25 * hash(b, f >> 2)); const pk = S ? S.p[Math.min(S.p.length - 1, f)][b] : clamp(v + .1); const h = Math.round(v * 16), ph = Math.round(pk * 16); for (let j = 0; j < 16; j++) if (j < h) for (let i = 0; i < 3; i++) c.set(2 + b * 4 + i, 22 - j, ' ', 0, j < 7 ? 10 : j < 11 ? 14 : j < 14 ? 6 : 12, .62 + (j >= 11 && j < 14 ? .9 : .1) + .15 * hash(b * 3 + i, j)); if (ph > 0) for (let i = 0; i < 3; i++) c.set(2 + b * 4 + i, 22 - Math.min(16, ph), ' ', 0, 7, .85); } }

function aerial(E, n, q) {   // n: 0..280 across both cuts
  const H = E.sp.me15.u, S = E.sp.sign.u; const on = n < 1 ? .4 : flick(n, 0, 3) * (1 + 1.2 * decay(n, 4, 8)); const cam = m => { const t = io(62, 214, m), w = ss(170, 290, m), j = jolt(m, [0], .5, 8); return { uRo: [lerp(lerp(-3, 3, m / 90), -96, t) - 5 * w + j[0], lerp(79.2, 262, Math.pow(t, .9)) + j[1], lerp(82 + 5 * outC(m / 60), 372, t) + 16 * w], uCam: rot(lerp(0, -.16, t), lerp(.02, -.43, ss(.05, .8, t)), lerp(0, -.015, t)), uTan: .44, uShift: [0, lerp(.06, .10, t)], uLens: [lerp(.06, 0, t), lerp(83, 400, t)] }; };
  return { kind: 'city', spp: q(56), base: { uSky: 1, uFog: .00085, uPower: lerp(.22, 1, ss(24, 170, n)), uSignOn: on, uCount: 1e9, uRain: .20, uExe: E.exe, uBill: E.bill, uFont: E.font, uSignR: S, uHeroR: H, uHero: [0, 74, -.6, .30], uSignC: [1, .13, .09] }, at: s => { const m = n + s * SH; return { uT: m / FPS + 51, ...cam(m) }; }, post: { u: { uExp: lerp(1.45, 1.9, ss(60, 200, n)), uBloomK: .17, uVig: .5 } } };
}

// One continuous yard shot: f = frames since the start of the joke, `dance` = frames since the title hit.
function finale(E, f, q, c, { lamps, exp, fade, dance = -1 }) {
  const G = T.GAG, D = dance >= 0, bob = p => D ? Math.abs(Math.sin((dance + p) * Math.PI / 28)) * .42 : 0; const hopX = (i, m) => { let x = 19 + i * 3.3, y = 0; const step = (t0, len, dx, h) => { const u = prog(t0, t0 + len, m); x += dx * u; if (u > 0 && u < 1) y = Math.sin(u * Math.PI) * h; }; for (let k = 0; k < 4; k++) step(k * 13 + i * 2, 13, -4.05, .95); for (const t of G.step) step(t + i * 2, 13, -1.95, .8); return [x, y]; };
  const M = [.180, .225, .168], thugs = [0, 1, 2].map(i => { const [x, y] = hopX(i, f); return { s: 'he12', x, y: y + bob(0), z: 42 + (i === 1 ? .3 : 0), m: M[i], e: 1.3 }; }); const shy = .5 * ss(G.netu - 4, G.netu + 4, f) + .9 * ss(G.step[0] + 6, G.step[1] + 10, f), shake = f >= G.netu && f < G.netu + 22 ? Math.sin((f - G.netu) * 1.5) * .10 * (1 - (f - G.netu) / 22) : 0; const me = { s: 'me15', x: -7.2 - shy + shake, y: bob(0), z: 43, m: .19, e: 1.5 };
  const cam = m => { const g = D ? m - 280 : 0, z = D ? lerp(64, 84, outE(g / 44)) - 6 * ss(60, 448, g) : lerp(69, 64, ss(0, 280, m)); return { uRo: [.35 * wob(m / 120), 1.6, z], uCam: rot(0, 0, 0), uTan: .40, uShift: [0, .42], uLens: [.03, z - 42] }; };
  return { kind: 'world', spp: q(70), base: { ...worldBase(E, c), ...LAMPS(lamps), ...bills(E, [me, ...thugs, ...POSTS, ...HEADS(lamps), ...TREES]), uRain: .10, uSpill: .30 }, at: s => { const m = f + s * SH; return { uT: m / FPS + 41, ...cam(m) }; }, post: { u: { uExp: exp, uBloomK: .16, uVig: .55, uFade: fade } } };
}
