// node trailer/check.mjs [--all]
// Can every line be read? Runs the film's real cameras frame by frame without rendering a single pixel and
// measures how long each line is fully in frame, level, sharp, still and large enough. Exit code 1 if a line fails.
import { T, shoot } from './lib/dry.mjs'; import { code, CGAL } from './film/text.js';

const W = 1920, H = 1080, MAX_CPS = 19, MIN_HOLD = 36;             // characters per second; frames on screen after the last letter
const LOW = new Set(['size', 'edge', 'light']), LIMIT = { light: .31, size: 46, tilt: 2.5, taper: 1.10, speed: 9, blur: 1.1, wobble: .22, edge: 24 };   // brightness of the letters, px, degrees, big end / small end, px per frame, source px, degauss, px

// ── where a letter lands on the finished frame ──
const eye = u => { const m = u.uCam, r = u.uRo; return p => { const v = [p[0] - r[0], p[1] - r[1], p[2] - r[2]], q = [0, 3, 6].map(i => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]), d = -q[2], s = u.uShift ?? [0, 0]; return { x: W / 2 + (q[0] / d / u.uTan - s[0]) * H / 2, y: H / 2 - (q[1] / d / u.uTan - s[1]) * H / 2, d }; }; };
const glass = (b, x, y) => { const [w, h] = b.uSrc, R = b.uCurve * w; return [x, -y, -R + Math.sqrt(R * R - (x - w / 2) ** 2 - (h / 2 - y) ** 2)]; };   // the tube is a sphere

// one line of text on a CRT or on the tower block, measured at 1080p
function measure(job, text, at) {
  const A = eye(job.at(0)), B = eye(job.at(1)), base = job.base, N = [...text].length; let P, src;
  if (job.kind === 'crt') { const [cx, cy] = [at.x * 9, at.y * 16]; P = (i, j) => glass(base, cx + i * 9, cy + 16 * j); src = 1; } else { P = (i, j) => [(at.x + i - 40) * 1.575, 4.2 + (at.rows - at.y - j) * 2.8, 0]; src = 0; }
  const l = A(P(0, .5)), r = A(P(N, .5)), lt = A(P(0, 0)), lb = A(P(0, 1)), rt = A(P(N, 0)), rb = A(P(N, 1)), l2 = B(P(0, .5)), r2 = B(P(N, .5)), L = job.at(0).uLens; const hl = lb.y - lt.y, hr = rb.y - rt.y; const coc = p => src ? 2 * L[0] * Math.abs(p.d - L[1]) / L[1] : 0, mid = A(P(N / 2, .5));
  return { size: Math.min(hl, hr), tilt: Math.abs(Math.atan2(r.y - l.y, r.x - l.x)) * 57.3, taper: Math.max(hl, hr) / Math.min(hl, hr), speed: 2 * Math.max(Math.hypot(l2.x - l.x, l2.y - l.y), Math.hypot(r2.x - r.x, r2.y - r.y)), blur: Math.max(coc(l), coc(r), coc(mid)), wobble: base.uGauss ?? 0, edge: Math.min(l.x, W - r.x, lt.y, H - lb.y) };
}
const why = m => Object.keys(LIMIT).filter(k => LOW.has(k) ? (m[k] ?? 9) < LIMIT[k] : m[k] > LIMIT[k]);

// ── what a viewer is meant to read ──
const LINES = [
  ['stela', 'АКАДЕМГОРОДОК'], ['hydro', 'ГОРОД УЧЁНЫХ'], ['minds', 'ЛУЧШИЕ УМЫ СТРАНЫ'], ['ity', 'И ТЫ.'],
  ['rector1', 'Ректор: Ах ты урод, чёртов забивала.'], ['rector1', 'Вали из универа!'], ['ty', 'Ты: А типа чё?'], ['rector2', 'Ректор: Ты отчислен мудак!!!'],
  ['tower', 'Это слышали все'], ['tower', 'Ты решил доказать свою крутизну'], ['tower', '(в твоем понимании - Городу).'],
  ['class', 'тупой корявый мудак.'], ['class', 'гоп он и есть гоп.'], ['class', 'А зовут тебя: Раздолбай'], ['wander', 'Ты встретил: тупой отморозок (уровень 6).'], ['backup', 'Подошли пацаны - Ща начнется!'],
  ['fight', 'Зрители: Чё так слабо бьёшь?! Пинай сильнее!'], ['fight', 'Двойной урон!!! Ты сломал врагу челюсть!'], ['fight', 'тупой отморозок сдох.'],
  ['places', '— Эй, Дoк, а зачем тебе паяльник?'], ['places', 'Дoк: Молчи, животное!'], ['places', 'Громко орёт музыка, рожи такие же лохи как ты.'], ['places', 'Подруга рада тебе и зацеловала до полного здоровья.'],
  ['puddle', 'Уродская рожа смотрит в лужу.'], ['puddle', 'Погоняло: Полное ЧМО'], ['city', 'ВЕСЬ РАЙОН —'], ['city', '88 656 БАЙТ'], ['city', 'GOPNIK.EXE, DOS, 2003 ГОД'],
  ['boss', 'Тут заходит настоящий ректор.'], ['boss', 'Мудак! ты тупой дебил, думал что я идиот?'], ['boss', 'Ну тада сдохни!'], ['intellect', 'ВНОВЬ СИЛА ТОРЖЕСТВУЕТ'], ['intellect', 'НАД ИНТЕЛЕКТОМ.'],
  ['nostart', 'Невозможно запустить это приложение на вашем ПК.'], ['gag', 'Слышь. Браузер есть?'], ['gag', 'Нету.'], ['gag', 'А если найдём?'], ['title', 'DOS-игра 2003 года. Теперь в браузере.'], ['title', 'Бесплатно. Без регистрации и СМС.'], ['stinger', 'Чё смотришь?'],
];
const PUDDLE = k => { const [, second, c] = k.split(':'); return [second === 'true' ? 'Погоняло: Полное ЧМО' : 'Уродская рожа смотрит в лужу.', +c]; };
const shows = (g, at, enc) => { let k = 0; while (k < enc.length && g(at.x + k) === enc[k]) k++; for (let i = k; i < enc.length; i++) { const c = g(at.x + i); if (c !== 32 && !(c === 95 && i === k)) return 0; } return k; };   // typed so far; 0 if the row holds something else
const film = Array.from({ length: T.LENGTH }, (_, n) => shoot(n));
const state = LINES.map(([id, text]) => { // follow one line through its shot and keep its longest unbroken stay on screen
  const enc = [...text].map(code), n = enc.length, shot = film.filter(f => f.s.id === id), l = { id, text, n, first: null, read: 0, hold: 0, seen: 0, bad: {}, worst: {} }; let at = null;
  for (const { seen: { game, cells } } of shot) { if (at) break; const rows = game ? 25 : cells?.rows ?? 0, g = game ? (x, y) => code(game.cells[y * 80 + x].ch) : (x, y) => cells.ch[y * cells.cols + x]; for (let y = 0; y < rows && !at; y++) for (let x = 0; x + n <= 80; x++) if (enc.every((e, i) => g(x + i, y) === e)) { at = { x, y, rows }; break; } }
  let run = null; const runs = [];
  for (const f of shot) { if ((f.job.post?.u?.uFade ?? 1) < .5) continue; const { game, cells, art, paint } = f.seen; let have = 0, m = null;
    if (at && (game || cells)) { have = shows(game ? x => code(game.cells[at.y * 80 + x].ch) : x => cells.ch[at.y * cells.cols + x], at, enc); if (have) { m = measure(f.job, text, at); if (game) m.light = [.2126, .7152, .0722].reduce((a, w, i) => a + w * CGAL[game.cells[at.y * 80 + at.x + have - 1].fg][i], 0) * f.job.base.uGain * (f.job.post?.u?.uExp ?? 1); } }
    if (art) { const c = [...art.key.matchAll(/\|([^|]*?):(\d+):\d+:\d/g)].find(x => x[1] === text); if (c) have = Math.min(n, +c[2]); }
    if (paint) { const [t, k] = PUDDLE(paint.key); if (t === text) have = k; }
    const lab = f.labels.filter(x => x.a > .4 && (x.full === text || (x.s.trim().length > 1 && text.includes(x.s.trim())))); if (lab.length) { have = Math.min(n, lab.reduce((a, x) => a + [...x.s.trim()].length, lab.length - 1)); m = { size: 16 * Math.min(...lab.map(x => x.k)), tilt: 0, taper: 1, speed: 0, blur: 0, wobble: 0, edge: 99 }; }
    if (!have) continue; const bad = m ? why(m) : [], abs = f.s.f + f.s.n; if (!run || abs - run.last > 6) runs.push(run = { first: abs, last: abs, read: 0, hold: 0, seen: 0, bad: {}, worst: {} }); run.last = abs; run.seen++; for (const k of bad) run.bad[k] = (run.bad[k] ?? 0) + 1; if (m) for (const k in LIMIT) if (m[k] !== undefined) run.worst[k] = LOW.has(k) ? Math.min(run.worst[k] ?? 1e9, m[k]) : Math.max(run.worst[k] ?? 0, m[k]); if (!bad.length) { run.read++; if (have === n) run.hold++; } }
  return Object.assign(l, runs.sort((a, b) => b.read - a.read || b.seen - a.seen)[0]); });

let fails = 0; const clock = f => `${Math.floor(f / 3600)}:${(f / 60 % 60).toFixed(1).padStart(4, '0')}`;
console.log('  start  shot       readable  chars/s  after last letter   line');
for (const l of state) { if (l.first === null) { if (process.argv.includes('--all')) console.log('      –  ' + l.id.padEnd(10), 'not in this cut'.padEnd(38), l.text); continue; } const cps = l.n / (l.read / 60), ok = cps <= MAX_CPS && (l.hold >= MIN_HOLD || (cps < 8 && l.hold >= 24)); if (!ok) fails++; const reasons = Object.entries(l.bad).filter(([, v]) => v > l.seen * .12).map(([k]) => ({ light: `dark (${l.worst.light?.toFixed(2)})`, size: `small (${l.worst.size.toFixed(0)} px)`, tilt: `tilted ${l.worst.tilt.toFixed(0)}°`, taper: `at an angle (${l.worst.taper.toFixed(2)}×)`, speed: `moving ${l.worst.speed.toFixed(0)} px/frame`, blur: 'out of focus', wobble: 'wobbling', edge: 'cut off by the frame' })[k]).join(', '); console.log(clock(l.first).padStart(7), '', l.id.padEnd(10), `${(l.read / 60).toFixed(2)} s`.padStart(7), (l.read ? cps.toFixed(0) : '∞').padStart(8), `${(l.hold / 60).toFixed(2)} s`.padStart(14), ok ? '  ok ' : '  ✗  ', l.text, reasons && !ok ? `— ${reasons}` : ''); }
console.log(fails ? `${fails} of ${state.filter(l => l.first !== null).length} lines cannot be read comfortably` : `all ${state.filter(l => l.first !== null).length} lines can be read (up to ${MAX_CPS} characters per second, at least ${MIN_HOLD / 60} s after the last letter)`); console.log(`length ${T.LENGTH} frames = ${(T.LENGTH / 60).toFixed(1)} s`); process.exitCode = fails ? 1 : 0;
