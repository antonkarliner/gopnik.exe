# GOPNIK.EXE web port

Faithful browser reimplementation of `GOPNIK.EXE`, an 88,656-byte MS-DOS
Russian street-life text RPG from 2003 by V.P.U.

This is not an emulator. The game is being reverse-engineered and rebuilt in
plain HTML, Canvas, and JavaScript so it can run in a modern browser while
matching the original DOS behavior as closely as possible.

## Status

The port has a playable walking skeleton:

- 80x25 VGA-style text renderer on `<canvas>`
- CP866 Cyrillic 8x16 bitmap font
- boot, title, intro, difficulty, and play states
- command REPL with the recovered command vocabulary
- location handlers, combat loop, shops, training, club, vet, and save transfer
- Borland C++ 3.1 `rand()` reproduction
- localStorage saves plus JSON export/import
- reverse-engineering notes and extractor/disassembly tools

See [notes/SESSION_LOG.md](notes/SESSION_LOG.md) for the development diary and
[notes/findings.md](notes/findings.md) for recovered binary knowledge.

## Faithfulness and rebalancing

The goal is a faithful port, and where a mechanic or value has been recovered
from the original binary (via disassembly / Ghidra decompilation / extracted
strings) the port reproduces it — these are flagged with EXE offsets in the
code comments and in `notes/findings.md`.

That said, **not every value is faithful to the source**. Some are port
additions or have been **rebalanced for playability**, because the original
value was never recovered or simply did not feel good in a browser session.
Examples:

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

## Run

Start a local static server from the repository root:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

The current flow is:

```text
boot -> title -> intro -> difficulty -> play REPL
```

Click the game screen before typing. Press `F` for fullscreen.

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
MS-DOS program credited to "V.P.U." and is included here solely as a
reference artifact for reverse-engineering and preservation purposes. All
rights to the original binary remain with its author(s). If you are the
author or rights holder and have concerns about its inclusion, please open
an issue.
