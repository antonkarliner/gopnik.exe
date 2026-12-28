// The characters talk the way DOS games did: one PC-speaker beep per syllable.
// Nothing is pronounced. Pitch, length and stress follow how the line would be said out loud,
// and the words themselves are on screen.
import { SR, SPF, TAU, osc, lp, hp, peak, sat, svf, clamp } from './dsp.mjs'; import { SPEECH } from '../film/timeline.js';

// syl: [frames, from, to, stress] in semitones above the speaker's base note, or a number of frames of silence
export function talk(syl, { base = 110, pw = .5, wah = [420, 2100], q = 2.4, sub = 0, grit = 0, trem = 0, rate = 1, box = true, detune = 0 } = {}) {
  const S = syl.map(s => typeof s === 'number' ? s / rate : [s[0] / rate, ...s.slice(1)]), total = S.reduce((a, s) => a + (typeof s === 'number' ? s : s[0]), 0), out = new Float32Array(Math.round((total + 4) * SPF)); let at = 0;
  for (const s of S) { if (typeof s === 'number') { at += s; continue; } const [fr, a, b, st] = s, len = Math.max(1.6, fr - 1.1) / 60, n = Math.round(len * SR), F = t => { const u = clamp(t / len, 0, 1), g = u * u * (3 - 2 * u); return base * Math.pow(2, (a + (b - a) * g) / 12) * (1 + trem * Math.sin(TAU * 6.3 * t) + (len > .2 ? .010 * st * Math.sin(TAU * 5.2 * t) * clamp((t - .12) / .1, 0, 1) : 0)); };
    const x = osc('sq', n, F, { pw }); if (detune) { const y = osc('sq', n, t => F(t) * (1 + detune), { pw, phase: .37 }); for (let i = 0; i < n; i++) x[i] = (x[i] + y[i]) * .6; } if (sub) { const y = osc('sq', n, t => F(t) / 2, { pw: .5 }); for (let i = 0; i < n; i++) x[i] = x[i] * (1 - sub * .4) + y[i] * sub; }
    svf(x, 'lp', t => wah[0] + (wah[1] - wah[0]) * Math.pow(Math.sin(Math.PI * clamp(t / len, .02, .98)), .7) * (.55 + .45 * st), q);
    for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / .003) * Math.min(1, (len - t) / .010) * (.55 + .45 * st), g = grit ? 1 - grit * st * (.5 + .5 * Math.sign(Math.sin(TAU * 31 * t))) : 1; out[Math.round(at * SPF) + i] += x[i] * e * g; } at += fr; }
  sat(out, 1.5); if (box) { hp(out, 230); peak(out, 1150, 1.6, 4); peak(out, 2600, 2, 4); lp(out, 5200); } let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] *= .8 / (m || 1); return out; }

const RECTOR = { base: 110, pw: .42, wah: [380, 1900], q: 2.8, sub: .45, grit: .35, detune: .006 }, HERO = { base: 220, pw: .24, wah: [500, 2500], q: 2 }, THUGS = { base: 98, pw: .5, wah: [300, 1500], q: 2.6, sub: .25, detune: .009 };
const STORM = { base: 98, pw: .4, wah: [420, 2600], q: 2.4, sub: .5, grit: .4, detune: .008 };   // the Rector ten storeys tall
const spoken = (L, o) => talk(L.syl.map(s => typeof s === 'number' ? s : s.slice(1)), o);          // lines whose letters appear in time with the voice
export const LINES = {
  rector1a: () => spoken(SPEECH.rector1a, RECTOR), rector1b: () => spoken(SPEECH.rector1b, RECTOR), ty: () => spoken(SPEECH.ty, HERO), ask: () => spoken(SPEECH.ask, STORM),
  rector2: () => talk([[10, 4, 3, .8], [5, 2, 2, .2], [12, 9, 8, 1], [7, 4, 3, .3], 3, [7, 3, 4, .4], [28, 12, -6, 1]], { ...RECTOR, grit: .55 }),                                                     // Ты отчи́слен, муда́к
  start: k => talk([[7, 0, 0, .9], [7, 0, 0, .5], [14, 4, 4, 1], [14, 7, 7, 1]], { base: [329.63, 164.81, 493.88][k], pw: [.5, .35, .25][k], wah: [700, 3200], q: 1.6 }),                               // Ща на-чнёт-ся: E E G# B
  crowd: () => talk([[9, 5, 4, .8], [7, 2, 2, .3], [11, 7, 6, 1], [6, 2, 1, .3], [14, 9, 3, 1], 9, [6, 3, 3, .3], [11, 9, 8, 1], [6, 4, 4, .3], [13, 11, 9, 1], [9, 4, 0, .5]], { base: 440, pw: .16, wah: [900, 3600], q: 1.8, trem: .018 }),   // Чё так сла́бо бьёшь?! Пина́й сильне́е!
  boss: () => talk([[13, 3, 2, 1], [6, 1, 1, .6], [6, 4, 3, .9], [7, 9, 8, 1], [28, 3, -5, 1]], STORM),                                                                                               // Ну та-да́ сдо́х-ни
  slysh: () => talk([[22, 4, -2, 1]], THUGS), est: () => talk([[10, 0, 1, .9], [5, 0, 0, .2], [8, -1, -1, .3], [22, 4, 10, 1]], THUGS),                                                                // Слышь. | Бра́у-зер е́сть?
  netu: () => talk([[10, 3, 2, .8], [11, -1, -4, .5]], { ...HERO, trem: .02 }), esli: () => talk([[9, 0, 0, .6], [10, 2, 3, .8], [6, 0, 0, .3], [8, 1, 2, .4], [27, 3, 11, 1]], THUGS),                   // Не́ту. | А е́с-ли най-дём?
  stinger: () => talk([[12, 2, 1, .7], [17, 8, 6, 1], [18, -1, -5, .6]], THUGS),                                                                                                                    // Чё смо́т-ришь?
};
