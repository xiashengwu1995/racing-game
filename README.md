# Ember Circuit

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/xiashengwu1995/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/xiashengwu1995/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down racing game for the make.fun [best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).
Five laps around a sunset circuit against three rivals, from static files with no network request.

## The game

- **One track you remember**: a hairpin on the left, an S through the top, a long sweeper on the right, and a flat-out straight home — the whole loop visible in a single screenshot, with a checkered start/finish line.
- **Three cars that play differently**: COMET (balanced), DART (nimble, loves corners), BRUTE (fast, but it slides). Pick one on the car-select screen; the rivals take the others.
- **Corners reward braking early**: the racing line, the grip and the AI all slow for the bends coming up, so carrying speed out of a corner beats sliding through it.
- **A field that stays close**: rubber-banding keeps the four cars bunched for the whole race, and every rival holds its own line through the corners.
- **Feel and polish**: countdown lights, drifting with skid marks and tyre smoke, dust when you leave the road, speed lines at full throttle, a speed readout, lap counter, live positions, a minimap and lap times — plus a synthesised engine, skid and countdown sounds (M to mute).

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space | Drift (handbrake) |
| Enter | Advance screens |
| R | Race again |
| M | Mute |
| Esc | Back to title |

Mouse works too: click START RACE, click a car card to pick it and race, click RACE AGAIN on the results screen.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No build step, no network request, no assets beyond the files in `game/`.

## Layout

- `game/index.html` — the page shell.
- `game/src/config.js` — tuning numbers, cars, colours.
- `game/src/track.js` — the circuit: Catmull-Rom centreline, curvature, grid slots.
- `game/src/car.js` — arcade car physics, lap bookkeeping, the AI racing line.
- `game/src/rivals.js` — the rival field, rubber-banding, collisions, standings.
- `game/src/particles.js` — skid marks, dust and bump sparks.
- `game/src/audio.js` — synthesised engine, skid, beeps and fanfare (WebAudio).
- `game/src/render.js` — canvas drawing: track, cars, HUD, screens.
- `game/src/shots.js` — staged screenshot scenes, driven by the real rules.
- `game/src/main.js` — the world, the loop, keyboard and mouse input.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game (cover first).

## Screenshots

1. `1-race.jpg` — mid-race on lap 2, the field bunched through the S-bends.
2. `2-start.jpg` — the grid under the countdown lights.
3. `3-select.jpg` — picking a car.
4. `4-finish.jpg` — the results table after five laps.
