// The one clock. Picture and sound both read this file, so every cut sits on the grid.
export const FPS = 60, BEAT = 28, BAR = 112, S16 = 7;            // 128.57 BPM, a 16th note = 7 frames
export const BPM = 60 * FPS / BEAT;
const at = b => Math.round(b * BAR);

// id, start (bars), what happens
export const CUTS = [
  ['stela', 0],        // newsreel: АКАДЕМГОРОДОК
  ['hydro', 2],        // ГОРОД УЧЁНЫХ
  ['minds', 3],        // ЛУЧШИЕ УМЫ СТРАНЫ
  ['ity', 4],          // И ТЫ.
  ['rector1', 5],      // «Ах ты урод, чёртов забивала. Вали из универа!»
  ['ty', 7],           // «А типа чё?»
  ['rector2', 8.25],   // «Ты отчислен мудак!!!»
  ['tower', 9.5],      // «Это слышали все» → the tower block wakes up
  ['class', 14],       // real gameplay: choose who you are
  ['wander', 17],      // w
  ['backup', 18.5],    // v: «Подошли пацаны - Ща начнется!»
  ['yard', 19.5],      // DROP
  ['fight', 21.5],     // k k k … k
  ['places', 25.75],   // three districts
  ['puddle', 30],      // s: the mirror
  ['ranks', 33],       // 37 ranks: 4 + 8 + 16 + 8 + 1
  ['roof', 37],        // the 37th
  ['city', 38],        // 88 656 bytes
  ['boss', 39.5],
  ['intellect', 43.5], // «Вновь сила торжествует над интелектом.»
  ['nostart', 45],     // present day: the old EXE no longer starts
  ['gag', 47],         // «Слышь. Браузер есть?» «Нету.» «А если найдём?»
  ['title', 49.5],     // DOS-игра 2003 года. Теперь в браузере.
  ['stinger', 53.5],   // Чё смотришь?
  ['end', 54.5],
].map(([id, bar]) => ({ id, bar, f: at(bar) }));
export const START = Object.fromEntries(CUTS.map(c => [c.id, c.f]));
export const LENGTH = START.end;
export const shotAt = n => { let i = CUTS.length - 2; while (i > 0 && CUTS[i].f > n) i--; return { ...CUTS[i], n: n - CUTS[i].f, len: CUTS[i + 1].f - CUTS[i].f }; };

// ── cues inside shots (frames from the start of the shot) ──
export const TYPE = {                                             // [frame of first letter, frames per letter]
  stela: [112, 3.5], hydro: [7, 3.5], minds: [7, 3.5], ity: [28, 14],
};
// Spoken lines: [letters, frames, pitch from, pitch to (semitones), stress]; a bare number is a pause.
// Picture and sound read the same table: letters appear while their syllable sounds, so they cannot drift apart.
export const SPEECH = {
  rector1a: { at: 12, syl: [['Ах ', 9, 3, 0, .8], ['ты ', 5, 0, 0, .2], ['у', 5, 2, 2, .2], ['род, ', 14, 7, 3, 1], 3, ['чёр', 11, 5, 8, 1], ['тов ', 6, 3, 2, .3], ['за', 5, 2, 2, .2], ['би', 5, 3, 3, .2], ['ва', 13, 8, 1, 1], ['ла.', 8, -2, -4, .4]] },
  rector1b: { at: 143, syl: [['Ва', 5, 2, 3, .3], ['ли ', 10, 9, 7, 1], ['из ', 4, 4, 4, .3], ['у', 4, 3, 3, .2], ['ни', 4, 4, 4, .2], ['ве', 11, 10, 2, 1], ['ра!', 8, -1, -5, .5]] },
  ty: { at: 35, syl: [['А ', 13, 2, -2, .7], 1, ['ти', 7, 0, 1, .6], ['па ', 6, -2, -3, .3], 8, ['чё?', 21, -3, 7, 1]] },
  ask: { at: 133, syl: [['Му', 6, 5, 5, .5], ['дак! ', 11, 9, 5, 1], ['ты ', 5, 2, 2, .3], ['ту', 5, 2, 2, .3], ['пой ', 8, 6, 5, .9], ['де', 4, 2, 2, .2], ['бил, ', 11, 7, 3, 1], 3, ['ду', 8, 6, 5, .8], ['мал ', 5, 2, 2, .3], ['что ', 4, 1, 1, .2], ['я ', 6, 3, 3, .5], ['и', 4, 4, 4, .3], ['ди', 4, 4, 5, .3], ['от?', 13, 6, 12, 1]] },
};
export const onsets = L => { let t = L.at; const o = []; for (const s of L.syl) { if (typeof s === 'number') { t += s; continue; } o.push(t); t += s[1]; } return o; };
export const said = (L, n) => { let t = L.at, k = 0; for (const s of L.syl) { if (typeof s === 'number') { t += s; continue; } if (n >= t) k += Math.min(s[0].length, Math.ceil((n - t + 1) / (s[1] * .7) * s[0].length)); t += s[1]; } return k; };   // letters on screen
export const RECTOR1 = { turn: 140 };                               // cut from «Ах ты урод…» to «Вали из универа!»
export const RECTOR2 = { hit: 28 };
export const TOWER = { text: 4, wake: 50, pull: [42, 202], off: 210, vow: 224, big: 336, vow2: 392, dark: 499 };
export const CLASS = { picks: [0, 56, 140], enter: 224 };
export const WANDER = { key: 12, enter: 28, accent: 112 };
export const BACKUP = { key: 4, enter: 14 };
export const YARD = { kicks: [0, 1, 2, 3, 4, 5, 6, 7].map(b => b * BEAT), close: 112 };
export const FIGHT = { k: [0, 28, 56, 210, 364, 378, 392, 406], crowd: 70, silence: 84 };
export const PLACES = [['elcovka', 0], ['vet', 42], ['ob', 224], ['girl', 266], ['shluz', 434]].map(([id, f]) => ({ id, f }));
export const VET = { answer: 112 };                                 // «Молчи, животное!», frames after the vet appears
export const PUDDLE = { s: 14, enter: 28, dive: [40, 100], face: 112, line: 132, rank: 252 };
export const RANKS = { ticks: [...Array(4).keys()].map(i => i * 28).concat([...Array(8).keys()].map(i => 112 + i * 14), [...Array(16).keys()].map(i => 224 + i * 7), [...Array(8).keys()].map(i => 336 + i * 7)), gap: 392 };
export const CITY = { lines: [14, 35, 60], ring: 112 };
export const BOSS = { key: 6, enter: 14, face: 112, say: [266, 279, 285, 291, 298], prompt: 336, k: 378, cut: 420 };
export const NOSTART = { key: 10, per: 3, enter: 44, error: 52 };
export const GAG = { land: [13, 26, 39, 52], slysh: 56, est: 82, netu: 144, esli: 182, step: [224, 238], off: 252 };
export const TITLE = { on: 0, tag: 56, url: 112, free: 168, credit: 196 };
export const STINGER = { on: 14, off: 92 };
