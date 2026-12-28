// node trailer/art/build.mjs <photo-dir> [name]  → trailer/art/<name>.json
// Source photos are not stored in the repo; art/credits.json lists where each one comes from.
import { writeFileSync } from 'node:fs';
import { load, convert, png } from './ansi.mjs';
const dir = process.argv[2], only = process.argv[3], preview = process.argv[4];
const GREY = [0, 8, 7, 15];
export const PICS = {
  stela:   { src: '12.jpg', f: 'hue=s=0,eq=contrast=1.2:brightness=-0.10,unsharp=9:9:1.0', o: { colors: GREY, gain: .86 } },
  hydro:   { src: '07.jpg', f: 'hue=s=0,eq=contrast=1.25:brightness=-0.05,unsharp=9:9:1.0', o: { colors: GREY, gain: .97 }, crop: 'iw*0.86:ih*0.80:iw*0.07:ih*0.10' },
  minds:   { src: '10.jpg', f: 'hue=s=0,eq=contrast=1.25:brightness=-0.13,unsharp=9:9:1.0', o: { colors: GREY, gain: .93 } },
  elcovka: { src: '22.jpg', f: 'eq=contrast=1.3:brightness=-0.14:saturation=1.6,unsharp=9:9:1.0', o: { sat: 1.2, colors: [0, 8, 7, 15, 2, 6, 3] } },
  ob:      { src: '18.jpg', f: 'eq=contrast=1.18:brightness=-0.02:saturation=1.6,unsharp=7:7:0.8', o: { sat: 1.3, gain: .97, colors: [0, 8, 7, 15, 14, 12, 4, 6, 1, 9] } },
  shluz:   { src: '17.jpg', f: 'eq=contrast=1.35:brightness=-0.17:saturation=1.7,unsharp=9:9:1.0', o: { sat: 1.3, colors: [0, 1, 3, 8, 7, 11, 15, 6] } },
  alley:   { src: '15.jpg', f: 'eq=contrast=1.35:brightness=-0.16:saturation=1.5,unsharp=9:9:1.0', o: { sat: 1.2, colors: [0, 8, 7, 15, 6, 4, 1, 3] } },
};
for (const [name, p] of Object.entries(PICS)) { if (only && only !== name) continue; const cols = 240, rows = 68; const rgb = load(`${dir}/${p.src}`, cols, rows, { filters: p.f, crop: p.crop }); const a = convert(rgb, cols, rows, p.o); writeFileSync(new URL(name + '.json', import.meta.url), JSON.stringify({ cols, rows, cells: Buffer.from(a.cells).toString('base64') })); if (preview) png(a, `${preview}/art_${name}.png`); console.log(name); }
