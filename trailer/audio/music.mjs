// The tune. Original, in A minor, built on the three "yard chords" Am – Dm – E.
import { SR, TAU, Bus, NOTE, clamp, room, convolve, pingpong, compress, limit, softclip, lp, hp, peak, shelf, gain, mul, db } from './dsp.mjs';
import * as I from './instruments.mjs';
export const S16 = 5600, BEAT = S16 * 4, BAR = S16 * 16;                    // samples: exactly 7 / 28 / 112 video frames
export const HOOK = [
  [[0, 'E5', 3], [3, 'E5', 3], [6, 'D5', 2], [8, 'C5', 3], [11, 'B4', 3], [14, 'A4', 2]], [[0, 'F5', 3], [3, 'F5', 3], [6, 'E5', 2], [8, 'D5', 3], [11, 'C5', 3], [14, 'D5', 2]],
  [[0, 'E5', 3], [3, 'E5', 3], [6, 'D5', 2], [8, 'B4', 3], [11, 'G#4', 3], [14, 'B4', 2]], [[0, 'C5', 3], [3, 'B4', 3], [6, 'A4', 5], [13, 'A4', 1], [14, 'C5', 2]],
  [[0, 'A5', 3], [3, 'A5', 3], [6, 'G5', 2], [8, 'E5', 3], [11, 'C5', 3], [14, 'E5', 2]], [[0, 'F5', 3], [3, 'A5', 3], [6, 'F5', 2], [8, 'D5', 3], [11, 'E5', 3], [14, 'F5', 2]],
  [[0, 'E5', 3], [3, 'G#5', 3], [6, 'E5', 2], [8, 'D5', 3], [11, 'C5', 3], [14, 'B4', 2]], [[0, 'A4', 7], [8, 'A4', 2], [10, 'C5', 2], [12, 'E5', 4]],
];
export const PROG = ['Am', 'Dm', 'E', 'Am'];
export const ROOT = { Am: 'A1', Dm: 'D2', E: 'E1', F: 'F1', C: 'C2', G: 'G1' };
export const TRI = { Am: ['A3', 'C4', 'E4'], Dm: ['A3', 'D4', 'F4'], E: ['G#3', 'B3', 'E4'], F: ['A3', 'C4', 'F4'], C: ['G3', 'C4', 'E4'], G: ['G3', 'B3', 'D4'] };
export const up = (n, o = 12) => (typeof n === 'string' ? NOTE(n) : n) + o;

export class Song {   // named buses, a kick map for the pump, and one mastering chain
  constructor(sec) { this.n = Math.round(sec * SR); this.b = {}; for (const k of ['kick', 'drum', 'bass', 'lead', 'pad', 'gtr', 'fx', 'dry', 'voice', 'amb', 'hall', 'plate', 'echo']) this.b[k] = new Bus(this.n); this.kicks = []; }
  put(bus, x, at, g = 1, pan = 0, sends = null) { this.b[bus].add(x, at, g, pan); if (sends) for (const k in sends) this.b[k].add(x, at, g * sends[k], pan); }
  kick(at, g = 1, hard = 1) { this.put('kick', I.kick(hard), at, g * .92); this.kicks.push(at); }
  pump(depth = .92, rel = .17) { const g = new Float32Array(this.n).fill(1); for (const k of this.kicks) { const e = Math.min(this.n, k + SR * .5 | 0); for (let i = Math.max(0, k - 60); i < e; i++) { const t = (i - k) / SR, v = t < 0 ? 1 - depth * (1 + t * SR / 60) : 1 - depth * Math.pow(Math.max(0, 1 - t / (rel * 1.9)), 1.6); if (v < g[i]) g[i] = v; } } return g; }
  duck(name, g, amt = 1) { const b = this.b[name]; for (let i = 0; i < this.n; i++) { const k = 1 - amt * (1 - g[i]); b.L[i] *= k; b.R[i] *= k; } }
  master({ target = -14, hall = {}, plate = {}, ceil = -1.2, drive = 1.25, tail = null } = {}) {
    const B = this.b, P = this.pump(); this.duck('bass', P, 1); this.duck('pad', P, .85); this.duck('lead', P, .38); this.duck('gtr', P, .30); this.duck('echo', P, .6);
    const H = convolve(B.hall, room({ t60: 2.6, pre: .028, bright: 5200, low: 220, seed: 3, size: 1.5, ...hall })), R = convolve(B.plate, room({ t60: .75, pre: .008, bright: 8200, low: 320, seed: 8, size: .7, ...plate })), D = pingpong(B.echo, S16 * 3 / SR, .42, 3800); D.each(x => hp(x, 420)); const narrow = (b, w) => { for (let i = 0; i < this.n; i++) { const m = (b.L[i] + b.R[i]) * .5 * 1.12, d = (b.L[i] - b.R[i]) * .5 * w; b.L[i] = m + d; b.R[i] = m - d; } }; narrow(H, .58); narrow(R, .7); narrow(D, .75); // survives a phone's single speaker
    B.bass.each(x => { hp(x, 32); peak(x, 240, .9, -2.5); }); B.pad.each(x => hp(x, 190)); B.lead.each(x => { hp(x, 220); peak(x, 3100, .9, 1.5); }); B.gtr.each(x => hp(x, 95)); B.drum.each(x => hp(x, 130));
    const M = new Bus(this.n); M.mix(B.kick, .86).mix(B.bass, .56).mix(B.drum, .82).mix(B.lead, .86).mix(B.pad, .78).mix(B.gtr, .95).mix(H, .92).mix(R, .85).mix(D, .52).mix(B.fx, .9).mix(B.dry, 1).mix(B.voice, 1).mix(B.amb, 1);
    M.each(x => { hp(x, 30); shelf(x, false, 82, -3.2); peak(x, 2600, .7, 2.0); shelf(x, true, 7500, 3.0); }); compress(M, { th: -13, ratio: 1.9, att: .022, rel: .16, makeup: 1.5 }); return M; }
}
export function finish(M, { gainDb = 0, ceil = -1.2, drive = 1.2 } = {}) { const g = db(gainDb); M.each(x => gain(x, g)); softclip(M, drive); return limit(M, ceil); }

// ── patterns ──
export const hook = (bar, f, tr = 0) => HOOK[bar % 8].forEach(([s, n, l], i, a) => f(s, NOTE(n) + tr, l, i ? NOTE(a[i - 1][1]) + tr : null));
export function clubBar(S, at, ch, { bass = 1, hats = 1, claps = 1, kicks = [0, 4, 8, 12], lift = 0 } = {}) {
  const r = NOTE(ROOT[ch]) + (ROOT[ch] === 'E1' ? 12 : 12); for (const k of kicks) S.kick(at + k * S16); if (claps) for (const k of [4, 12]) S.put('drum', I.clap(), at + k * S16, .78, 0, { plate: .22 });
  if (hats) for (let s = 0; s < 16; s++) { if (s % 4 === 2) S.put('drum', I.hat(1), at + s * S16, .50, .1); else S.put('drum', I.hat(0, s % 3), at + s * S16 + (s % 2 ? 180 : 0), s % 2 ? .16 : .26, s % 2 ? .3 : -.2); }
  if (bass) for (const [s, o, l] of [[2, 0, .95], [3, 0, .8], [6, 0, .95], [7, 12, .7], [10, 0, .95], [11, 0, .8], [14, 0, .9], [15, 12, .7]]) { S.put('bass', I.buzz(r + o, S16 * l / SR, { cut: 2300 + lift * 1800 }), at + s * S16, .62 * bass); S.put('bass', I.bass(r - 12 + o, S16 * l / SR, { cut: 500, sub: 1.1, drive: 1.3 }), at + s * S16, .75 * bass); } }
export function popBar(S, at, ch, { bass = 1, kicks = [0, 4, 8, 12], stabs = 1, hats = 1, fill = 0 } = {}) {
  const r = NOTE(ROOT[ch]) + 12; for (const k of kicks) S.kick(at + k * S16, .95); for (const k of [4, 12]) S.put('drum', I.clap(), at + k * S16, .86, 0, { plate: .30 }); if (hats) for (let s = 0; s < 16; s += 2) S.put('drum', I.hat(s % 4 === 2 ? 1 : 0, 1), at + s * S16, s % 4 === 2 ? .46 : .24, .15);
  for (let s = 0; s < 16; s += 2) S.put('bass', I.bass(r - 12 + (s % 4 === 2 ? 12 : 0), S16 * 1.7 / SR, { cut: 1500, dec: .09, sub: .8 }), at + s * S16, .95 * bass);
  if (stabs) for (const s of [3, 6, 11, 14]) S.put('pad', I.stab(TRI[ch].map(n => up(n)), { len: .10 }), at + s * S16, .55, 0, { plate: .25, echo: .12 }); }
export function yardBar(S, at, ch, { v = 1, beat = 1 } = {}) { // «шестёрка»: the strum every courtyard knows
  const o = i => ((i * 7919) % 5 - 2) * 130; for (const [s, d, m, g] of [[0, 1, 0, 1], [4, 1, 1, .8], [6, 0, 0, .7], [10, 0, 0, .75], [12, 1, 1, .85], [14, 0, 0, .7]]) I.strum(S.b.gtr, at + s * S16 + o(s), ch, { down: !!d, mute: !!m, len: s === 0 ? 1.3 : .6, v: v * g }); if (beat) { S.kick(at, .8); S.kick(at + 8 * S16, .75); S.kick(at + 10 * S16, .45); for (const k of [4, 12]) S.put('drum', I.clap(), at + k * S16, .55, 0, { plate: .35 }); for (let s = 2; s < 16; s += 4) S.put('drum', I.hat(0, 2), at + s * S16, .22, -.2); } }
