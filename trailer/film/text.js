// Character-cell plumbing shared by every scene. The font and palette are the game's own.
import { GLYPHS, CP866_BY_CHAR } from '../../src/font_cp866.js';
export const CGA = ['000000','0000AA','00AA00','00AAAA','AA0000','AA00AA','AA5500','AAAAAA','555555','5555FF','55FF55','55FFFF','FF5555','FF55FF','FFFF55','FFFFFF'].map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)));
export const CGAL = CGA.map(c => c.map(v => Math.pow(v / 255, 2.2)));
const LOW = '\0☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼';
const MAP = { ...CP866_BY_CHAR }; [...LOW].forEach((c, i) => { if (i) MAP[c] = i; });
Object.assign(MAP, { '—': 0xC4, '–': 0x2D, '…': 0x2E, '«': 0x22, '»': 0x22, '−': 0x2D, '’': 0x27 });
export const code = c => MAP[c] ?? 0x3F;
export const enc = s => [...s].map(code);
export const bit = (b, x, y) => (GLYPHS[b * 16 + y] >> (7 - x)) & 1;
export const INK = Array.from({ length: 256 }, (_, b) => { let n = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) n += bit(b, x, y); return n / 128; });

export function fontAtlas() { const d = new Uint8Array(128 * 256); for (let b = 0; b < 256; b++) for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (bit(b, x, y)) d[((b >> 4) * 16 + y) * 128 + (b & 15) * 8 + x] = 255; return d; }

// A text buffer with per-cell brightness, so windows can be switched on one by one.
export class Cells {
  constructor(cols, rows) { this.cols = cols; this.rows = rows; const n = cols * rows; this.ch = new Uint8Array(n).fill(32); this.fg = new Uint8Array(n).fill(7); this.bg = new Uint8Array(n); this.br = new Float32Array(n).fill(1); this.sd = new Float32Array(n); for (let i = 0; i < n; i++) this.sd[i] = (Math.imul(i + 7, 2654435761) >>> 0) / 4294967296; }
  pack() { const n = this.cols * this.rows, d = new Uint8Array(n * 3); for (let i = 0; i < n; i++) { d[i * 3] = this.ch[i]; d[i * 3 + 1] = this.fg[i]; d[i * 3 + 2] = this.bg[i]; } return d; }
  clear() { this.ch.fill(32); this.fg.fill(7); this.bg.fill(0); this.br.fill(1); return this; }
  set(x, y, c, fg = 7, bg = 0, br = 1) { if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return; const i = y * this.cols + x; this.ch[i] = typeof c === 'number' ? c : code(c); this.fg[i] = fg; this.bg[i] = bg; this.br[i] = br; }
  put(x, y, s, fg = 7, bg = 0, br = 1) { let k = 0; const a = [...s]; for (let i = 0; i < a.length; i++) { if (a[i] === '^' && /[0-9A-F]/.test(a[i + 1] ?? '')) { fg = parseInt(a[++i], 16) || 7; continue; } this.set(x + k++, y, a[i], fg, bg, br); } return k; }
  center(y, s, fg = 7, bg = 0, br = 1) { const n = [...s.replace(/\^[0-9A-F]/g, '')].length; const x = Math.round((this.cols - n) / 2); this.put(x, y, s, fg, bg, br); return x; }
}

// Letters of the VGA font blown up so that one window = one pixel. Capitals fill rows 3-12, Д and Ц reach row 14.
export function big(_, s, x0, y0, fn, { sx = 1, sy = 1, top = 0, bottom = 16, step = 8 } = {}) { [...s].forEach((c, k) => { const b = code(c); for (let y = top; y < bottom; y++) for (let x = 0; x < 8; x++) if (bit(b, x, y)) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) fn(x0 + (k * step + x) * sx + i, y0 + (y - top) * sy + j, k, x, y); }); }

// Overlay text (captions, subtitles): exact font pixels at an integer scale.
export function overlayText(img, W, H, s, x, y, scale, rgb, a = 255) { [...s].forEach((c, k) => { const b = code(c); if (b === 32) return; for (let gy = 0; gy < 16; gy++) for (let gx = 0; gx < 8; gx++) if (bit(b, gx, gy)) for (let j = 0; j < scale; j++) for (let i = 0; i < scale; i++) { const px = x + (k * 8 + gx) * scale + i, py = y + gy * scale + j; if (px < 0 || py < 0 || px >= W || py >= H) continue; const o = (py * W + px) * 4; img[o] = rgb[0]; img[o + 1] = rgb[1]; img[o + 2] = rgb[2]; img[o + 3] = a; } }); }
