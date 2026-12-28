// Printed matter in the world of the trailer: the box is the tower block, the disc is the puddle.
// Same engine, same font, same 16 colours. Everything that can be written in windows is written in windows.
import { Engine } from '../film/engine.js'; import { program } from '../film/gl.js'; import { WORLD_FS } from '../film/world.glsl.js';
import { POOL_FS } from '../film/pool.glsl.js'; import { RANKS } from '../../src/states/ranks.js'; import { CGA, bit, code, overlayText } from '../film/text.js'; import { qr, code128 } from './codes.js'; import { Cells, big, rot, hash, lerp, clamp, bills, worldBase, loadAssets, screen } from '../film/kit.js';
const CW = 1.575, CH = 2.8, BY0 = 4.2;                              // one window with its share of wall, metres; height of the ground floor
const swap = (src, pairs) => pairs.reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error('shader changed, not found: ' + a); return s.split(a).join(b); }, src);

// A block of `cols` windows per floor. A lit window that shows a letter has no sash (0xFF is a plain lit pane): DOS inverse video.
// Beyond `side` metres from the middle the wall is blind: those are the end walls, which become the spines of the box.
function block(E, cols, side = 1e4) { E.world = program(E.gl, swap(WORLD_FS, [['BX=63.', `BX=${(cols * CW / 2).toFixed(4)}, SIDE=${side.toFixed(3)}`], ['bool grid = p.y>BY0 && p.y<top;', 'bool grid = p.y>BY0 && p.y<top && abs(p.x)<SIDE;'], ['if(grid) alb*=mix(.42,1.,seam);', 'if(grid) alb*=mix(.42,1.,seam); else if(p.y>BY0) alb*=mix(.45,1.,smoothstep(0.,.06+foot,e.y-.012)); alb*=mix(.25,1.,smoothstep(.05,.22+foot,abs(abs(p.x)-SIDE)));'], ['f.x/80.', `f.x/${cols}.`], ['em=bcol*br*cur*mix(.25,1.,min(sash,cross))', 'em=bcol*br*(ch>32?.92:cur*mix(.25,1.,min(sash,cross)))']]), 'world'); }
// Straight-on camera: x = centre, y0..y1 = heights in metres at the bottom and top edge of the sheet, seen from height `eye` and `dist` metres away.
const facing = (E, x, y0, y1, eye, dist, o = {}) => { const h2 = (y1 - y0) / 2; return { uRo: [x, eye, dist], uCam: rot(0, 0, 0), uTan: h2 / dist, uShift: [0, ((y0 + y1) / 2 - eye) / h2], uLens: [o.ap ?? .02, dist] }; };
const URL_ = 'https://github.com/antonkarliner/gopnik.exe';                 // where the QR code leads
// Flat pictures inside the light, so they glow with everything else: rect() fills, shot() is a piece of a real game screen.
const rect = (img, W, x, y, w, h, [r, g, b]) => { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const o = (j * W + i) * 4; img[o] = r; img[o + 1] = g; img[o + 2] = b; img[o + 3] = 255; } };
function shot(E, img, W, x, y, scale, buf, c0, r0, cols, rows) { E.game.draw(buf); const g = E.gameCanvas.getContext('2d').getImageData(0, 0, 720, 400).data, w = Math.round(cols * 9 * scale), h = Math.round(rows * 16 * scale); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = c0 * 9 + Math.floor(i / scale), Y = r0 * 16 + Math.floor(j / scale), s = (Y * 720 + X) * 4, o = ((Math.round(y) + j) * W + Math.round(x) + i) * 4; const in_ = X < 720 && Y < 400, blue = in_ && g[s + 2] === 170 && !g[s] && !g[s + 1]; for (let q = 0; q < 3; q++) img[o + q] = Math.max([13, 15, 21][q], blue ? [74, 84, 235][q] : in_ ? g[s + q] : 0); img[o + 3] = 255; } }
const bar = (c, y, fg, bg, br, x0, items) => { for (let x = 0; x < c.cols; x++) c.set(x, y, 0xFF, fg, bg, br); for (const [x, s] of items) [...s].forEach((ch, i) => c.set(x0 + x + i, y, ch === ' ' ? 0xFF : ch, fg, bg, br)); };
const people = (c, seed, p, free) => { for (let y = 0; y < c.rows; y++) for (let x = 0; x < c.cols; x++) { if (hash(x, y, seed) > p || !free(x, y)) continue; const b = hash(y * 131 + x, seed + 11), d = hash(x * 97 + y, seed + 29); c.set(x, y, d < .15 ? '☻' : d < .20 ? '♣' : d < .25 ? '♠' : d < .28 ? '☼' : d < .31 ? '♥' : d < .33 ? '♫' : ' ', 0, b < .58 ? 6 : b < .80 ? 14 : b < .92 ? 7 : b < .97 ? 3 : b < .985 ? 2 : 4, .30 + .62 * hash(x + 500, y * 77, seed + 3)); } };
// Signs made of bulbs, hung on the wall in front of the windows. One bulb = one pixel of the VGA font.
function sign(E, name, w, h, draw) { const d = new Uint8Array(w * h * 4), gl = E.gl, y0 = E._signY ??= 256; draw((x, y, rgb) => { if (x >= 0 && y >= 0 && x < w && y < h) { const o = (y * w + x) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255; } }, d); gl.bindTexture(gl.TEXTURE_2D, E.bill.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); E.sp[name] = { u: [0, y0, w, h] }; E._signY = y0 + h; }
// «1 В 1»: one to one, and the answer to every "100 games in 1" disc from the market
const burst = E => sign(E, 'burst', 116, 116, dot => { for (let y = 0; y < 116; y++) for (let x = 0; x < 116; x++) { const dx = x - 57.5, dy = y - 57.5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) / (2 * Math.PI) + .5, R = 57 * (.80 + .20 * Math.abs(((a * 16 + .5) % 1) * 2 - 1)); if (r < R) dot(x, y, r > R - 4.2 ? CGA[12] : [7, 6, 8]); } big(null, '1 В 1', 18, 41, (x, y) => dot(x, y, CGA[14]), { sx: 2, sy: 3, top: 3, bottom: 13 }); });
const lampLights = L => { const p = new Float32Array(24), c = new Float32Array(18); L.forEach(([x, y, z, halo, k], i) => { p.set([x, y, z, halo], i * 4); c.set([190 * k, 108 * k, 38 * k], i * 3); }); return { uNL: L.length, uLp: p, uLc: c }; };

// Asphalt seen from close up: chips of stone in bitumen. x = height, y = tone of the chip, zw = slope.
const ASPHALT = `vec4 chips(vec2 p){ vec2 i=floor(p), f=fract(p), v=vec2(0); float b=9., id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=g+h22(i+g)-f; float rad=.42+.42*h21(i+g+7.), a=6.28*h21(i+g+5.), e; vec2 s=mat2(cos(a),sin(a),-sin(a),cos(a))*r*vec2(1.,1.35); e=dot(s,s)/(rad*rad); if(e<b){ b=e; id=h21(i+g+3.); v=r/(rad*rad); } } float k=smoothstep(1.,.72,b); return vec4((1.-min(b,1.))*k,id*k,v*k); }
vec4 asphalt(vec2 q,float s){ vec4 a=chips(q*s), b=chips(q*s*2.3+4.7), c=chips(q*s*5.1+9.1); float n=vn(q*s*14.)-.5, w=step(.02,a.x), w2=step(.02,b.x); return vec4(a.x*.6+(1.-w)*(b.x*.3+(1.-w2)*c.x*.15), mix(mix(.10+.25*c.y,.12+.55*b.y,w2),.25+.75*a.y,w)+.16*n, a.zw*.8+(1.-w)*b.zw*.55+(1.-w)*(1.-w2)*c.zw*.35+n*.5); }
`;
// Captions lie inside the light, like in the film. x: left edge, or cx: centre; k = units per font pixel.
const captions = (L, U) => (img, W, H) => { for (const l of L) { const k = Math.round(l.k * U), n = [...l.s].length * 8 * k, x = Math.round(l.x != null ? (l.x < 0 ? W + l.x * U - n : l.x * U) : (l.cx ?? W / U / 2) * U - n / 2), y = Math.round(l.y * U), a = l.a ?? 1; if (l.shade !== 0) for (const [dx, dy] of [[1, 1], [2, 1], [-1, 0], [0, -1], [1, 0], [0, 1]]) overlayText(img, W, H, l.s, x + dx * k, y + dy * k, k, [0, 0, 0], Math.round(a * 158)); overlayText(img, W, H, l.s, x, y, k, l.c, Math.round(a * 255)); } };
const WHITE = [255, 255, 255], GREY = [170, 170, 170], RED = [255, 85, 85], YEL = [255, 255, 85], CYAN = [85, 255, 255];
const street = L => L.map(([x, y, z]) => [{ s: 'lamp', x: x - 1.0, z: z - .1, m: y * .0104, a: 2 }, { s: 'head', x, y: y - .15, z: z + .02, m: .13, e: 14 }]).flat();
const night = (E, c, q, { L, B, at, exp = 1.35, rain = .10, sky = 1.4, spp = 110, wall = 1, pud = .455 }) => ({ kind: 'world', spp: q(spp), base: { ...worldBase(E, c), ...lampLights(L), ...bills(E, B), uRain: rain, uSpill: .30, uSky: sky, uWall: wall, uPud: pud }, at: () => ({ uT: 41, ...at }), post: { u: { uExp: exp, uBloomK: .16, uVig: .35, uGrain: .025 } } });
const imprint = [{ s: 'Оригинал: V.P.U., 2003', x: 44, y: 1202, k: 1, c: GREY }, { s: URL_.slice(8), x: -44, y: 1202, k: 1, c: GREY }];
const DESIGNS = {
  // ── the front of the box is the front of the house: 64 x 33 windows ──
  front(E, q) {
    const X = 2, Y = 3, c = new Cells(68, 36), star = (x, y) => Math.hypot((x - 16.5) * CW, (y - 26.3) * CH) < 16; block(E, 68); burst(E);
    people(c, 12, .22, (x, y) => { const r = y - Y; return !(r > 3 && r < 17) && ![1, 27, 28, 31].includes(r) && !star(x, y); });
    bar(c, Y + 1, 0, 7, 1.5, X, [[2, 'PC NoCD-ROM'], [48, 'V.P.U., 2003']]);
    big(null, 'ГОПНИК', X + 3, Y + 5, (x, y) => c.set(x, y, hash(x, y, 23) > .955 ? '☻' : ' ', 0, 15, 1.0 + .5 * hash(x, y, 24)), { top: 3, bottom: 13, step: 10 });
    c.put(X + 13, Y + 16, 'DOS-игра 2003 года. Теперь в браузере.', 11, 0, 1.6); c.put(X + 45, Y + 28, 'Слышь.', 12, 0, 1.9);
    bar(c, Y + 31, 15, 4, 1.35, X, [[19, 'ПОЛНОСТЬЮ НА РУССКОМ ЯЗЫКЕ']]);
    const S = 100.8 * 126 / 120, y0 = -4 - S * 3 / 126, z = 9, m = .50, L = [[-38, 9, 15, .0010, 1.0], [34, 9, 17, .0010, 1.1]], post = L.map(([x, y, pz]) => [{ s: 'lamp', x: x - 1.0, z: pz - .1, m: .1, a: 2 }, { s: 'head', x, y: y - .1, z: pz + .02, m: .13, e: 14 }]).flat();
    return { kind: 'world', spp: q(96), base: { ...worldBase(E, c), ...lampLights(L), ...bills(E, [...post, { s: 'burst', x: -27.6, y: 31.4 - 13.3, z: .6, m: 26.6 / 116, e: 1.5 }, { s: 'me15', x: -9, z, m, e: 1.5 }, { s: 'he12', x: 15.5, z, m: m * .92, e: 1.3 }, { s: 'he12', x: 21.4, z: z + .5, m: m * 1.18, e: 1.3 }, { s: 'he12', x: 27.2, z, m: m * .86, e: 1.3 }]), uRain: 0, uFog: 0, uSky: 3.0, uSpill: .34 }, at: () => ({ uT: 40, ...facing(E, 0, y0, y0 + S, 30, 150) }), post: { u: { uExp: 1.35, uBloomK: .14, uVig: .30, uGrain: .02 } } };
  },

  // ── the back of the box is the same house seen from the yard; the spines are its end walls ──
  back(E, q, k) {
    const X = 6, Y = 3, c = new Cells(86, 36), M = 74 * CW / 138, W2 = 157 * M / 2, y0 = -3.25 - 3 * M, y1 = y0 + 124 * M, side = 37 * CW, z = 9, m = .50; block(E, 86, side);
    const ads = [[2, 7, 'ЗАХВАТЫВАЮЩИЙ СЮЖЕТ', 'class', 'intro1', 4, 2], [38, 7, 'ДИНАМИЧНЫЕ БОИ', 'fight', '10:!', 2, 12], [2, 16, 'МОДЕЛЬ ПОВРЕЖДЕНИЙ', 'vet', '1:!', 2, 4], [38, 16, 'РЕАЛИСТИЧНАЯ ВОДА', 'mirror', '1:!', 2, 5]];
    people(c, 31, .15, (x, y) => { const r = y - Y, u = x - X; return ![1, 31].includes(r) && !(r > 2 && r < 6 && u < 46) && !(r > 5 && r < 24) && !(r > 24 && r < 31 && u < 32) && !(r > 23 && r < 31 && u > 39); });
    bar(c, Y + 1, 0, 7, 1.5, X, [[2, 'ВИД СО ДВОРА'], [37, URL_.slice(8)]]); bar(c, Y + 31, 15, 4, 1.35, X, [[20, 'БЕСПЛАТНО. БЕЗ РЕГИСТРАЦИИ И СМС.']]);
    const say = (x, y, t, fg, br = 1.7) => c.put(X + x, Y + y, t, fg, 0, br); say(2, 3, 'Тебя отчислили. Это слышали все.', 15); say(2, 4, 'Ты решил доказать свою крутизну всему миру', 15); say(2, 5, '(в твоем понимании - Городу).', 7, 1.9);
    for (const [x, y, t] of ads) say(x + Math.round((34 - t.length) / 2), y + 7, t, 14);
    say(2, 25, 'СИСТЕМНЫЕ ТРЕБОВАНИЯ', 14); say(2, 26, 'Процессор:  любой', 7, 1.9); say(2, 27, 'Видеокарта: любая, там буквы', 7, 1.9); say(2, 28, 'Браузер:', 7, 1.9); say(14, 28, '- Слышь. Есть?', 12, 1.9); say(14, 29, '- Нету.', 15); say(14, 30, '- А если найдём?', 12, 1.9);
    sign(E, 'spine', 8, 6 * 13, dot => [...'ГОПНИК'].forEach((ch, i) => big(null, ch, 0, i * 13, (x, y) => dot(x, y, CGA[12]), { top: 3, bottom: 13 })));
    const L = [[34, 9, 15, .0010, 1.0], [-38, 9, 17, .0010, 1.1]], post = L.map(([x, y, pz]) => [{ s: 'lamp', x: x - 1.0, z: pz - .1, m: .1, a: 2 }, { s: 'head', x, y: y - .1, z: pz + .02, m: .13, e: 14 }]).flat(), mid = side + 3.25 * M;
    const signs = [-mid, mid].map(x => [{ s: 'spine', x, y: 46, z: .3, m: .56, e: 1.6 }, { s: 'he12', x, y: 9, z: .3, m: .36, e: 1.4 }]).flat();
    return { kind: 'world', spp: q(96), base: { ...worldBase(E, c), ...lampLights(L), ...bills(E, [...post, ...signs, { s: 'me15', x: -9.5, z, m, e: 1.5 }, { s: 'he12', x: -24.5, z, m: m * .86, e: 1.3 }, { s: 'he12', x: -30.3, z: z + .5, m: m * 1.18, e: 1.3 }, { s: 'he12', x: -36.2, z, m: m * .92, e: 1.3 }]), uRain: 0, uFog: 0, uSky: 3.0, uSpill: .34 }, at: () => ({ uT: 40, ...facing(E, 0, y0, y1, 30, 150) }), post: { u: { uExp: 1.35, uBloomK: .13, uVig: .15, uGrain: .02 } },
      glow: { k: 1.35, draw: (img, W, H) => { const P = H / (y1 - y0), px = col => W / 2 + (X + col - 43) * CW * P, py = row => (y1 - BY0 - (36 - Y - row) * CH) * P, box = (x, y, w, h, b) => { rect(img, W, x - b, y - b, w + 2 * b, h + 2 * b, [46, 48, 54]); rect(img, W, x - b * .4, y - b * .4, w + b * .8, h + b * .8, [6, 6, 8]); };
        for (const [x, y, , take, label, c0, r0] of ads) { const w = 55 * 9 * .75 * k, h = 11 * 16 * .75 * k, x0 = px(x + (x < 9 ? 16.6 : 17.4)) - w / 2, y0 = py(y + 3.5) - h / 2, b = 4.5 * k; box(x0 - b, y0 - b * .6, w + 2 * b, h + b * 1.2, 2.5 * k); rect(img, W, x0 - b, y0 - b * .6, w + 2 * b, h + b * 1.2, [13, 15, 21]); shot(E, img, W, x0, y0, .75 * k, screen(take, label), c0, r0, 55, 11); }
        const PAPER = [176, 170, 156], INK_ = [14, 13, 13], Q = qr(URL_), n = Q.length + 6, u = 3 * k, qx = Math.round(px(71.6) - n * u), qy = Math.round(py(24.75)); rect(img, W, qx, qy, n * u, n * u, PAPER); Q.forEach((r, j) => r.forEach((d, i) => d && rect(img, W, qx + (i + 3) * u, qy + (j + 3) * u, u, u, INK_)));
        const B = code128('GOPNIK.EXE'), bu = 1.25 * k, bw = (B.length + 22) * bu, bx = Math.round(qx - 14 * k - bw), by = Math.round(qy + 26 * k), bh = 91 * k; rect(img, W, bx, by, bw, bh, PAPER); [...B].forEach((d, i) => d === '1' && rect(img, W, bx + (i + 11) * bu, by + 8 * k, bu, 56 * k, INK_)); const t = '88 656 2003'; overlayText(img, W, H, t, Math.round(bx + bw / 2 - t.length * 4 * k), by + Math.round(68 * k), Math.max(1, Math.round(k)), INK_); } } };
  },

  // ── the disc is the puddle: «s - посмотреть в лужу на свою уродскую рожу». The hole is the nose ──
  disc(E, q, k) {
    const R = 1.3; E.pool = program(E.gl, swap(POOL_FS, [['uniform sampler2D uRef;', 'uniform sampler2D uRef, uPaint;'], ['float shore(vec2 p){', ASPHALT + 'float shore(vec2 p){'], ['float d=length(p*vec2(.56,.92)+vec2(-.02,.05))-1.06; d=min(d,length((p-vec2(.0,-.56))*vec2(.66,1.7))-.98); d=min(d,length(p-vec2(1.62,-.62))-.60); d=min(d,length(p-vec2(-1.55,.52))-.52); return d+.30*(fbm(p*1.35+3.)-.5)+.045*(vn(p*8.)-.5);', 'return length(p)-1.075+.13*(fbm(p*2.1+3.)-.5)+.03*(vn(p*8.)-.5);'],
      ['float grain=vn(q*46.)*.5+vn(q*97.)*.3+vn(q*21.)*.2; float stone=smoothstep(.60,.75,vn(q*23.+4.));', 'vec4 as=asphalt(q,15.); float grain=as.y, stone=as.y;'], ['vec3 n=normalize(vec3(-hx*3.2,-hy*3.2,1.));', 'vec3 n=normalize(vec3(as.zw*.16*smoothstep(-.02,.03,d),1.));'], ['vec3(.105,.10,.095)', 'vec3(.17,.162,.15)'],
      ['vec2(r.x/3.555+.5,.5-r.y/2.0)', 'vec2(r.x/2.6+.5,.5-r.y/2.6)'], ['rf=a*2.3+', 'rf=a*1.7+'], ['float lamp=exp(-length(q-vec2(2.3,1.6))*.62);', 'float lamp=.26+.62*exp(-length(q-vec2(1.15,1.05))*.85);'], ['vec3 warm=vec3(1.,.60,.24); col=A*(warm', 'float pm=texture(uPaint,vec2(q.x/2.6+.5,.5-q.y/2.6)).r*smoothstep(.02,.14,as.y+.25*vn(q*9.)); A=mix(A,vec3(1.05,1.02,.94)*(.62+.45*grain),pm*.96); vec3 warm=vec3(1.,.60,.24); col=A*(warm'], ['col*=1.-.25*dot(px,px)*.35;', '']]), 'pool');
    // the house in the water; its lit windows are the face, four by two for every pixel of the glyph
    const N = 1304, wx = 22, wy = 38, tex = E.paint('refl', N, N, 'disc', d => { const pane = (cx, cy, c, a) => { const X = cx * wx + 3, Y = cy * wy + 6; for (let j = Y; j < Math.min(N, Y + 26); j++) for (let i = X; i < Math.min(N, X + 16); i++) { const o = (j * N + i) * 4, sash = Math.abs(i - X - 7.5) < 1 ? .3 : 1; for (let t = 0; t < 3; t++) d[o + t] = c[t] * a * sash; } }; const face = new Set(), hole = (x, y) => x > 11 && x < 48 && y > 7 && y < 31;
      big(null, '☺', 14, 9, (x, y) => face.add(y * 99 + x), { sx: 4, sy: 2, top: 3, bottom: 13 }); for (let y = 0; y < 35; y++) for (let x = 0; x < 60; x++) { if (face.has(y * 99 + x)) pane(x, y, [255, 255, 255], .86 + .14 * hash(x, y, 24)); else if (!hole(x, y) && hash(x, y, 77) < .30) { const b = hash(y * 71 + x, 78); pane(x, y, CGA[b < .56 ? 6 : b < .78 ? 14 : b < .91 ? 7 : b < .96 ? 3 : 4], .62 + .38 * hash(x, y, 79)); } } });
    const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; const p = S * .385 / 120, ring = (text, r, up) => { const n = [...text].length; [...text].forEach((ch, i) => { const a = (i - (n - 1) / 2) * 8 * p / r, b = code(ch); g.save(); g.translate(S / 2, S / 2); g.rotate(up ? a : -a); g.translate(0, up ? -r : r); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (bit(b, x, y)) g.fillRect((x - 4) * p - .2, (y - 8) * p - .2, p + .4, p + .4); g.restore(); }); };
    ring('НА ЭТОТ ДИСК ВЛЕЗЛО БЫ 8000 ТАКИХ ИГР. ЗАПИСАЛИ ОДНУ.', S * 56.0 / 120, true); ring('s - посмотреть в лужу на свою уродскую рожу', S * 56.0 / 120, false); const paint = E.paint('text', S, S, 'ring', d => d.set(g.getImageData(0, 0, S, S).data.map((v, i) => i % 4 === 3 ? 255 : v)));
    const drops = new Float32Array(64); [[-.66, .60, 1.3, 1.5], [.74, -.50, .95, 1.4], [.42, .84, .6, 1.0], [-.52, -.74, 1.6, 1.4]].forEach(([x, y, age, a], i) => drops.set([x, y, 20 - age, a], i * 4));
    return { kind: 'pool', spp: q(96), base: { uZoom: R, uCalm: .9, uTilt: 0, uGlowK: 1, uDrop: drops, uRef: tex, uPaint: paint, uPan: [0, 0], uLens: [.004, .2] }, at: () => ({ uT: 20 }), post: { u: { uExp: 1.5, uBloomK: .12, uVig: 0, uGrain: .02 } }, mask: r => r > 59 / 60 ? 0 : r < 11 / 60 ? 0 : 255 };
  },

  // ── poster: the yard ──
  poster_yard(E, q) {
    const c = new Cells(38, 26); block(E, 38); people(c, 12, .14, (x, y) => y < 1 || y > 24 || ((x < 4 || x > 33) && hash(x, y, 91) < .5));
    for (const [t, y0] of [['ГОП', 2], ['НИК', 13]]) big(null, t, 5, y0, (x, y) => c.set(x, y, hash(x, y, 23) > .95 ? '☻' : ' ', 0, 15, 1.0 + .5 * hash(x, y, 24)), { top: 3, bottom: 13, step: 10 });
    const P = 11.72, base = 985, z = 52, m = .40, L = [[-20.5, 8.4, 44, .0015, .75], [19.8, 8.4, 47, .0017, .8]];
    return { ...night(E, c, q, { L, B: [...street(L), { s: 'me15', x: -12.2, z, m: m * .92, e: 1.5 }, { s: 'he12', x: 4.4, z, m: m * .88, e: 1.3 }, { s: 'he12', x: 9.2, z: z + .4, m: m * 1.12, e: 1.3 }, { s: 'he12', x: 14.0, z, m: m * .82, e: 1.3 }], at: facing(E, 0, (base - 1240) / P, base / P, 1.7, 100) }),
      glow: { draw: captions([{ s: 'Слышь. Браузер есть?', x: 176, y: 868, k: 4, c: RED }, { s: 'DOS-игра 2003 года. Теперь в браузере.', y: 1096, k: 2, c: CYAN }, { s: 'Бесплатно. Без регистрации и СМС.', y: 1140, k: 2, c: YEL }, ...imprint], E.k) } };
  },

  // ── poster: every byte of the game, in order, as a character. «Буквально» means both "literally" and "in letters" ──
  poster_exe(E) {
    const COLS = 354, F = 8, W = 3508, H = 4960, X0 = (W - COLS * F) / 2, Y0 = 300, B = E.exeBytes, d = new Uint8Array(W * H * 4); for (let i = 0; i < d.length; i += 4) { d[i] = 6; d[i + 1] = 6; d[i + 2] = 9; d[i + 3] = 255; }
    const px = (x, y, c) => { const o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; }, S = 38, SY = 19, fx = (COLS - 8 * S) / 2, fy = 26; const face = (x, y) => { const gx = Math.floor((x - fx) / S), gy = Math.floor((y - fy) / SY); return gx >= 0 && gx < 8 && gy >= 0 && gy < 10 && bit(2, gx, gy + 3); };
    const text = b => (b >= 128 && b < 176) || (b >= 224 && b < 242); for (let i = 0; i <= B.length; i++) { const x = i % COLS, y = (i / COLS) | 0, b = i < B.length ? B[i] : 0xDB, on = face(x, y), t = text(b) || (b === 32 && (text(B[i - 1]) || text(B[i + 1]))); const ink = i === B.length ? [255, 255, 255] : on ? (t ? [30, 4, 4] : [96, 18, 18]) : t ? [255, 214, 104] : [124, 86, 48], bg = on ? (t ? [255, 92, 92] : [232, 66, 66]) : null; for (let gy = 0; gy < 16; gy++) for (let gx = 0; gx < 8; gx++) { const k = bit(b, gx, gy); if (k || bg) px(X0 + x * F + gx, Y0 + y * 16 + gy, k ? ink : bg); } }
    const put = (s, x, y, k, c) => overlayText(d, W, H, s, Math.round(x ?? (W - [...s].length * 8 * k) / 2), y, k, c); put('ВСЯ ИГРА. БУКВАЛЬНО.', X0, 4390, 17, WHITE); put('GOPNIK.EXE, 2003 год: 88 656 байт, 88 656 символов', X0, 4668, 7, YEL); const r = URL_.slice(8); put(r, W - X0 - r.length * 32, 4818, 4, GREY); put('Оригинал: V.P.U.', X0, 4818, 4, GREY); return { flat2d: d, w: W, h: H };
  },

  // ── poster: 37 ranks, one floor each, and the roof ──
  poster_ranks(E, q) {
    const ROWS = 40, c = new Cells(50, ROWS), P = 8.0, base = 1040; block(E, 50); const tier = i => i < 7 ? 6 : i < 15 ? 10 : i < 27 ? 11 : 14; RANKS.slice(0, 36).forEach((s, i) => c.center(ROWS - 2 - i, s, tier(i), 0, i < 7 ? 2.6 : 1.75)); people(c, 9, .10, (x, y) => c.ch[y * 50 + x] === 32 && [...Array(5)].every((_, i) => { const u = x + i - 2; return u < 0 || u > 49 || c.ch[y * 50 + u] === 32; }));
    const top = BY0 + ROWS * CH + 1.1, L = [[-30, 8.4, 30, .0010, 1.0], [33, 8.4, 34, .0012, 1.0]], m = .40, frame = [];
    sign(E, 'frame', 224, 24, dot => { for (let x = 0; x < 224; x++) for (const y of [0, 16, 23]) dot(x, y, [40, 34, 36]); for (let x = 3; x < 224; x += 31) for (let y = 0; y < 24; y++) { dot(x, y, [40, 34, 36]); } }); const sm = .335;
    return { ...night(E, c, q, { L, sky: 1.2, B: [...street(L), { s: 'frame', x: 0, y: top - .6, z: .2, m: sm, a: 2.5, e: .02 }, { s: 'sign', x: 0, y: top + 2.0, z: .3, m: sm, e: 1.9 }, { s: 'me15', x: -9, z: 40, m, e: 1.5 }], at: facing(E, 0, (base - 1240) / P, base / P, 1.7, 150) }),
      glow: { draw: captions([{ s: '←', x: 400, y: 1022, k: 3, c: WHITE }, { s: 'Ты здесь', x: 430, y: 1022, k: 3, c: WHITE }, { s: 'КАРЬЕРНАЯ ЛЕСТНИЦА', y: 1100, k: 5, c: YEL }, ...imprint], E.k) } };
  },

  // ── poster: the Rector ──
  poster_rector(E, q) {
    const c = new Cells(44, 34), P = 9.9, base = 985; block(E, 44); const x0 = 6, y0 = 6; big(null, '☻', x0, y0, (x, y, k, gx, gy) => c.set(x, y, ' ', 0, 14, .95 + .3 * hash(x, y, 9)), { sx: 4, sy: 2, top: 3, bottom: 13 }); for (const gx of [2, 5]) for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) c.set(x0 + gx * 4 + i, y0 + 4 + j, ' ', 0, 12, 1.7);
    return { ...night(E, c, q, { L: [[-200, 8, 20, 0, .01]], rain: .14, sky: 1.1, exp: 1.4, pud: .30, B: [{ s: 'me15', x: 0, z: 58, m: .27, e: 1.5 }], at: facing(E, 0, (base - 1240) / P, base / P, 1.7, 110) }), glow: { draw: captions([{ s: 'Ты отчислен мудак!!!', y: 1092, k: 5, c: RED }, ...imprint], E.k) } };
  },
};

export async function print(name, w, h, k, quality) {
  const small = name === 'poster_exe', E = new Engine(document.getElementById('c'), small ? 64 : w, small ? 64 : h); /* that one is drawn without light */ E.asp = w / h; E.k = k; await loadAssets([]); await E.loadExe();
  const job = await DESIGNS[name](E, x => Math.max(4, Math.round(x * quality)), k); const send = async (d, n) => { const r = await fetch(`/frame?n=${n}&v=${name}`, { method: 'POST', body: d }); if (!r.ok) throw new Error('sink ' + r.status); };
  if (job.flat2d) return send(job.flat2d, 0);
  if (job.glow) E.glowText('g', job.glow.k ?? 1.35, job.glow.draw); if (job.flat) E.overlay('f', job.flat);
  E.render(job); E.develop(job.post); const d = E.read();
  if (job.mask) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[(y * w + x) * 4 + 3] = job.mask(Math.hypot(x + .5 - w / 2, y + .5 - h / 2) / (w / 2));
  await send(d, 1);
}
