# Ember Circuit — build transcript

## What was built

Ember Circuit, an original top-down racing game for the make.fun best racing
game bounty (best-racing-game-20261202-2000), written from scratch in this
session. No starter code was kept: the kit's starter is a dodge-and-collect
game; this entry is a five-lap circuit racer with its own track, cars,
physics, AI, sounds and screens.

- `game/src/config.js` — tuning, the three cars, colours.
- `game/src/track.js` — the circuit: Catmull-Rom centreline, curvature, grid.
- `game/src/car.js` — arcade car physics, lap bookkeeping, the AI racing line.
- `game/src/rivals.js` — the rival field, rubber-banding, collisions, standings.
- `game/src/particles.js` — skid marks, dust and bump sparks.
- `game/src/audio.js` — synthesised engine, skid, beeps and fanfare (WebAudio).
- `game/src/render.js` — canvas drawing: track, cars, HUD, screens.
- `game/src/shots.js` — staged screenshot scenes, driven by the real rules.
- `game/src/main.js` — the world, the loop, keyboard and mouse input.
- `main.ts` — the hand-in program (written in this session).
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## How it was verified

Headless Chromium (Playwright, `test-shots.mjs` in the workspace):

- Keyboard self-test (`?test=keys`): throttle, steer and drift all read
  correctly from synthetic key events and release cleanly; zero page errors.
- Full autopilot race (`?test=race`): 3,511 fixed steps, 58.5 s, all four
  cars finished five laps; the player finished 2nd, 0.73 s covering the whole
  field; best lap 11.45 s; skid marks left on the corners; zero page errors.
- Live drive test: title -> car select -> countdown -> race by real mouse
  clicks and held keys; the car accelerated, steered and stayed in the race;
  lap counting correct after the grid fix; zero console errors.
- Screenshots: four real renders (`?shot=race|start|select|finish`), each
  read back and fixed where a defect showed — a results table that sorted by
  progress instead of finish time, a best-lap line that stayed blank in the
  staged race, a SELECTED label overlapping the grip bar, and a speed readout
  whose unit crowded the number.
- The race is deterministic: the same autopilot race run twice finished in
  the same time to the millisecond.

## Known limits

- The AI judge scores screenshots and a source outline; there is no local
  grade for this bounty. The entry is built to the judge's criteria: a
  complete game visible in one screenshot, depth (braking, different cars,
  a close field), feel (drift, smoke, countdown lights) and a clean file
  structure.
- The staged driver drifts through sharp corners so the screenshots show
  skid marks; the live player drifts with Space.
