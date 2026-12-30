# GOPNIK.EXE web port

Browser reconstruction of `GOPNIK.EXE`, an 88,656-byte MS-DOS
Russian street-life text RPG from 2003 by V.P.

The game runs directly in plain HTML, Canvas, and JavaScript without an
emulator. It combines recovered DOS text, presentation, and mechanics with
reconstructed details, browser conveniences, and selected balance changes.
Reverse engineering is ongoing; the differences are documented below.

## Status

The port is playable, with:

- 80x25 VGA-style text renderer on `<canvas>`
- CP866 Cyrillic 8x16 bitmap font
- boot, title, intro, class selection, gameplay, and victory states
- command REPL with the recovered command vocabulary
- district progression, combat, shops, training, club, den, vet, and encounters
- browser autosaves, resume from the title, and JSON save export/import
- scrollback and downloadable game logs for bug reports
- a reference Borland-style `rand()` implementation, separate from gameplay
- reverse-engineering notes and extractor/disassembly tools

See [notes/SESSION_LOG.md](notes/SESSION_LOG.md) for the development diary and
[notes/findings.md](notes/findings.md) for recovered binary knowledge.

## Faithfulness and rebalancing

Disassembly, Ghidra decompilation, and extracted strings inform the
reconstruction. EXE offsets in code comments and `notes/findings.md` identify
the evidence for a mechanic or value. Some recovered values are reproduced;
others have subsequently been tuned, so an offset alone does not establish
that the current implementation matches the original.

That said, **not every value is faithful to the source**. Some are port
additions or have been **rebalanced for playability**, because the original
value was never recovered or simply did not feel good in a browser session.
Examples:

- **Combat accuracy, enemy HP, and enemy armor** were adjusted after their
  original formulas were recovered, to shorten fights. The original and port
  formulas are recorded in `notes/findings.md` under "Port reconciliation".
- The **понтовость (street-cred) economy** has been tuned — the price/gain of a
  round of beer in the притон uses diminishing returns, and the club/backup
  thresholds were raised, so cred is earned rather than maxed in a couple of
  clicks.
- **District bosses** require 5, 6 and 7 local wins. The first boss waits for
  65% HP, the others for 50%. Losing a fight gives you a safe walk to recover.
  Travel restores your health and heals fractures.
- **Combat** usually allows one call for backup and one consumable per fight. The first
  gunshot prevents retaliation. Buy supplies and visit locations between fights.
  The autosave and JSON export include the opponent and spent actions.
- **Притон** offers one free heal and one loan per victory. Theft attempts
  raise the risk until you win fights, even if you leave and re-enter.
- Various shop prices, per-district scaling, and encounter values are port
  approximations rather than exact recoveries.
- Saves use `localStorage` plus a JSON export/import instead of the original
  `.sav` binary format (which is intentionally not reversed).

The remake should leave room for players to discover tricks. A strange
combination of items and commands can swing a fight. Keep these discoveries
rare enough that the rest of the game still rewards preparation.

When in doubt, the code comments distinguish RE-grounded values (with offsets)
from tuned-for-feel ones, and `notes/SESSION_LOG.md` records the reasoning
behind each balance change.

### Randomness and replay

Current gameplay uses `roll(n)` in `src/states/play.js`, which calls
`Math.random()`. The reference `Rand` class in `src/rng.js` implements a
Borland-style generator, but its instance in `src/main.js` does not drive
gameplay. Its presence does not make the game's random sequence match DOS.

Reproducible replay would require a controlled generator and recorded RNG
state. Matching a DOS run would also require the same call order, range
mapping, and game rules. Switching generators alone would not establish
equivalence; the current JSON saves do not record RNG state.

## Run

Start a local static server from the repository root:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

For a new game, the flow is:

```text
boot -> title -> intro -> class selection and name -> play REPL
```

Class selection lives in `src/states/difficulty.js`: choices 0–3 select a
class, and 4 toggles the bonus descriptions. It is not a difficulty selector.
With an existing save, press Enter at the title to continue directly into
play, or N to start a new game.

Click the game screen before typing. On phones, tap the game screen to open
or reopen the keyboard. Use Latin letters for commands. Names can include
Cyrillic. Press `F` at the title or intro for fullscreen. During gameplay,
`f` is the gun command.

## Development

The app is ES-module based and intentionally has no build step. When editing a
module, bump the `?v=N` cache-busting query string in all module imports and in
`index.html`.

Useful checks:

```bash
find src -name '*.js' -exec node --check {} \;
.venv/bin/python tools/header_dump.py
.venv/bin/python tools/extract_screens.py
.venv/bin/python tools/disasm.py
```

Run `node tests/keyboard.mjs` with Chrome installed to check taps, keyboard
focus, name entry and commands in a temporary browser profile. To check the
on-screen keyboard itself, tap the game screen on a phone.

### Balance checks

Run these checks from the repository root with Node 23 or newer. They use
in-memory saves and the game's command queue. Each strategy runs once per
class for seeds 10001–10012, ending at final victory or 600 commands.

```bash
node --test tests/play.test.mjs
node tools/replay.mjs --baseline
node tools/replay.mjs --original-policy
node tools/replay.mjs
node tools/replay.mjs backup --train-backup
```

`--baseline` reads the original gameplay module at Git revision `b6d6574`.
`--original-policy` uses those same player decisions on the current build.
The default run respects the new limits and moves supplies between fights.
Add `--details` for individual results, or select `melee`, `prepared`,
`opportunist` or `backup`. The last example adds gym visits to the backup
strategy as a separate comparison. See Session 40 in [the log](notes/SESSION_LOG.md).

For original-game comparison, use DOSBox-X:

```bash
/Applications/dosbox-x.app/Contents/MacOS/dosbox-x \
  -fastlaunch -nomenu \
  -c "mount c ." -c "c:" -c "gopnik.exe"
```

Set `chcp 866` in DOS before launching if you need correct Cyrillic rendering.

## Repository contents

- `GOPNIK.EXE` is the original reference binary used for reverse engineering.
- `src/` contains the browser port.
- `assets/` contains extracted CP866 strings/screens and the VGA font source.
- `tools/` contains Python reverse-engineering helpers and the seeded replay tool.
- `notes/` contains findings, disassembly dumps, function maps, and session logs.
- `ghidra_proj/` contains the Ghidra project snapshot.

## License

The JavaScript port, Python tools, and all other original files in this
repository are released under the **GNU General Public License v2.0**.
See [LICENSE](LICENSE) for the full text.

`GOPNIK.EXE` is **not** covered by this license. It is an original 2003
MS-DOS program credited to "V.P." and is included here solely as a
reference artifact for reverse-engineering and preservation purposes. All
rights to the original binary remain with its author(s). If you are the
author or rights holder and have concerns about its inclusion, please open
an issue.
