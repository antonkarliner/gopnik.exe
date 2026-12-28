// Photo -> picture made only of characters.
// Every 8x16 cell is matched against all CP866 glyphs of the game's own VGA font; we keep the
// {char, foreground, background} that reproduces the photo best using the CGA palette.
import { execFileSync } from 'node:child_process';
import { GLYPHS } from '../../src/font_cp866.js';
export const CW = 8, CH = 16, N = CW * CH;
export const PAL = ['000000','0000AA','00AA00','00AAAA','AA0000','AA00AA','AA5500','AAAAAA','555555','5555FF','55FF55','55FFFF','FF5555','FF55FF','FFFF55','FFFFFF']
  .map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
const lin = v => v * v;                                  // cheap linear light, so dither tones average correctly
const LP = PAL.map(c => c.map(lin));
const MASK = Array.from({ length: 256 }, (_, b) => { const m = []; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (GLYPHS[b * CH + y] & (0x80 >> x)) m.push(y * CW + x); return m; });

export function load(file, cols, rows, { crop = null, filters = '' } = {}) {
  const W = cols * CW, H = rows * CH;
  const vf = [crop && `crop=${crop}`, `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos`, `crop=${W}:${H}`, filters].filter(Boolean).join(',');
  return execFileSync('ffmpeg', ['-v', 'fatal', '-i', file, '-vf', vf, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
}

export function convert(rgb, cols, rows, { colors = [...PAL.keys()], sat = 1, gamma = 1, lift = 0, gain = 1, gate = .0016, tone = 5, letters = 1 } = {}) {
  const W = cols * CW;
  const SHADES = [32, 0xB0, 0xB1, 0xB2, 0xDB];
  const SKIP = new Set([0, 7, 8, 9, 10, 13, 255]);
  const isLetter = b => (b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 128 && b <= 175) || (b >= 224 && b < 248);
  const all = []; for (let b = 1; b < 255; b++) if (!SKIP.has(b)) all.push(b);
  const cells = new Uint8Array(cols * rows * 3); const px = new Float32Array(N * 3), pl = new Float32Array(3);
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const S = [0, 0, 0], SL = [0, 0, 0]; let S2 = 0;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const s = ((cy * CH + y) * W + cx * CW + x) * 3; let r = rgb[s] / 255, g = rgb[s + 1] / 255, b = rgb[s + 2] / 255; const l = .299 * r + .587 * g + .114 * b, d = (y * CW + x) * 3;
      const f = v => Math.min(1, Math.max(0, lift + gain * Math.pow(Math.max(0, l + (v - l) * sat), gamma))); r = f(r); g = f(g); b = f(b);
      px[d] = r; px[d + 1] = g; px[d + 2] = b; S[0] += r; S[1] += g; S[2] += b; SL[0] += r * r; SL[1] += g * g; SL[2] += b * b; S2 += r * r + g * g + b * b;
    }
    const mean = S.map(v => v / N), ml = SL.map(v => v / N); const variance = S2 / N - (mean[0] ** 2 + mean[1] ** 2 + mean[2] ** 2);
    const flat = variance < gate; const cand = flat ? SHADES : all; let be = 1e9, bb = 32, bf = 7, bg = 0;
    for (const b of cand) {
      const m = MASK[b], c1 = m.length, c0 = N - c1; let a0 = 0, a1 = 0, a2 = 0, A2 = 0;
      for (let i = 0; i < c1; i++) { const d = m[i] * 3, r = px[d], g = px[d + 1], q = px[d + 2]; a0 += r; a1 += g; a2 += q; A2 += r * r + g * g + q * q; }
      const b0 = S[0] - a0, b1 = S[1] - a1, b2 = S[2] - a2, B2 = S2 - A2; const pen = isLetter(b) ? 2 - letters : 1;
      for (const f of colors) { const F = PAL[f]; const ef = c1 ? A2 - 2 * (F[0] * a0 + F[1] * a1 + F[2] * a2) + c1 * (F[0] ** 2 + F[1] ** 2 + F[2] ** 2) : 0; if (!flat && ef / N > be) continue;
        for (const g of colors) { if (f === g && c1) continue; const G = PAL[g]; const eb = B2 - 2 * (G[0] * b0 + G[1] * b1 + G[2] * b2) + c0 * (G[0] ** 2 + G[1] ** 2 + G[2] ** 2);
          let t = 0; for (let k = 0; k < 3; k++) { const v = Math.sqrt((LP[f][k] * c1 + LP[g][k] * c0) / N) - Math.sqrt(ml[k]); t += v * v; }
          const e = ((flat ? .06 : 1) * (ef + eb) / N + t * tone) * pen; if (e < be) { be = e; bb = b; bf = f; bg = g; } } }
    }
    const o = (cy * cols + cx) * 3; cells[o] = bb; cells[o + 1] = bf; cells[o + 2] = bg;
  }
  return { cols, rows, cells };
}

export function png({ cols, rows, cells }, file, scale = 1) {
  const W = cols * CW, H = rows * CH, out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < cols * rows; i++) { const cx = i % cols, cy = (i / cols) | 0, on = new Set(MASK[cells[i * 3]]), F = PAL[cells[i * 3 + 1]], G = PAL[cells[i * 3 + 2]];
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const c = on.has(y * CW + x) ? F : G, d = ((cy * CH + y) * W + cx * CW + x) * 3; out[d] = c[0] * 255; out[d + 1] = c[1] * 255; out[d + 2] = c[2] * 255; } }
  execFileSync('ffmpeg', ['-v', 'fatal', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', '-vf', `scale=iw*${scale}:ih*${scale}:flags=neighbor`, '-frames:v', '1', file], { input: out });
}
