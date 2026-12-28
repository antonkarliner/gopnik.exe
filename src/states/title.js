// Title screen reconstructed from EXE fragment @ file=0x18D0 (713 bytes,
// CP866-decoded). The original draws an 8-row box-drawing logo "GOPNIK"
// with a windmill arrow that rotates through colors 0..7, then the
// Russian "Press any key" prompt and the V.P. credit line.

import { clearBuffer, writeAt, COLS, ROWS } from '../render.js?v=64';
import { hasResumableGame, getNick } from './play.js?v=64';

// Each entry: [colorIndex, art-text] -- one row of the logo.
// Color index is the `^N` value preceding the row in the EXE.
const ROWS_ART = [
  [0x0, '┌──── ┌────┐ ┌────┐  │    │  │    │  │    /'],
  [0x1, '│     │    │ │    │  │    │  │    │  │   / '],
  [0x2, '│     │    │ │    │  │    │  │    │  │  /  '],
  [0x3, '│     │    │ │    │  ├────┤  │   /│  │_/   '],
  [0x4, '│     │    │ │    │  │    │  │  / │  │ \\   '],
  [0x5, '│     │    │ │    │  │    │  │ /  │  │  \\  '],
  [0x6, '│     │    │ │    │  │    │  │/   │  │   \\ '],
  [0x7, '│     └────┘ │    │  │    │  │    │  │    \\='],
];

let tick = 0;
let resumable = false;   // is there an autosave to continue from?

export const title = {
  enter() { tick = 0; resumable = hasResumableGame(); },

  update(input) {
    tick++;
    while (input.hasKey()) {
      const k = input.pollKey();
      if (k.key === 'F' || k.key === 'f') continue;  // fullscreen toggle, ignore here
      // With a game in progress, default to continuing it; only "N" starts over.
      if (resumable) return (k.key === 'n' || k.key === 'N') ? 'menu' : 'play';
      return 'menu';   // no save → straight into the new-game intro
    }
    return null;
  },

  draw(buf) {
    clearBuffer(buf, 7, 0);

    // The original draws the logo offset from the left; we mirror that.
    const x0 = 16;
    const y0 = 4;
    for (let i = 0; i < ROWS_ART.length; i++) {
      const [col, art] = ROWS_ART[i];
      writeAt(buf, x0, y0 + i, art, col, 0);
    }

    // Length-prefixed text after the logo: version ends before 0x1B0E,
    // credit before 0x1B92. See notes/findings.md for the string boundaries.
    const cy = y0 + ROWS_ART.length + 2;
    writeAt(buf, x0, cy, 'Версия 1.02', 0x7, 0);
    if (resumable) {
      writeAt(buf, x0, cy + 1, `Enter — продолжить за «${getNick()}»`, 0xA, 0);
      writeAt(buf, x0, cy + 2, 'N — начать новую игру', 0xE, 0);
    } else {
      writeAt(buf, x0, cy + 1, 'Нажми какую-нибудь кнопку', 0xE, 0);
    }
    writeAt(buf, x0, cy + 3, '2003 year, June, Sept', 0x7, 0);
    writeAt(buf, x0, cy + 4, 'by V.P.', 0xA, 0);

    writeAt(buf, 2, ROWS - 2, 'reverse-engineered web port', 0x8, 0);
    writeAt(buf, COLS - 18, ROWS - 2,
      resumable ? 'Enter: продолжить' : 'press any key ', 0xF, 0);
  },
};
