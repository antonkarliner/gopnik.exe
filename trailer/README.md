# GOPNIK trailer

A 102-second trailer rendered entirely from code: picture, music, voices and sound effects.
No stock footage, no samples, no generative video. It needs Node 22+, Google Chrome and ffmpeg, and nothing from npm.

## The idea

An 80×25 text screen and a Soviet tower block are the same grid. So everything on screen is made of
the game's own CP866 VGA font in the 16 CGA colours, in one of three materials:

- **the archive**: real photos of Akademgorodok redrawn as characters (`art/`)
- **the game**: real screens of the port, captured key by key (`capture/`), filmed on a simulated CRT
- **the district**: a night yard where every window of the block is one character cell

Things that are literally true:

- The fight is one real playthrough with dice seed `170764`. The crowd really does say
  «Чё так слабо бьёшь?! Пинай сильнее!» right before the critical hit.
- In the aerial shot window *n* is byte *n* of `GOPNIK.EXE`: 44 full blocks of 2,000 windows plus a short one, 88,656 in all.
  Bytes in the Cyrillic range glow yellow and white, so the bright blocks are where the game's text is stored.
  Zero bytes, spaces and some of the code bytes are dark flats.
- 64-bit Windows really can't run 16-bit DOS programs like `GOPNIK.EXE`. The wording on screen is the standard Russian
  Windows message for apps that won't run.
- The 37 ranks climb three chromatic octaves, one semitone per rank.
- The block in the drop is a Winamp analyser (19 bands × 16 rows) driven by the soundtrack.

## Rebuild

Run from the repository root:

```bash
node trailer/capture/capture.mjs                      # re-record the gameplay takes (optional)
node trailer/audio/score.mjs /tmp/gopnik_score.wav    # compose and mix the soundtrack
node trailer/render.mjs --out trailer/out/gopnik_trailer --audio /tmp/gopnik_score.wav
```

That writes `gopnik_trailer_ru_1080p.mp4`. `--lang ru,en` adds a version with English subtitles, but
`film/subs.js` still has to be updated for the current Russian cut. The finished set also has a 4K file. It comes
from the same light pass at four times the pixels and a quarter of the samples, and takes about 45 minutes on an M1:

```bash
node trailer/render.mjs --out trailer/out/gopnik_trailer --audio /tmp/gopnik_score.wav \
  --w 3840 --q .27 --jobs 2 --work trailer/out/.work/4k
```

With `--work` finished chunks are kept and named after their content (`lib/plan.mjs`), so the next run renders only
what an edit really changed. Use a separate folder for each size. For a quick draft with sound use
`--w 960 --q .3 --jobs 3 --work trailer/out/.work/540p`, about four minutes the first time.
For still frames: `node trailer/stills.mjs /tmp/stills 0:6104:250 --q .4 --w 960 --sheet 5`.

The renderer watches memory and stops itself if a browser passes 4 GB (`--ram`) or the computer runs short.
Keep that: Chrome holds on to every frame it sends until it is told to let go, and in 4K that once filled 16 GB.

## Checks

```bash
node trailer/check.mjs                    # can every line be read? Uses the real cameras, takes a second
node trailer/check-video.mjs <file.mp4>   # length, picture/sound sync, flashing, stray jumps, loudness
MIX_REPORT=1 node trailer/audio/score.mjs /tmp/gopnik_score.wav   # is every voice clear of the music?
```

A line passes if it is whole, level, sharp, bright enough and at least 46 px tall at 1080p, needs no more than 19 characters
per second, and stays for 0.6 s after its last letter.

| File | What it holds |
|---|---|
| `film/timeline.js` | The one clock. Cuts, cues and spoken lines, 60 fps, 128.57 BPM, 28 frames per beat |
| `film/shots.js` | The film, shot by shot |
| `film/*.glsl.js` | Shaders: CRT, night yard, district from above, puddle, bloom and grade |
| `film/subs.js`, `film/overlay.js` | English subtitles, captions, end card (change the URL in `overlay.js`) |
| `capture/capture.mjs` | Records the gameplay takes from the real port. `find_*.mjs` search for good dice seeds |
| `audio/score.mjs` | Score, foley, ambience and mix, synced to `timeline.js` |
| `audio/instruments.mjs`, `voice.mjs`, `dsp.mjs` | The synthesizer. Characters talk in PC-speaker beeps, one per syllable, that follow the intonation of the line |

If you change `film/timeline.js`, rebuild the soundtrack before rendering. The score also writes
`audio/spectrum.json` and `audio/cues.json`, which the picture reads.

## Credits

Original game: V.P.U., 2003. Music and sound are original to this trailer.

Photos, all from Wikimedia Commons, redrawn as characters. Links and details are in `art/credits.json`.

- Obakeneko, *Lavrentyev Institute of Hydrodynamics*, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Timur Y, *Шлюзы НГЭС* and *Академгородок Морской проспект*, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Brücke-Osteuropa (three photos) and Okoli (*The Ob river*), public domain

The CC BY photos need a credit wherever the trailer is shown. It is on the end card. When you post the
video, add this line to the description as well:

> Фото: Obakeneko, Timur Y / Wikimedia Commons, CC BY 3.0 (переработаны в символы)
