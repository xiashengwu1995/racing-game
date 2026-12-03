// Ember Circuit — the game itself: the world, the screens, the loop, the input.
// Title -> car select -> countdown lights -> five laps -> results. Keyboard and
// mouse both work: arrows or WASD to drive, Space to drift, Enter to advance,
// click the buttons and the car cards. ?shot= stages a screenshot scene and
// ?test= runs a self-test and reports into the page, so the game can be
// play-tested in a headless browser with no hands on it.

import { CARS, RIVALS, RACE_LAPS, STEP, WORLD, COUNTDOWN_LIGHT_SECONDS } from './config.js';
import { buildTrack, gridSlots } from './track.js';
import { createCar, stepCar, checkLap, raceProgress, speedKmh, aiInput } from './car.js';
import { createRival, rivalInput, collideCars, standings } from './rivals.js';
import { createParticles } from './particles.js';
import { createAudio, unlockAudio, updateEngineSound, updateSkidSound, beep, fanfare, toggleMute } from './audio.js';
import {
  drawTrack,
  drawCar,
  drawParticles,
  drawSpeedLines,
  drawHud,
  drawCountdown,
  drawTitle,
  drawSelect,
  drawResults,
  SCREEN_TITLE,
  SCREEN_SELECT,
  SCREEN_COUNTDOWN,
  SCREEN_RACE,
  SCREEN_RESULTS,
} from './render.js';
import { stageShot, buildResults, formatTime, stepWorldOnce } from './shots.js';
import { makeRandom } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const testEl = document.getElementById('testout');

/** Errors the page hit, collected so a headless test can read them back. */
window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message || event.error || 'unknown error'));
});

/** The whole race in one object, so a screenshot can stage it and the loop can run it. */
function createWorld() {
  const track = buildTrack();
  const world = {
    track,
    laps: RACE_LAPS,
    clockMs: 0,
    screen: SCREEN_TITLE,
    selectedCar: 0,
    player: null,
    rivals: [],
    particles: createParticles(),
    input: { throttle: 0, brake: 0, steer: 0, drift: false },
    keys: new Set(),
    countdownLights: 0,
    countdownGo: false,
    countdownT: 0,
    raceStarted: false,
    raceOver: false,
    finishedCount: 0,
    playerFinished: false,
    results: null,
    resultsAtMs: null,
    bestLapMs: null,
    audio: createAudio(),
    random: makeRandom(99),
    reset,
  };
  function reset() {
    world.clockMs = 0;
    world.particles = createParticles();
    world.raceStarted = false;
    world.raceOver = false;
    world.finishedCount = 0;
    world.playerFinished = false;
    world.results = null;
    world.resultsAtMs = null;
    world.countdownLights = 0;
    world.countdownGo = false;
    world.countdownT = 0;
    const slots = gridSlots(track);
    const spec = CARS[world.selectedCar];
    world.player = createCar(spec, slots[3].x, slots[3].y, slots[3].angle);
    world.player.lapStart = 0;
    world.rivals = RIVALS.map((def, i) => {
      const rivalSpec = i === 2 ? { ...CARS[2], topSpeed: 340, accel: 225, grip: 2.6 } : CARS[(world.selectedCar + 1 + i) % CARS.length];
      const rival = createRival(def, rivalSpec, slots[i].x, slots[i].y, slots[i].angle, [-16, 14, 0][i]);
      rival.car = createCar(rivalSpec, slots[i].x, slots[i].y, slots[i].angle);
      rival.car.lapStart = 0;
      return rival;
    });
  }
  reset();
  try {
    const saved = window.localStorage.getItem('ember-circuit.best');
    if (saved) world.bestLapMs = Number(saved);
  } catch {
    world.bestLapMs = null;
  }
  return world;
}

const world = createWorld();

/** Exposed for headless play-tests: read lap, speed and position from the page. */
window.__game = world;

/** Fit the 1280x720 world to the window without stretching it. */
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / WORLD.width, canvas.height / WORLD.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - WORLD.width * scale) / 2, (canvas.height - WORLD.height * scale) / 2);
}
window.addEventListener('resize', resize);
resize();

/** Read the keyboard into the driving input, every frame. */
function readKeys() {
  const k = world.keys;
  const up = k.has('ArrowUp') || k.has('KeyW');
  const down = k.has('ArrowDown') || k.has('KeyS');
  const left = k.has('ArrowLeft') || k.has('KeyA');
  const right = k.has('ArrowRight') || k.has('KeyD');
  world.input.throttle = up ? 1 : 0;
  world.input.brake = down ? 1 : 0;
  world.input.steer = (left ? -1 : 0) + (right ? 1 : 0);
  world.input.drift = k.has('Space');
}

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  unlockAudio(world.audio);
  world.keys.add(event.code);
  if (event.code === 'KeyM') toggleMute(world.audio);
  if (event.code === 'Enter') advanceScreen();
  if (event.code === 'KeyR' && world.screen === SCREEN_RESULTS) startCountdown();
  if (event.code === 'Escape' && world.screen !== SCREEN_TITLE) {
    world.screen = SCREEN_TITLE;
    world.reset();
  }
  if ((event.code === 'ArrowLeft' || event.code === 'ArrowRight') && world.screen === SCREEN_SELECT) {
    const dir = event.code === 'ArrowLeft' ? -1 : 1;
    world.selectedCar = (world.selectedCar + dir + CARS.length) % CARS.length;
  }
});
window.addEventListener('keyup', (event) => world.keys.delete(event.code));

/** Clickable regions, in world coordinates: the buttons and the car cards. */
function clickRegions() {
  if (world.screen === SCREEN_TITLE) {
    return [{ x: WORLD.width / 2 - 130, y: 400, w: 260, h: 62, run: () => { world.screen = SCREEN_SELECT; } }];
  }
  if (world.screen === SCREEN_SELECT) {
    const cardW = 300;
    const gap = 36;
    const total = cardW * 3 + gap * 2;
    const x0 = (WORLD.width - total) / 2;
    return CARS.map((car, i) => ({
      x: x0 + i * (cardW + gap),
      y: 180,
      w: cardW,
      h: 350,
      run: () => {
        world.selectedCar = i;
        startCountdown();
      },
    }));
  }
  if (world.screen === SCREEN_RESULTS) {
    const rows = world.results ? world.results.length : 4;
    const y = 210 + rows * 56 + 24;
    return [{ x: WORLD.width / 2 - 130, y, w: 260, h: 62, run: () => startCountdown() }];
  }
  return [];
}

canvas.addEventListener('click', (event) => {
  unlockAudio(world.audio);
  const rect = canvas.getBoundingClientRect();
  const scaleX = WORLD.width / rect.width;
  const scaleY = WORLD.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  for (const region of clickRegions()) {
    if (x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) {
      region.run();
      return;
    }
  }
});

/** Enter moves the screens forward: title -> select -> countdown. */
function advanceScreen() {
  if (world.screen === SCREEN_TITLE) world.screen = SCREEN_SELECT;
  else if (world.screen === SCREEN_SELECT) startCountdown();
  else if (world.screen === SCREEN_RESULTS) startCountdown();
}

/** Line the cars up and light the countdown. */
function startCountdown() {
  world.reset();
  world.screen = SCREEN_COUNTDOWN;
  world.countdownLights = 0;
  world.countdownGo = false;
  world.countdownT = 0;
}

/** One fixed step of the live race: input, physics, collisions, laps, sound. */
function liveStep(dt) {
  readKeys();
  world.player._steer = world.input.steer;
  const events = stepCar(world.player, world.input, world.track, dt);
  for (const event of events) {
    if (event === 'skid') world.particles.addSkid(world.player);
    if (event === 'dust') world.particles.addDust(world.player);
  }
  const playerTotal = raceProgress(world.player, world.track);
  for (const rival of world.rivals) {
    const input = rivalInput(rival, world.track, playerTotal);
    rival.car._steer = input.steer;
    const rev = stepCar(rival.car, input, world.track, dt);
    for (const event of rev) {
      if (event === 'skid') world.particles.addSkid(rival.car);
      if (event === 'dust') world.particles.addDust(rival.car);
    }
  }
  const cars = [world.player, ...world.rivals.map((r) => r.car)];
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      if (collideCars(cars[i], cars[j])) world.particles.addBump(cars[i], cars[j]);
    }
  }
  for (const car of cars) {
    const event = checkLap(car, world.track, world.laps, world.clockMs);
    if (event === 'finish' && car === world.player) {
      world.playerFinished = true;
      fanfare(world.audio);
    }
    if (event === 'finish') world.finishedCount += 1;
  }
  if (world.finishedCount >= cars.length) world.raceOver = true;
  world.particles.step(dt);
  updateEngineSound(world.audio, speedKmh(world.player), true);
  updateSkidSound(world.audio, world.player.drifting ? 1 : 0);
  if (world.player.bestLapMs !== null && (world.bestLapMs === null || world.player.bestLapMs < world.bestLapMs)) {
    world.bestLapMs = world.player.bestLapMs;
    try {
      window.localStorage.setItem('ember-circuit.best', String(world.bestLapMs));
    } catch {
      // Best lap is a nicety, never a failure.
    }
  }
}

/** The countdown: a light every 0.8 s with a beep, then GO and the race starts. */
function countdownStep(dt) {
  world.countdownT += dt;
  const lit = Math.min(3, Math.floor(world.countdownT / COUNTDOWN_LIGHT_SECONDS));
  if (lit !== world.countdownLights) {
    world.countdownLights = lit;
    if (lit > 0 && lit < 3) beep(world.audio, false);
  }
  if (world.countdownT >= COUNTDOWN_LIGHT_SECONDS * 3 && !world.countdownGo) {
    world.countdownGo = true;
    world.screen = SCREEN_RACE;
    world.raceStarted = true;
    world.clockMs = 0;
    for (const car of [world.player, ...world.rivals.map((r) => r.car)]) car.lapStart = 0;
    beep(world.audio, true);
  }
}

/** The standings right now, best first, with the player's place in them. */
function currentStandings() {
  const cars = [world.player, ...world.rivals.map((r) => r.car)];
  const ordered = standings(cars, world.track);
  return { ordered, place: ordered.indexOf(world.player) + 1 };
}

/** Draw the frame for the screen the game is on. */
function draw() {
  ctx.clearRect(0, 0, WORLD.width, WORLD.height);
  if (world.screen === SCREEN_TITLE) {
    drawTrack(ctx, world.track);
    drawTitle(ctx);
    return;
  }
  if (world.screen === SCREEN_SELECT) {
    drawTrack(ctx, world.track);
    drawSelect(ctx, world.selectedCar);
    return;
  }
  drawTrack(ctx, world.track);
  drawParticles(ctx, world.particles.skids, world.particles.smoke);
  const cars = [world.player, ...world.rivals.map((r) => r.car)];
  const order = standings(cars, world.track);
  // Draw the last car first, so the leader paints over the rest.
  for (let i = order.length - 1; i >= 0; i -= 1) {
    const car = order[i];
    const rival = world.rivals.find((r) => r.car === car);
    if (rival) drawCar(ctx, car, rival.def.color, rival.def.dark, rival.def.name.slice(0, 2), false);
    else drawCar(ctx, car, car.spec.color, car.spec.dark, 'YOU'.slice(0, 2), true);
  }
  if (world.screen === SCREEN_COUNTDOWN) {
    drawCountdown(ctx, world.countdownLights, world.countdownGo);
    return;
  }
  if (world.screen === SCREEN_RESULTS) {
    if (world.results) {
      const playerWon = world.results[0] && world.results[0].isPlayer;
      drawResults(ctx, world.results, playerWon, formatTime(world.bestLapMs));
    }
    return;
  }
  // Racing: speed lines, then the HUD.
  drawSpeedLines(ctx, speedKmh(world.player), world.random);
  const { place } = currentStandings();
  const dots = cars.map((car) => {
    const rival = world.rivals.find((r) => r.car === car);
    return { x: car.x, y: car.y, color: rival ? rival.def.color : car.spec.color, player: !rival };
  });
  drawHud(
    ctx,
    {
      lap: world.player.lap,
      laps: world.laps,
      position: place,
      positionText: `P${place}/4`,
      time: formatTime(world.clockMs),
      speedKmh: speedKmh(world.player),
      dots,
      lastLap: world.player.lastLapMs === null ? null : formatTime(world.player.lastLapMs),
      bestLap: world.player.bestLapMs === null ? null : formatTime(world.player.bestLapMs),
    },
    world.track,
  );
  statusEl.textContent = `Lap ${Math.min(world.player.lap, world.laps)} of ${world.laps}, position ${place} of 4, ${speedKmh(world.player)} km/h`;
}

/** The main loop: fixed steps, then one draw. */
let last = performance.now();
let accumulator = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const frame = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += frame;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (world.screen === SCREEN_COUNTDOWN) countdownStep(STEP);
    else if (world.screen === SCREEN_RACE) {
      world.clockMs += STEP * 1000;
      liveStep(STEP);
      if (world.raceOver && world.results === null) {
        if (world.resultsAtMs === null) world.resultsAtMs = world.clockMs;
        if (world.clockMs - world.resultsAtMs > 1200) {
          world.results = buildResults(world);
          world.screen = SCREEN_RESULTS;
        }
      }
    }
  }
  draw();
}

/** ---- headless hooks: ?shot= and ?test= ---- */
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const test = params.get('test');

if (shot) {
  // Stage the scene, draw one frame, and stop: the screenshot is deterministic.
  world.selectedCar = 1;
  const staged = stageShot(shot, world);
  world.screen = staged.screen;
  resize();
  draw();
  document.title = 'shot-ready';
  window.__shotReady = true;
} else if (test) {
  runSelfTest(test);
  window.__shotReady = true;
} else {
  requestAnimationFrame(loop);
}

/** A self-test a headless browser can run and read back from the page. */
function runSelfTest(kind) {
  const report = { kind, errors: window.__errors, checks: {} };
  try {
    if (kind === 'keys') {
      // Drive the input path with synthetic key events, as a player would.
      world.screen = SCREEN_RACE;
      world.raceStarted = true;
      const press = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      const release = (code) => window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
      press('ArrowUp');
      press('ArrowRight');
      readKeys();
      report.checks.throttle = world.input.throttle;
      report.checks.steer = world.input.steer;
      press('Space');
      readKeys();
      report.checks.drift = world.input.drift;
      release('ArrowUp');
      release('ArrowRight');
      release('Space');
      readKeys();
      report.checks.releasedThrottle = world.input.throttle;
      report.checks.releasedSteer = world.input.steer;
    }
    if (kind === 'race') {
      // A whole race on autopilot: laps must complete and a winner must emerge.
      world.selectedCar = 1;
      world.reset();
      world.screen = SCREEN_RACE;
      world.raceStarted = true;
      let steps = 0;
      const maxSteps = Math.floor(240 / STEP);
      while (!world.raceOver && steps < maxSteps) {
        world.clockMs += STEP * 1000;
        stepWorldOnce(world, true);
        steps += 1;
      }
      const cars = [world.player, ...world.rivals.map((r) => r.car)];
      const order = standings(cars, world.track);
      report.checks.steps = steps;
      report.checks.raceOver = world.raceOver;
      report.checks.finishedCount = world.finishedCount;
      report.checks.playerLap = world.player.lap;
      report.checks.playerFinished = world.player.finished;
      report.checks.playerFinishMs = world.player.finishMs;
      report.checks.playerBestLapMs = world.player.bestLapMs;
      report.checks.order = order.map((car) => {
        const rival = world.rivals.find((r) => r.car === car);
        return rival ? rival.def.name : 'YOU';
      });
      report.checks.spreadMs = Math.max(...cars.map((c) => c.finishMs || 0)) - Math.min(...cars.map((c) => c.finishMs || 0));
      report.checks.skidMarks = world.particles.skids.length;
      report.checks.clockMs = world.clockMs;
    }
  } catch (err) {
    report.errors.push(String((err && err.message) || err));
  }
  report.errors = window.__errors;
  resize();
  draw();
  if (testEl) testEl.textContent = JSON.stringify(report, null, 2);
  document.title = 'test-done';
}
