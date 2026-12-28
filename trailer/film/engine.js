// Film engine: takes a shot description for a moment in time and returns one finished frame.
import { program, set, texture, upload, target, halton } from './gl.js';
import { WORLD_FS } from './world.glsl.js';
import { CRT_FS } from './crt.glsl.js';
import { CITY_FS } from './city.glsl.js';
import { POOL_FS } from './pool.glsl.js';
import { DOWN_FS, UP_FS, FINAL_FS, LAY_FS } from './post.glsl.js';
import { fontAtlas, CGAL, CGA, INK, bit, code } from './text.js';
import { Renderer } from '../../src/render.js';

export class Engine {
  constructor(canvas, w, h) {
    this.w = w; this.h = h; canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
    this.world = program(gl, WORLD_FS, 'world'); this.crt = program(gl, CRT_FS, 'crt'); this.city = program(gl, CITY_FS, 'city'); this.pool = program(gl, POOL_FS, 'pool');
    this.down = program(gl, DOWN_FS, 'down'); this.up = program(gl, UP_FS, 'up'); this.fin = program(gl, FINAL_FS, 'final'); this.lay = program(gl, LAY_FS, 'lay');
    this.light = target(gl, w, h, gl.RGBA16F); this.acc = target(gl, w, h, gl.RGBA16F);
    this.lv = []; let lw = w, lh = h; for (let i = 0; i < 7; i++) { lw = Math.max(2, lw >> 1); lh = Math.max(2, lh >> 1); this.lv.push({ a: target(gl, lw, lh), b: target(gl, lw, lh) }); }
    this.font = texture(gl, { w: 128, h: 256, internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE, data: fontAtlas() });
    this.over = texture(gl, { w, h, internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: new Uint8Array(w * h * 4) }); this.overImg = new Uint8Array(w * h * 4); this.overKey = ''; this.glow = texture(gl, { w, h, internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: this.overImg }); this.glowImg = new Uint8Array(w * h * 4); this.glowKey = ''; this.glowOn = 0;
    this.cellTex = new Map(); this.scr = new Map(); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.sprites(); const c = document.createElement('canvas'); this.gameCanvas = c; this.game = new Renderer(c);
    this.out = new Uint8Array(w * h * 4);
  }
  // ── sprites: text-art figures standing in the yard ──
  sprites() {
    const gl = this.gl, W = 512, H = 512, d = new Uint8Array(W * H * 4); this.sp = {}; let x = 0, y = 0, rowH = 0;
    const add = (name, rows, crop = null) => { const cols = Math.max(...rows.map(r => r.filter ? r.length : r.length)), w = cols * 8, h = rows.length * 16; const [y0, y1] = crop ?? [0, h]; const hh = y1 - y0; if (x + w > W) { x = 0; y += rowH; rowH = 0; }
      rows.forEach((r, ry) => r.forEach(([c, col], rx) => { const b = code(c); for (let gy = 0; gy < 16; gy++) for (let gx = 0; gx < 8; gx++) { const Y = ry * 16 + gy - y0; if (Y < 0 || Y >= hh || !bit(b, gx, gy)) continue; const o = ((y + Y) * W + x + rx * 8 + gx) * 4; const [R, G, B] = CGA[col]; d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255; } }));
      this.sp[name] = { u: [x, y, w, hh] }; x += w; rowH = Math.max(rowH, hh); };
    const line = (s, c) => [...s].map(ch => [ch, c]);
    for (const c of [15, 14, 12, 11, 10, 7]) { add('me' + c, [line('☺', c)], [3, 13]); add('he' + c, [line('☻', c)], [3, 13]); }
    add('lamp', [line('┌──', 8), line('│  ', 8), line('│  ', 8), line('│  ', 8), line('│  ', 8), line('│  ', 8)]);
    add('head', [line('▬', 15)], [11, 16]);
    add('sign', [line('САМЫЙ КРУТОЙ РЕАЛЬНЫЙ ПАЦАН', 12)], [0, 15]);
    add('spade', [line('♠', 2)], [3, 14]); add('club', [line('♣', 2)], [3, 14]);
    add('tooth', [line('■', 15)], [4, 12]);
    this.bill = texture(gl, { w: W, h: H, internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: d });
  }
  setCells(c) { // upload a Cells buffer + its blurred light spill
    const gl = this.gl; let T = this.cellTex.get(c.rows); if (!T) { T = { a: texture(gl, { w: c.cols, h: c.rows, internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE }), g: texture(gl, { w: c.cols, h: c.rows, internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: gl.LINEAR }) }; this.cellTex.set(c.rows, T); }
    const n = c.cols * c.rows, a = new Uint8Array(n * 4), e = new Float32Array(n * 4), tmp = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const br = Math.max(0, Math.min(4, c.br[i])); a[i * 4] = c.ch[i]; a[i * 4 + 1] = c.fg[i] | (c.bg[i] << 4); a[i * 4 + 2] = Math.round(Math.sqrt(br / 4) * 255); a[i * 4 + 3] = c.sd[i] * 255; const k = (c.ch[i] === 32 ? 0 : INK[c.ch[i]]); const F = CGAL[c.fg[i]], G = CGAL[c.bg[i]]; for (let j = 0; j < 3; j++) e[i * 4 + j] = (c.bg[i] ? G[j] * .55 * (1 - k) + F[j] * k : F[j] * k) * br; }
    const K = [-3, -2, -1, 0, 1, 2, 3], wx = K.map(k => Math.exp(-k * k / 3.6)), wy = K.map(k => Math.exp(-k * k / 1.6)), sx = wx.reduce((p, q) => p + q), sy = wy.reduce((p, q) => p + q);
    for (let y = 0; y < c.rows; y++) for (let x = 0; x < c.cols; x++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 7; k++) { const X = x + K[k]; if (X >= 0 && X < c.cols) s += e[(y * c.cols + X) * 4 + j] * wx[k]; } tmp[(y * c.cols + x) * 4 + j] = s / sx; }
    for (let y = 0; y < c.rows; y++) for (let x = 0; x < c.cols; x++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 7; k++) { const Y = y + K[k]; if (Y >= 0 && Y < c.rows) s += tmp[(Y * c.cols + x) * 4 + j] * wy[k]; } e[(y * c.cols + x) * 4 + j] = s / sy; }
    upload(gl, T.a, a); upload(gl, T.g, e); return T;
  }
  async loadExe() { if (this.exe) return; const b = new Uint8Array(await (await fetch('/GOPNIK.EXE')).arrayBuffer()); this.exeBytes = b; const h = Math.ceil(b.length / 80), d = new Uint8Array(80 * h); d.set(b); this.exe = texture(this.gl, { w: 80, h, internal: this.gl.R8, format: this.gl.RED, type: this.gl.UNSIGNED_BYTE, data: d }); }
  // ── CRT sources ──
  screenTex(key, w, h) { let T = this.scr.get(key); if (!T || T.w !== w || T.h !== h) { T = texture(this.gl, { w, h, internal: this.gl.RGBA8, format: this.gl.RGBA, type: this.gl.UNSIGNED_BYTE, filter: this.gl.LINEAR, mips: true }); this.scr.set(key, T); T.key = null; } return T; }
  gameScreen(slot, buf, key) { // draw an 80x25 buffer with the port's own renderer
    const T = this.screenTex(slot, 720, 400); if (T.key === key && key != null) return T; this.game.draw(buf); const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, T.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.gameCanvas); gl.generateMipmap(gl.TEXTURE_2D); T.key = key; return T; }
  artScreen(slot, art, key, mod = null) { // art = {cols,rows,cells:[ch,fg,bg,...]}
    const w = art.cols * 8, h = art.rows * 16, T = this.screenTex(slot, w, h); if (T.key === key && key != null) return T; const d = this.artBuf?.length === w * h * 4 ? this.artBuf : (this.artBuf = new Uint8Array(w * h * 4)); const u32 = new Uint32Array(d.buffer); const P = CGA.map(c => (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0);
    for (let cy = 0; cy < art.rows; cy++) for (let cx = 0; cx < art.cols; cx++) { const i = (cy * art.cols + cx) * 3; let b = art.cells[i], f = art.cells[i + 1], g = art.cells[i + 2]; if (mod) { const m = mod(cx, cy, b, f, g); if (m) [b, f, g] = m; } const F = P[f], G = P[g]; for (let y = 0; y < 16; y++) { let o = (cy * 16 + y) * w + cx * 8; for (let x = 0; x < 8; x++) u32[o++] = bit(b, x, y) ? F : G; } }
    upload(this.gl, T, d); T.key = key; return T; }
  // ── sample loop ──
  render(shot) {
    const gl = this.gl, { w, h } = this, N = shot.spp; gl.bindFramebuffer(gl.FRAMEBUFFER, this.light.f); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const prog = this[shot.kind]; if (shot.kind !== 'black') { gl.useProgram(prog.p); set(gl, prog, { uRes: [w, h], ...shot.base });
      for (let i = 0; i < N; i++) { const s = (i + .5) / N, u = shot.at(s); set(gl, prog, { uW: 1 / N, uJit: [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5], uRnd: [halton(i + 1, 5), halton(i + 1, 7), halton(i + 1, 11), halton(i + 1, 13)], ...u }); gl.drawArrays(gl.TRIANGLES, 0, 3); if (i % 8 === 7) gl.flush(); } }
    gl.disable(gl.BLEND);
  }
  develop(post = {}) { // light -> finished frame, with the current captions
    const gl = this.gl, { w, h } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.light.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.acc.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.f); gl.viewport(0, 0, w, h);
    if (this.glowOn) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(this.lay.p); set(gl, this.lay, { uTex: this.glow, uH: h, uK: this.glowOn }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); this.post(post);
  }
  post(p) {
    const gl = this.gl, { w, h } = this; let src = this.acc.tex, sw = w, sh = h; gl.useProgram(this.down.p);
    this.lv.forEach((L, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, L.a.f); gl.viewport(0, 0, L.a.w, L.a.h); set(gl, this.down, { uTex: src, uPx: [1 / sw, 1 / sh], uOut: [L.a.w, L.a.h], uFirst: i === 0 ? 1 : 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); src = L.a.tex; sw = L.a.w; sh = L.a.h; });
    gl.useProgram(this.up.p); const R = p.bloomR ?? .72; for (let i = this.lv.length - 2; i >= 0; i--) { const L = this.lv[i], M = this.lv[i + 1]; const from = i === this.lv.length - 2 ? M.a.tex : M.b.tex; gl.bindFramebuffer(gl.FRAMEBUFFER, L.b.f); gl.viewport(0, 0, L.b.w, L.b.h); set(gl, this.up, { uTex: from, uBase: L.a.tex, uPx: [1 / M.a.w, 1 / M.a.h], uOut: [L.b.w, L.b.h], uMix: R }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(this.fin.p);
    set(gl, this.fin, { uTex: this.acc.tex, uBloom: this.lv[0].b.tex, uOver: this.over, uRes: [w, h], uExp: 1, uBloomK: .16, uVig: .45, uGrain: .045, uSeed: 1, uSat: 1, uFade: 1, uCA: 2.2 * h / 1080, uOverK: 1, uWhite: 0, uLift: [0, 0, 0], ...p.u }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  overlay(key, draw) { if (key === this.overKey) return; this.overKey = key; this.overImg.fill(0); draw?.(this.overImg, this.w, this.h); upload(this.gl, this.over, this.overImg); }
  glowText(key, k, draw) { this.glowOn = draw ? k : 0; if (key === this.glowKey || !draw) return; this.glowKey = key; this.glowImg.fill(0); draw(this.glowImg, this.w, this.h); upload(this.gl, this.glow, this.glowImg); }
  paint(slot, w, h, key, draw) { const T = this.screenTex(slot, w, h); if (T.key === key) return T; const d = new Uint8Array(w * h * 4); for (let i = 3; i < d.length; i += 4) d[i] = 255; draw(d, w, h); upload(this.gl, T, d); T.key = key; return T; }
  read() { const gl = this.gl; gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.UNSIGNED_BYTE, this.out); return this.out; }
}

// ── camera helpers ──
export const rot = (yaw = 0, pitch = 0, roll = 0) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const Y = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], P = [[1, 0, 0], [0, cp, -sp], [0, sp, cp]], R = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]]; const mul = (A, B) => A.map((r, i) => B[0].map((_, j) => r.reduce((s, _, k) => s + A[i][k] * B[k][j], 0))); const M = mul(mul(Y, P), R); return [M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]]; };
