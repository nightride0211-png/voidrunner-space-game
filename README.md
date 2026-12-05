# Voidrunner — Starlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/nightride0211-png/voidrunner-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/nightride0211-png/voidrunner-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original, offline space exploration game for the desktop browser,
built for the make.fun bounty **"Make the best space exploration game"**
($175, 50 places paid). Bounty page:
https://make.fun/bounty/best-space-exploration-game-20261204-1200

You are a salvage pilot, the Voidrunner, working the eight systems of a
procedurally generated sector. Chart every system, mine ore from its planets,
mind your fuel — and bring 150 ore home to Halcyon Gate before you run dry.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder with any
static server — `node serve.ts` serves it at http://localhost:8080). No network
is needed: every script, sound and image is a file in `game/`, and the music
and effects are synthesized in the browser.

| Control | What it does |
|---|---|
| W / ↑ | Thrust (burns fuel) |
| A D / ← → | Steer |
| S / ↓ | Retro-burn (brake) |
| E or Space (hold) | Mine a nearby planet — get close and slow down first |
| Click a planet | Fly there on autopilot and mine it on arrival |
| Click a derelict | Fly there and salvage its 25 ore |
| Click a station | Fly there and dock — stations refuel for free and repair hull for ore |
| Click a star | Fly there to chart its system |
| Click empty space | Set a course to that point |
| X | Cancel the current course |
| P / Esc | Pause · M mute · Enter start / restart |

## The rules

- **Fuel** burns whenever you thrust. Run out away from a station and you
  drift — six seconds adrift ends the run.
- **Ore** is mined from planets (hold E near one, slow). Planets run dry.
  A gold-ringed planet holds a **rich vein** and mines twice as fast.
- **Derelicts:** two dead freighters drift in the far systems, each holding
  25 salvage ore — fly close, hold E, and strip them.
- **Hull** takes damage from asteroid belts. Docking at a station repairs it,
  at 1 ore per 6 hull.
- **Discovery log** (top right) records every system charted, planet surveyed
  and station docked, with what was found there.
- **Win:** chart all 8 systems, hold 150 ore, and dock at Halcyon Gate to
  deliver the haul. **Lose:** hull destroyed, or out of fuel and adrift.

The sector is seeded (`?seed=N` replays a sector); without a seed a fresh one
is dealt each run. Your best haul is kept in local storage.

## Screenshots

`?shot=start|play|mine|cover|end` (with `&seed=N`) stages a scene from a real
played run — the same autopilot that flies the game flies the shots — so every
screenshot is a genuine frame of the game. The cover is a mid-game frame
(ore aboard, several systems charted, the ship mining). See `shots.json`.

## Layout

- `game/` — the game itself: `index.html` plus `src/` (config, random,
  world, input, audio, render, shots, main). Plain ES modules, no libraries,
  no build step.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local playtesting.
- `vendor/makefun-game.ts` — the kit's vendored library, unchanged.
- `screenshots/` — 4 screenshots, 1280×720, first by name is the cover.
- `LICENSE` — MIT.

## Run it

```sh
node serve.ts            # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in
```

## Credits

Original game, art, names and sounds — made for this bounty. No assets are
copied from anywhere else; the sector, its worlds and its stations are all
generated in code.
